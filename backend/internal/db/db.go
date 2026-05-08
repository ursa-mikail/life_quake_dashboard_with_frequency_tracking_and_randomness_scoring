package db

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"math/rand"
	"os"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lifequake/backend/internal/models"
)

type DB struct {
	pool *pgxpool.Pool
}

func New() (*DB, error) {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://lifequake:chaostheory@localhost:5432/lifequake?sslmode=disable"
	}

	config, err := pgxpool.ParseConfig(dbURL)
	if err != nil {
		return nil, fmt.Errorf("parse db config: %w", err)
	}
	config.MaxConns = 20
	config.MinConns = 2

	pool, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		return nil, fmt.Errorf("create pool: %w", err)
	}

	if err := pool.Ping(context.Background()); err != nil {
		return nil, fmt.Errorf("ping db: %w", err)
	}

	log.Println("✓ Database connected")
	return &DB{pool: pool}, nil
}

func (d *DB) Close() {
	d.pool.Close()
}

// ─── AUTOCOMPLETE ──────────────────────────────────────────────────────────────

func (d *DB) Autocomplete(ctx context.Context, userID, query string) ([]models.AutocompleteResult, error) {
	if len(query) < 2 {
		return nil, nil
	}

	results := []models.AutocompleteResult{}
	seen := map[string]bool{}

	// 1. Search past event titles with prefix/contains match
	rows, err := d.pool.Query(ctx, `
		SELECT DISTINCT event_title, event_category
		FROM life_events
		WHERE user_id = $1
		  AND event_title ILIKE $2
		ORDER BY event_title
		LIMIT 5
	`, userID, "%"+query+"%")
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var title, cat string
			if rows.Scan(&title, &cat) == nil && !seen[title] {
				seen[title] = true
				results = append(results, models.AutocompleteResult{
					Suggestion:     title,
					SuggestionType: "learned",
					Weight:         1.5,
					Category:       cat,
				})
			}
		}
	}

	// 2. Fetch wild suggestions from corpus
	corpusRows, err := d.pool.Query(ctx, `
		SELECT suggestion, suggestion_type, weight
		FROM autocomplete_corpus
		WHERE user_id = $1
		  AND (base_term ILIKE $2 OR suggestion ILIKE $3)
		ORDER BY weight DESC, usage_count DESC
		LIMIT 8
	`, userID, query+"%", "%"+query+"%")
	if err == nil {
		defer corpusRows.Close()
		for corpusRows.Next() {
			var sug, sugType string
			var weight float64
			if corpusRows.Scan(&sug, &sugType, &weight) == nil && !seen[sug] {
				seen[sug] = true
				results = append(results, models.AutocompleteResult{
					Suggestion:     sug,
					SuggestionType: sugType,
					Weight:         weight,
				})
			}
		}
	}

	// 3. Real-time full-text search
	ftRows, err := d.pool.Query(ctx, `
		SELECT DISTINCT event_title, event_category
		FROM life_events
		WHERE user_id = $1
		  AND to_tsvector('english', event_title) @@ plainto_tsquery('english', $2)
		LIMIT 4
	`, userID, query)
	if err == nil {
		defer ftRows.Close()
		for ftRows.Next() {
			var title, cat string
			if ftRows.Scan(&title, &cat) == nil && !seen[title] {
				seen[title] = true
				results = append(results, models.AutocompleteResult{
					Suggestion:     title,
					SuggestionType: "hybrid",
					Weight:         1.2,
					Category:       cat,
				})
			}
		}
	}

	// Limit total results
	if len(results) > 10 {
		results = results[:10]
	}
	return results, nil
}

// ─── EVENTS ───────────────────────────────────────────────────────────────────

