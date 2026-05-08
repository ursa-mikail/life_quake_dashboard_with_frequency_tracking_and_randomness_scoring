-- ============================================================
-- LifeQuake Database Schema
-- Plain PostgreSQL 15 — no extensions required beyond pgcrypto
-- (Removed TimescaleDB: create_hypertable caused exit code 3)
-- Time-series queries use BRIN + BTREE indexes instead.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── Users ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    username     TEXT         UNIQUE NOT NULL,
    display_name TEXT         NOT NULL,
    chaos_index  NUMERIC(5,2) DEFAULT 50.0,
    created_at   TIMESTAMPTZ  DEFAULT NOW(),
    last_seen    TIMESTAMPTZ  DEFAULT NOW()
);

-- ─── Life Events ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS life_events (
    id                   UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_title          TEXT         NOT NULL,
    event_category       TEXT         NOT NULL
                             CHECK (event_category IN
                               ('work','love','health','money',
                                'chaos','social','existential','mundane')),
    randomness_score     NUMERIC(5,2) DEFAULT 50.0
                             CHECK (randomness_score >= 0 AND randomness_score <= 120),
    frequency_pattern    JSONB        DEFAULT '{"daily":0,"weekly":0,"monthly":0,"evidence_strength":0}',
    timestamp            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    location_rough       TEXT         DEFAULT 'unknown'
                             CHECK (location_rough IN
                               ('home','work','thirdPlace','transit','void','unknown')),
    mood_before          SMALLINT     CHECK (mood_before  BETWEEN 1 AND 10),
    mood_after           SMALLINT     CHECK (mood_after   BETWEEN 1 AND 10),
    is_recurring_trigger TEXT,
    tags                 TEXT[]       DEFAULT '{}',
    raw_entropy          NUMERIC(8,4),
    created_at           TIMESTAMPTZ  DEFAULT NOW()
);

-- ─── Frequency Snapshots (recalculated every 6h by cron) ─────
CREATE TABLE IF NOT EXISTS frequency_snapshots (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    snapshot_at       TIMESTAMPTZ  DEFAULT NOW(),
    category          TEXT         NOT NULL,
    poisson_lambda    NUMERIC(8,4),
    std_deviation     NUMERIC(8,4),
    anomaly_threshold NUMERIC(8,4),
    event_count       INTEGER,
    pattern_json      JSONB
);

-- ─── Autocomplete Corpus ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS autocomplete_corpus (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    base_term       TEXT         NOT NULL,
    suggestion      TEXT         NOT NULL,
    suggestion_type TEXT         DEFAULT 'learned'
                        CHECK (suggestion_type IN ('learned','wild','hybrid')),
    weight          NUMERIC(5,2) DEFAULT 1.0,
    usage_count     INTEGER      DEFAULT 0,
    last_suggested  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  DEFAULT NOW(),
    UNIQUE (user_id, base_term, suggestion)
);

-- ─── Indexes ──────────────────────────────────────────────────
-- BRIN is efficient for time-ordered append-only data (replaces hypertable)
CREATE INDEX IF NOT EXISTS idx_life_events_timestamp_brin
    ON life_events USING BRIN (timestamp);

CREATE INDEX IF NOT EXISTS idx_life_events_user_ts
    ON life_events (user_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_life_events_category
    ON life_events (user_id, event_category);

CREATE INDEX IF NOT EXISTS idx_life_events_fts
    ON life_events USING GIN (to_tsvector('english', event_title));

CREATE INDEX IF NOT EXISTS idx_life_events_title_prefix
    ON life_events (user_id, event_title text_pattern_ops);

CREATE INDEX IF NOT EXISTS idx_autocomplete_base
    ON autocomplete_corpus (user_id, base_term text_pattern_ops);

-- ─── Default User ─────────────────────────────────────────────
INSERT INTO users (id, username, display_name, chaos_index)
VALUES ('00000000-0000-0000-0000-000000000001', 'defaultuser', 'You (Probably)', 67.3)
ON CONFLICT DO NOTHING;

-- ─── Wild Autocomplete Seeds ──────────────────────────────────
INSERT INTO autocomplete_corpus
    (user_id, base_term, suggestion, suggestion_type, weight)
VALUES
  ('00000000-0000-0000-0000-000000000001','coffee','spilled coffee on white shirt before interview','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','coffee','coffee with stranger who knew my name','wild',1.8),
  ('00000000-0000-0000-0000-000000000001','coffee','accidentally ordered decaf and felt it anyway','wild',1.5),
  ('00000000-0000-0000-0000-000000000001','coffee','found perfect coffee shop then it closed next week','wild',1.3),
  ('00000000-0000-0000-0000-000000000001','missed','missed the bus by exactly one second','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','missed','missed a call from unknown number that seemed important','wild',1.7),
  ('00000000-0000-0000-0000-000000000001','found','found $20 in old jacket','learned',2.0),
  ('00000000-0000-0000-0000-000000000001','found','found a note I wrote to myself that was weirdly accurate','wild',1.9),
  ('00000000-0000-0000-0000-000000000001','cried','cried during a car commercial','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','cried','cried in the shower for unclear reasons','wild',1.8),
  ('00000000-0000-0000-0000-000000000001','texted','texted an ex at 2am and immediately regretted it','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','texted','texted wrong person something deeply personal','wild',1.9),
  ('00000000-0000-0000-0000-000000000001','saw','saw the same stranger for the 6th time this month','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','dream','dreamed about teeth falling out again','wild',1.8),
  ('00000000-0000-0000-0000-000000000001','dream','dream felt more real than today','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','forgot','forgot what I walked into the room for','learned',2.0),
  ('00000000-0000-0000-0000-000000000001','forgot','forgot someone''s name mid-sentence while saying it','wild',1.9),
  ('00000000-0000-0000-0000-000000000001','argued','argued about something trivial for 45 minutes','wild',1.8),
  ('00000000-0000-0000-0000-000000000001','money','spent money on something I immediately put in a drawer','wild',2.0),
  ('00000000-0000-0000-0000-000000000001','random','randomly thought about someone and they texted me','wild',2.0)
ON CONFLICT (user_id, base_term, suggestion) DO NOTHING;
