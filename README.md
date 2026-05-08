# 🌀 LifeQuake Engine

> **Your life isn't random. But it's not _not_ random.**

LifeQuake is a real-time life-event tracking dashboard that surfaces hidden frequencies and rhythms in your daily existence. Log the mundane and the wild — the system assigns randomness scores and learns your personal chaos patterns.

---

## Quick Start

```bash
# Clone & start everything
./docker-up.sh

# Seed 90 days of realistic human life data
./scripts/seed.sh

# Open the dashboard
open http://localhost:3000
```

---

## Architecture

```
lifequake/
├── backend/                    # Go + Gorilla Mux REST API
│   ├── cmd/server/main.go      # Entry point, cron scheduler
│   ├── internal/
│   │   ├── db/db.go            # PostgreSQL queries, entropy calc
│   │   ├── handlers/           # HTTP + WebSocket handlers
│   │   └── models/             # Shared data structs
│   ├── migrations/001_init.sql # Schema + TimescaleDB setup
│   ├── go.mod             (go.sum generated fresh by Docker at build time)
│   └── Dockerfile
├── frontend/                   # React + TypeScript + Vite
│   ├── src/
│   │   ├── components/         # EventInput, Heatmap, InsightCards, ...
│   │   ├── hooks/              # useWebSocket, useAutocomplete
│   │   ├── api/client.ts       # Fetch + WebSocket client
│   │   ├── types/index.ts      # Shared TypeScript types
│   │   └── utils/index.ts      # Colors, icons, formatters
│   ├── package.json
│   └── Dockerfile
├── scripts/
│   └── seed.sh                 # 90-day fake life data generator
├── docker-compose.yml
├── docker-up.sh                # Start + port cleanup
├── docker-down.sh              # Stop services
└── clean.sh                    # Full cleanup including volumes
```

---

## Services

| Service    | Port | Description                              |
|------------|------|------------------------------------------|
| Frontend   | 3000 | React dashboard                          |
| Backend    | 8080 | Go REST + WebSocket API                  |
| PostgreSQL | 5432 | TimescaleDB (time-series events)         |
| PgAdmin    | 5050 | DB admin (run with `--profile admin`)    |

---

## Database Schema

### `life_events` — The heart of LifeQuake

```sql
CREATE TABLE life_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id),
    event_title         TEXT NOT NULL,
    event_category      TEXT CHECK (event_category IN (
                          'work','love','health','money',
                          'chaos','social','existential','mundane')),
    randomness_score    NUMERIC(5,2),        -- 0–120 (>100 = novel chaos)
    frequency_pattern   JSONB,               -- {daily, weekly, monthly, evidence_strength}
    timestamp           TIMESTAMPTZ,         -- TimescaleDB hypertable partition key
    location_rough      TEXT,                -- home/work/thirdPlace/transit/void/unknown
    mood_before         SMALLINT,            -- 1–10
    mood_after          SMALLINT,            -- 1–10
    is_recurring_trigger TEXT,              -- "lack of sleep", "full moon", "monday morning"
    tags                TEXT[],
    raw_entropy         NUMERIC(8,4)         -- Shannon entropy snapshot
);
```

The table uses a **BRIN index** on `timestamp` — efficient for append-heavy time-ordered data, equivalent to TimescaleDB hypertable performance at this scale.

### `frequency_snapshots` — Computed every 6h

```sql
CREATE TABLE frequency_snapshots (
    user_id          UUID,
    category         TEXT,
    poisson_lambda   NUMERIC(8,4),   -- avg events per day for this category
    std_deviation    NUMERIC(8,4),
    anomaly_threshold NUMERIC(8,4),  -- 2 std above baseline = anomaly
    event_count      INTEGER,
    pattern_json     JSONB
);
```

### `autocomplete_corpus` — Learned vocabulary

Populated from every event logged. Weighted by recency and usage. Wild suggestions seeded globally; learned suggestions are user-specific.

---

## Frequency Tracking Formula — Explained

### Shannon Entropy (Randomness Score)

Given your last 30 events across `n` categories, the probability of each category is `p_i = count_i / 30`.

Shannon entropy: **H = -Σ p_i × log₂(p_i)**

- Maximum entropy (8 categories, uniform): **H_max = log₂(8) = 3.0 bits**
- Normalized to 0–100: `randomness_score = (H / H_max) × 100`
- Novel events (no precedent): `score = 100 + random(0, 20)` — off the charts

### Poisson Distribution (Frequency Patterns)

Each event category is modeled as a Poisson process with rate parameter λ:

```
λ = event_count / observation_period_days
```

Recalculated every 6 hours (cron). Anomaly threshold = **λ + 2σ** where **σ = √λ**.