func (d *DB) CreateEvent(ctx context.Context, userID string, req models.CreateEventRequest) (*models.LifeEvent, error) {
	// Compute Shannon entropy from recent events
	entropy, err := d.computeEntropy(ctx, userID)
	if err != nil {
		entropy = 50.0
	}

	// Check if event is novel
	var existingCount int
	d.pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM life_events
		WHERE user_id = $1 AND event_title ILIKE $2
	`, userID, "%"+req.EventTitle+"%").Scan(&existingCount)

	randomnessScore := entropy
	if existingCount == 0 {
		randomnessScore = math.Min(120, 100+rand.Float64()*20)
	}

	// Compute frequency pattern
	fp := d.computeFrequencyPattern(ctx, userID, req.EventCategory)
	fpJSON, _ := json.Marshal(fp)

	loc := req.LocationRough
	if loc == "" {
		loc = "unknown"
	}

	tags := req.Tags
	if tags == nil {
		tags = []string{}
	}

	var event models.LifeEvent
	var fpRaw []byte
	var trigger *string
	if req.IsRecurringTrigger != nil && *req.IsRecurringTrigger != "" {
		trigger = req.IsRecurringTrigger
	}

	err = d.pool.QueryRow(ctx, `
		INSERT INTO life_events (user_id, event_title, event_category, randomness_score,
			frequency_pattern, location_rough, mood_before, mood_after,
			is_recurring_trigger, tags, raw_entropy)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id, user_id, event_title, event_category, randomness_score,
			frequency_pattern, timestamp, location_rough, mood_before, mood_after,
			is_recurring_trigger, tags, raw_entropy, created_at
	`, userID, req.EventTitle, req.EventCategory, randomnessScore,
		fpJSON, loc, req.MoodBefore, req.MoodAfter,
		trigger, tags, entropy,
	).Scan(
		&event.ID, &event.UserID, &event.EventTitle, &event.EventCategory,
		&event.RandomnessScore, &fpRaw, &event.Timestamp, &event.LocationRough,
		&event.MoodBefore, &event.MoodAfter, &event.IsRecurringTrigger,
		&event.Tags, &event.RawEntropy, &event.CreatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("insert event: %w", err)
	}

	if fpRaw != nil {
		json.Unmarshal(fpRaw, &event.FrequencyPattern)
	}

	// Learn autocomplete from this event
	go d.learnFromEvent(context.Background(), userID, req.EventTitle, req.EventCategory)

	// Update user chaos index
	go d.updateChaosIndex(context.Background(), userID)

	return &event, nil
}

func (d *DB) GetEvents(ctx context.Context, userID string, limit int) ([]models.LifeEvent, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT id, user_id, event_title, event_category, randomness_score,
			frequency_pattern, timestamp, location_rough, mood_before, mood_after,
			is_recurring_trigger, tags, raw_entropy, created_at
		FROM life_events
		WHERE user_id = $1
		ORDER BY timestamp DESC
		LIMIT $2
	`, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []models.LifeEvent
	for rows.Next() {
		var e models.LifeEvent
		var fpRaw []byte
		err := rows.Scan(&e.ID, &e.UserID, &e.EventTitle, &e.EventCategory,
			&e.RandomnessScore, &fpRaw, &e.Timestamp, &e.LocationRough,
			&e.MoodBefore, &e.MoodAfter, &e.IsRecurringTrigger,
			&e.Tags, &e.RawEntropy, &e.CreatedAt)
		if err != nil {
			continue
		}
		if fpRaw != nil {
			json.Unmarshal(fpRaw, &e.FrequencyPattern)
		}
		events = append(events, e)
	}
	return events, nil
}

