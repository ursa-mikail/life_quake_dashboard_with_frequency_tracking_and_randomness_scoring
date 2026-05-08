package models

import (
	"time"
)

type User struct {
	ID          string    `json:"id" db:"id"`
	Username    string    `json:"username" db:"username"`
	DisplayName string    `json:"display_name" db:"display_name"`
	ChaosIndex  float64   `json:"chaos_index" db:"chaos_index"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
	LastSeen    time.Time `json:"last_seen" db:"last_seen"`
}

type FrequencyPattern struct {
	Daily            float64 `json:"daily"`
	Weekly           float64 `json:"weekly"`
	Monthly          float64 `json:"monthly"`
	EvidenceStrength float64 `json:"evidence_strength"`
}

type LifeEvent struct {
	ID                 string            `json:"id" db:"id"`
	UserID             string            `json:"user_id" db:"user_id"`
	EventTitle         string            `json:"event_title" db:"event_title"`
	EventCategory      string            `json:"event_category" db:"event_category"`
	RandomnessScore    float64           `json:"randomness_score" db:"randomness_score"`
	FrequencyPattern   *FrequencyPattern `json:"frequency_pattern,omitempty"`
	Timestamp          time.Time         `json:"timestamp" db:"timestamp"`
	LocationRough      string            `json:"location_rough" db:"location_rough"`
	MoodBefore         *int              `json:"mood_before,omitempty" db:"mood_before"`
	MoodAfter          *int              `json:"mood_after,omitempty" db:"mood_after"`
	IsRecurringTrigger *string           `json:"is_recurring_trigger,omitempty" db:"is_recurring_trigger"`
	Tags               []string          `json:"tags" db:"tags"`
	RawEntropy         *float64          `json:"raw_entropy,omitempty" db:"raw_entropy"`
	CreatedAt          time.Time         `json:"created_at" db:"created_at"`
}

type CreateEventRequest struct {
	EventTitle         string   `json:"event_title"`
	EventCategory      string   `json:"event_category"`
	LocationRough      string   `json:"location_rough"`
	MoodBefore         *int     `json:"mood_before,omitempty"`
	MoodAfter          *int     `json:"mood_after,omitempty"`
	IsRecurringTrigger *string  `json:"is_recurring_trigger,omitempty"`
	Tags               []string `json:"tags"`
}

type AutocompleteResult struct {
	Suggestion     string  `json:"suggestion"`
	SuggestionType string  `json:"suggestion_type"`
	Weight         float64 `json:"weight"`
	Category       string  `json:"category,omitempty"`
}

type FrequencySnapshot struct {
	ID               string    `json:"id"`
	UserID           string    `json:"user_id"`
	SnapshotAt       time.Time `json:"snapshot_at"`
	Category         string    `json:"category"`
	PoissonLambda    float64   `json:"poisson_lambda"`
	StdDeviation     float64   `json:"std_deviation"`
	AnomalyThreshold float64   `json:"anomaly_threshold"`
	EventCount       int       `json:"event_count"`
}

type DashboardStats struct {
	TotalEvents     int               `json:"total_events"`
	ChaosIndex      float64           `json:"chaos_index"`
	TopCategory     string            `json:"top_category"`
	AvgMoodDelta    float64           `json:"avg_mood_delta"`
	FrequencyCards  []InsightCard     `json:"frequency_cards"`
	RecentEvents    []LifeEvent       `json:"recent_events"`
	HeatmapData     []HeatmapPoint    `json:"heatmap_data"`
	CategoryBreakdown map[string]int  `json:"category_breakdown"`
}

type InsightCard struct {
	Title     string  `json:"title"`
	Body      string  `json:"body"`
	Category  string  `json:"category"`
	Intensity float64 `json:"intensity"` // 0-1, for visual weight
	Icon      string  `json:"icon"`
}

type HeatmapPoint struct {
	Hour  int `json:"hour"`
	Day   int `json:"day"` // 0=Sun, 6=Sat
	Count int `json:"count"`
}

type WSMessage struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

type RandomEventSuggestion struct {
	Title    string  `json:"title"`
	Category string  `json:"category"`
	Chaos    float64 `json:"chaos"`
}