If your event rate for "chaos" is normally λ=0.5/day (±0.7), and today you logged 3 chaos events — that's an anomaly.

### How Randomness is Pseudo-but-Seeded Per User

1. Entropy is computed from **your** event history, not a global pool
2. The "novel event" bonus uses Go's `math/rand` seeded with your chaos index
3. Your `chaos_index` evolves with each event — it's the rolling mean of your recent randomness scores
4. Two users logging the same event get different scores based on their personal baseline

---

## API Endpoints

```
GET  /health                     Health check
GET  /ws                         WebSocket (real-time event stream)
GET  /api/autocomplete?q=...     Real-time autocomplete (DB-backed)
POST /api/events                 Log a new event
GET  /api/events?limit=20        Get recent events
GET  /api/events/search?q=...    Full-text + LIKE search
GET  /api/dashboard              Stats, heatmap, insight cards
GET  /api/random-events          AI-suggested random events
```

### POST /api/events body

```json
{
  "event_title": "spilled coffee on white shirt before interview",
  "event_category": "chaos",
  "location_rough": "home",
  "mood_before": 6,
  "mood_after": 2,
  "is_recurring_trigger": "monday morning",
  "tags": ["coffee", "interview"]
}
```

---

## Real-Time Autocomplete — How It Works

When you type in the event input, three layers run in parallel:

1. **Prefix/ILIKE search** — scans your past event titles for matches
2. **Full-text search** — PostgreSQL `to_tsvector` + `plainto_tsquery` for semantic matching
3. **Corpus suggestions** — weighted suggestions from the autocomplete corpus (seeded with ~20 universal human experiences, grown by your event history)

Suggestions are labeled:
- 🟣 `learned` — from your own past events
- 🟠 `wild` — curated chaos suggestions ("coffee with stranger who knew my name")
- 🔵 `hybrid` — full-text matched from your history

---

## WebSocket Events

Connect to `ws://localhost:8080/ws` to receive real-time events:

```json
{ "type": "connected",       "payload": { "message": "...", "timestamp": "..." } }
{ "type": "new_event",       "payload": { ...LifeEvent } }
{ "type": "search_activity", "payload": { "query": "...", "result_count": 3 } }
```

---

## Scripts

| Script              | Description                                          |
|---------------------|------------------------------------------------------|
| `./docker-up.sh`    | Build, start, port-clean, health-check               |
| `./docker-down.sh`  | Stop services (preserves data)                       |
| `./clean.sh`        | Full reset: containers, images, volumes, ports       |
| `./scripts/seed.sh` | Inject 90 days of realistic human life event data    |

### Port cleanup

`docker-up.sh` and `clean.sh` both automatically free ports 3000, 8080, 5432, and 5050 using `lsof` + `kill -9` before starting services.

---

## UX Highlights

- **Log tab**: Smart event input with 3-layer real-time autocomplete, category selector, mood sliders, location picker, recurring trigger field
- **Random button**: Generates plausible events based on your history + curated chaos
- **Search tab**: Debounced real-time search with highlighted matches, live result count
- **Dashboard tab**: Heatmap calendar, category pie chart, chaos index gauge, Shannon entropy explanation, Poisson formula cards
- **Live feed**: WebSocket activity ticker — shows new events and searches as they happen in real time

---

## Development (without Docker)

```bash
# Backend
cd backend
DATABASE_URL=postgres://lifequake:chaostheory@localhost:5432/lifequake?sslmode=disable \
  go run ./cmd/server

# Frontend
cd frontend
VITE_API_URL=http://localhost:8080 npm run dev
```

---

## Tech Stack

| Layer    | Tech                                                     |
|----------|----------------------------------------------------------|
| Frontend | React 18, TypeScript, Vite, Framer Motion, Recharts      |
| Styling  | Tailwind CSS, Space Mono font, custom CSS variables      |
| Backend  | Go 1.21, Gorilla Mux, Gorilla WebSocket                  |
| Database | PostgreSQL 15 (`postgres:15-alpine`), pgcrypto           |
| Indexes  | BRIN (time-series), GIN (full-text), BTREE (prefix)      |
| DevOps   | Docker Compose, multi-stage Dockerfiles                  |
| Cron     | robfig/cron — 6-hour frequency pattern recalculation     |

> **Note on TimescaleDB:** The original spec called for TimescaleDB. It was
> removed because `timescale/timescaledb` Docker images require
> `shared_preload_libraries` pre-configured in the image, which causes
> exit code 3 on first boot if a volume exists from a prior run.
> Plain PostgreSQL 15 with BRIN indexes delivers equivalent time-series
> query performance for this workload.

---

*"You've seen this exact stranger 6 times this month. Statistically impossible."*