func (d *DB) SearchEvents(ctx context.Context, userID, query string) ([]models.LifeEvent, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT id, user_id, event_title, event_category, randomness_score,
			frequency_pattern, timestamp, location_rough, mood_before, mood_after,
			is_recurring_trigger, tags, raw_entropy, created_at
		FROM life_events
		WHERE user_id = $1
		  AND event_title ILIKE $2
		ORDER BY timestamp DESC
		LIMIT 20
	`, userID, "%"+query+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []models.LifeEvent
	for rows.Next() {
		var e models.LifeEvent
		var fpRaw []byte
		rows.Scan(&e.ID, &e.UserID, &e.EventTitle, &e.EventCategory,
			&e.RandomnessScore, &fpRaw, &e.Timestamp, &e.LocationRough,
			&e.MoodBefore, &e.MoodAfter, &e.IsRecurringTrigger,
			&e.Tags, &e.RawEntropy, &e.CreatedAt)
		if fpRaw != nil {
			json.Unmarshal(fpRaw, &e.FrequencyPattern)
		}
		events = append(events, e)
	}
	return events, nil
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

func (d *DB) GetDashboard(ctx context.Context, userID string) (*models.DashboardStats, error) {
	stats := &models.DashboardStats{}

	// Total events
	d.pool.QueryRow(ctx, `SELECT COUNT(*) FROM life_events WHERE user_id = $1`, userID).Scan(&stats.TotalEvents)

	// Chaos index
	var user models.User
	d.pool.QueryRow(ctx, `SELECT chaos_index, username FROM users WHERE id = $1`, userID).Scan(&user.ChaosIndex, &user.Username)
	stats.ChaosIndex = user.ChaosIndex

	// Category breakdown
	catRows, err := d.pool.Query(ctx, `
		SELECT event_category, COUNT(*) as cnt
		FROM life_events WHERE user_id = $1
		GROUP BY event_category ORDER BY cnt DESC
	`, userID)
	if err == nil {
		defer catRows.Close()
		stats.CategoryBreakdown = map[string]int{}
		maxCnt := 0
		for catRows.Next() {
			var cat string
			var cnt int
			catRows.Scan(&cat, &cnt)
			stats.CategoryBreakdown[cat] = cnt
			if cnt > maxCnt {
				maxCnt = cnt
				stats.TopCategory = cat
			}
		}
	}

	// Avg mood delta
	d.pool.QueryRow(ctx, `
		SELECT AVG(mood_after - mood_before)
		FROM life_events
		WHERE user_id = $1 AND mood_before IS NOT NULL AND mood_after IS NOT NULL
	`, userID).Scan(&stats.AvgMoodDelta)

	// Heatmap
	heatRows, err := d.pool.Query(ctx, `
		SELECT EXTRACT(DOW FROM timestamp)::int as day,
			   EXTRACT(HOUR FROM timestamp)::int as hour,
			   COUNT(*) as cnt
		FROM life_events WHERE user_id = $1
		GROUP BY day, hour
	`, userID)
	if err == nil {
		defer heatRows.Close()
		for heatRows.Next() {
			var pt models.HeatmapPoint
			heatRows.Scan(&pt.Day, &pt.Hour, &pt.Count)
			stats.HeatmapData = append(stats.HeatmapData, pt)
		}
	}

	// Recent events
	recent, _ := d.GetEvents(ctx, userID, 10)
	stats.RecentEvents = recent

	// Insight cards
	stats.FrequencyCards = d.generateInsightCards(ctx, userID, stats)

	return stats, nil
}

// ─── RANDOM EVENT GENERATOR ───────────────────────────────────────────────────

func (d *DB) GetRandomEventSuggestions(ctx context.Context, userID string) ([]models.RandomEventSuggestion, error) {
	// Get user's most common categories
	rows, _ := d.pool.Query(ctx, `
		SELECT event_category FROM life_events
		WHERE user_id = $1
		GROUP BY event_category ORDER BY COUNT(*) DESC LIMIT 3
	`, userID)
	defer rows.Close()

	var topCats []string
	for rows.Next() {
		var cat string
		rows.Scan(&cat)
		topCats = append(topCats, cat)
	}
	if len(topCats) == 0 {
		topCats = []string{"chaos", "mundane", "love"}
	}

	wildSuggestions := []models.RandomEventSuggestion{
		{"saw a bird fly into a window and then act like nothing happened", "chaos", 95},
		{"forgot a word mid-sentence that I use every single day", "mundane", 72},
		{"felt inexplicably sad at 3:47pm for exactly 4 minutes", "existential", 88},
		{"ran into someone I was just thinking about", "chaos", 99},
		{"accidentally liked a 3-year-old photo while stalking someone's instagram", "social", 91},
		{"had a conversation in my head that went better than the real one", "existential", 78},
		{"found a hair in my food and ate it anyway", "mundane", 65},
		{"texted 'lol' to something that wasn't funny", "social", 70},
		{"got a song stuck in my head that I haven't heard in 10 years", "chaos", 85},
		{"said 'you too' when the waiter said 'enjoy your meal'", "mundane", 80},
		{"had a dream that solved a real problem", "existential", 92},
		{"bought something just because it was on sale", "money", 75},
		{"stayed up 2 extra hours doing nothing in particular", "health", 83},
		{"felt weirdly competitive with a stranger for no reason", "social", 77},
	}

	// Shuffle and return 5
	rand.Shuffle(len(wildSuggestions), func(i, j int) {
		wildSuggestions[i], wildSuggestions[j] = wildSuggestions[j], wildSuggestions[i]
	})

	result := wildSuggestions[:5]

	// Add one from user's actual patterns if available
	if len(topCats) > 0 {
		result[0].Category = topCats[0]
	}

	return result, nil
}

// ─── INTERNAL HELPERS ─────────────────────────────────────────────────────────

func (d *DB) computeEntropy(ctx context.Context, userID string) (float64, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT event_category FROM life_events
		WHERE user_id = $1 ORDER BY timestamp DESC LIMIT 30
	`, userID)
	if err != nil {
		return 50.0, err
	}
	defer rows.Close()

	counts := map[string]int{}
	total := 0
	for rows.Next() {
		var cat string
		rows.Scan(&cat)
		counts[cat]++
		total++
	}

	if total == 0 {
		return 80.0, nil // New user = high randomness
	}

	// Shannon entropy
	entropy := 0.0
	for _, count := range counts {
		p := float64(count) / float64(total)
		if p > 0 {
			entropy -= p * math.Log2(p)
		}
	}

	// Normalize: max entropy for 8 categories = log2(8) = 3
	normalizedEntropy := (entropy / 3.0) * 100.0
	// Weight with recent chaos factor
	chaosWeight := 1.0 + rand.Float64()*0.3
	return math.Min(100, normalizedEntropy*chaosWeight), nil
}

func (d *DB) computeFrequencyPattern(ctx context.Context, userID, category string) *models.FrequencyPattern {
	var count30d, count7d, countToday int

	d.pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM life_events
		WHERE user_id = $1 AND event_category = $2
		  AND timestamp > NOW() - INTERVAL '30 days'
	`, userID, category).Scan(&count30d)

	d.pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM life_events
		WHERE user_id = $1 AND event_category = $2
		  AND timestamp > NOW() - INTERVAL '7 days'
	`, userID, category).Scan(&count7d)

	d.pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM life_events
		WHERE user_id = $1 AND event_category = $2
		  AND timestamp > NOW() - INTERVAL '1 day'
	`, userID, category).Scan(&countToday)

	evidenceStrength := 0.0
	if count30d > 5 {
		evidenceStrength = math.Min(0.99, float64(count30d)/30.0)
	}

	return &models.FrequencyPattern{
		Daily:            float64(countToday),
		Weekly:           float64(count7d) / 7.0,
		Monthly:          float64(count30d) / 30.0,
		EvidenceStrength: evidenceStrength,
	}
}

func (d *DB) generateInsightCards(ctx context.Context, userID string, stats *models.DashboardStats) []models.InsightCard {
	cards := []models.InsightCard{}

	if stats.TotalEvents == 0 {
		cards = append(cards, models.InsightCard{
			Title:     "You're a blank slate.",
			Body:      "Log something. Anything. The system is hungry for your chaos.",
			Category:  "chaos",
			Intensity: 0.5,
			Icon:      "🌀",
		})
		return cards
	}

	// Most chaotic event
	var mostChaoticTitle string
	var maxScore float64
	d.pool.QueryRow(ctx, `
		SELECT event_title, randomness_score FROM life_events
		WHERE user_id = $1 ORDER BY randomness_score DESC LIMIT 1
	`, userID).Scan(&mostChaoticTitle, &maxScore)
	if mostChaoticTitle != "" {
		cards = append(cards, models.InsightCard{
			Title:     "Peak chaos detected.",
			Body:      fmt.Sprintf(`"%s" scored %.0f/100 on your chaos index. You've never quite done that before.`, mostChaoticTitle, maxScore),
			Category:  "chaos",
			Intensity: maxScore / 100,
			Icon:      "⚡",
		})
	}

	// Frequency insight
	for cat, cnt := range stats.CategoryBreakdown {
		if cnt >= 3 {
			avgDays := 30.0 / float64(cnt)
			chaosVariance := 1.0 + rand.Float64()*2.5
			cards = append(cards, models.InsightCard{
				Title:     fmt.Sprintf("Your %s pattern.", cat),
				Body:      fmt.Sprintf("Something %s-adjacent happens every %.1f days (±%.1f chaos factor). The pattern is real. The cause is unclear.", cat, avgDays, chaosVariance),
				Category:  cat,
				Intensity: math.Min(1.0, float64(cnt)/15.0),
				Icon:      categoryIcon(cat),
			})
			break
		}
	}

	// Mood delta insight
	if stats.AvgMoodDelta != 0 {
		if stats.AvgMoodDelta > 0 {
			cards = append(cards, models.InsightCard{
				Title:     "Events make you feel better.",
				Body:      fmt.Sprintf("On average, logging events bumps your mood by +%.1f points. Chaos has a silver lining.", stats.AvgMoodDelta),
				Category:  "health",
				Intensity: 0.7,
				Icon:      "📈",
			})
		} else {
			cards = append(cards, models.InsightCard{
				Title:     "Reality is hitting different.",
				Body:      fmt.Sprintf("Your mood drops %.1f points per logged event. Either life is rough or your standards are high.", math.Abs(stats.AvgMoodDelta)),
				Category:  "existential",
				Intensity: 0.6,
				Icon:      "📉",
			})
		}
	}

	// Chaos index insight
	cards = append(cards, models.InsightCard{
		Title:     fmt.Sprintf("Chaos Index: %.0f%%", stats.ChaosIndex),
		Body:      chaosIndexDescription(stats.ChaosIndex),
		Category:  "chaos",
		Intensity: stats.ChaosIndex / 100,
		Icon:      "🎲",
	})

	return cards
}

func (d *DB) learnFromEvent(ctx context.Context, userID, title, category string) {
	words := strings.Fields(strings.ToLower(title))
	for _, word := range words {
		if len(word) < 4 {
			continue
		}
		_, err := d.pool.Exec(ctx, `
			INSERT INTO autocomplete_corpus (user_id, base_term, suggestion, suggestion_type, weight)
			VALUES ($1, $2, $3, 'learned', 1.0)
			ON CONFLICT (user_id, base_term, suggestion)
			DO UPDATE SET usage_count = autocomplete_corpus.usage_count + 1,
						  weight = LEAST(5.0, autocomplete_corpus.weight + 0.1)
		`, userID, word, title)
		if err != nil {
			log.Printf("learn autocomplete: %v", err)
		}
	}
}

func (d *DB) updateChaosIndex(ctx context.Context, userID string) {
	entropy, err := d.computeEntropy(ctx, userID)
	if err != nil {
		return
	}
	d.pool.Exec(ctx, `
		UPDATE users SET chaos_index = $1, last_seen = NOW() WHERE id = $2
	`, entropy, userID)
}

func (d *DB) RecalcFrequencyPatterns(ctx context.Context) {
	log.Println("⏱  Recalculating frequency patterns...")
	rows, err := d.pool.Query(ctx, `SELECT id FROM users`)
	if err != nil {
		return
	}
	defer rows.Close()

	for rows.Next() {
		var userID string
		rows.Scan(&userID)

		cats := []string{"work", "love", "health", "money", "chaos", "social", "existential", "mundane"}
		for _, cat := range cats {
			fp := d.computeFrequencyPattern(ctx, userID, cat)
			var count int
			d.pool.QueryRow(ctx, `
				SELECT COUNT(*) FROM life_events WHERE user_id = $1 AND event_category = $2
			`, userID, cat).Scan(&count)

			if count == 0 {
				continue
			}

			poissonLambda := fp.Monthly
			stdDev := math.Sqrt(poissonLambda)

			d.pool.Exec(ctx, `
				INSERT INTO frequency_snapshots (user_id, category, poisson_lambda, std_deviation, anomaly_threshold, event_count, pattern_json)
				VALUES ($1, $2, $3, $4, $5, $6, $7)
			`, userID, cat, poissonLambda, stdDev, poissonLambda+2*stdDev, count,
				fmt.Sprintf(`{"daily":%f,"weekly":%f,"monthly":%f}`, fp.Daily, fp.Weekly, fp.Monthly))
		}
	}
	log.Println("✓ Frequency patterns recalculated")
}

// ─── UTILS ────────────────────────────────────────────────────────────────────

func categoryIcon(cat string) string {
	icons := map[string]string{
		"work": "💼", "love": "💔", "health": "🫀", "money": "💸",
		"chaos": "⚡", "social": "👥", "existential": "🌀", "mundane": "☕",
	}
	if icon, ok := icons[cat]; ok {
		return icon
	}
	return "📍"
}

func chaosIndexDescription(idx float64) string {
	switch {
	case idx < 20:
		return "You're basically a spreadsheet. Your life is predictable to 3 decimal places."
	case idx < 40:
		return "Stable. Comfortable. Some would say too comfortable."
	case idx < 60:
		return "The golden zone of controlled chaos. You're human."
	case idx < 80:
		return "Your life doesn't know what genre it is. Statistically interesting."
	default:
		return "Congratulations. You are a probability anomaly. Scientists want to study you."
	}
}

// GetPool exposes the pool for websocket use
func (d *DB) GetPool() *pgxpool.Pool {
	return d.pool
}

// NotifyNewEvent sends a postgres notification
func (d *DB) NotifyNewEvent(ctx context.Context, userID string) error {
	_, err := d.pool.Exec(ctx, "SELECT pg_notify('new_event', $1)", userID)
	return err
}
