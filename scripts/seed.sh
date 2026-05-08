#!/usr/bin/env bash
set -euo pipefail

echo ""
echo "🌱 LifeQuake Data Seeder"
echo "   Generating 90 days of realistic human chaos..."
echo ""

# Check postgres is up
if ! docker compose exec -T postgres pg_isready -U lifequake &>/dev/null; then
  echo "❌ PostgreSQL is not running. Start with ./docker-up.sh first."
  exit 1
fi

docker compose exec -T postgres psql -U lifequake -d lifequake <<'EOSQL'

-- Seed 90 days of realistic life events
DO $$
DECLARE
  user_id UUID := '00000000-0000-0000-0000-000000000001';
  event_date TIMESTAMPTZ;
  i INTEGER;
  events TEXT[] := ARRAY[
    -- Work events
    'missed morning standup because alarm didn''t go off|work|home|3|4|monday morning',
    'got cc''d on an email that had nothing to do with me|work|work|5|4|',
    'had a meeting that could have been an email|work|work|4|3|',
    'finished a task 10 minutes before deadline|work|work|3|7|deadline pressure',
    'got unexpectedly praised in front of the team|work|work|6|9|',
    'laptop died during a presentation|work|work|5|2|technical issues',
    'had a great idea in the shower, forgot it by noon|work|home|7|4|lack of sleep',
    'accidentally replied all|work|work|6|2|',
    'fixed a bug that had been haunting me for weeks|work|work|4|9|',
    'had the most productive 2 hours of the month|work|work|6|9|coffee',
    -- Love events
    'texted an ex at 2am and immediately regretted it|love|home|4|2|alcohol',
    'had a fight about something neither of us remembers|love|home|3|4|',
    'said I love you and it felt different this time|love|home|7|9|',
    'cried over a song that reminded me of someone|love|home|5|4|',
    'matched with someone on an app then got too nervous to message|love|thirdPlace|5|4|',
    'had a perfect date ruined by a notification|love|thirdPlace|7|4|',
    'ran into an ex and handled it surprisingly well|love|transit|5|7|',
    -- Health events
    'woke up at 3am for no reason and couldn''t sleep|health|home|4|3|',
    'ran further than I have in months|health|thirdPlace|5|8|',
    'ate an entire bag of chips while watching one episode|health|home|4|3|monday morning',
    'forgot to drink water until 4pm|health|work|4|3|',
    'had the best sleep of my life for no reason|health|home|7|9|',
    'sneezed 7 times in a row and scared my coworker|health|work|5|6|',
    'got a headache that was definitely dehydration but I convinced myself it was worse|health|home|4|3|',
    -- Money events
    'bought something I didn''t need because it was on sale|money|thirdPlace|6|4|',
    'found $20 in an old jacket|money|home|5|8|',
    'spent $40 on a meal I didn''t really enjoy|money|thirdPlace|5|4|',
    'impulse subscribed to something and immediately forgot about it|money|home|5|3|',
    'saved $200 by cancelling subscriptions I forgot I had|money|home|5|7|',
    -- Chaos events
    'saw the same stranger for the 4th time this week|chaos|transit|5|7|',
    'got a wrong number text that led to a 20 minute conversation|chaos|home|5|7|',
    'bird flew into my window and then gave me a look|chaos|home|6|7|',
    'said ''you too'' when the waiter said ''enjoy your meal''|chaos|thirdPlace|5|4|',
    'thought about someone and they texted me within 5 minutes|chaos|home|5|8|',
    'dropped my phone screen-down and it was fine. dropped it face-up and it cracked|chaos|transit|5|2|',
    'waved back at someone who wasn''t waving at me|chaos|thirdPlace|5|3|',
    -- Social events
    'had a conversation I''ve been dreading and it went fine|social|thirdPlace|3|7|',
    'forgot someone''s name mid-sentence while saying it|social|work|5|3|',
    'laughed at something in public and couldn''t explain it|social|transit|6|7|',
    'accidentally started a group chat no one wanted|social|home|5|3|',
    'ran into someone I haven''t seen in years and it was perfect|social|thirdPlace|5|8|',
    -- Existential events
    'stared at the ceiling for 20 minutes doing the math on my life|existential|home|4|4|full moon',
    'had a dream that felt more real than today|existential|home|5|6|',
    'felt suddenly and completely okay for no reason|existential|thirdPlace|5|8|',
    'googled something that led to an existential spiral|existential|home|5|3|',
    'thought about time and had to sit down|existential|home|5|4|',
    -- Mundane events
    'forgot what I walked into the room for three times|mundane|home|5|4|lack of sleep',
    'lost my keys and found them in my hand|mundane|home|5|5|',
    'spilled coffee on my shirt before leaving the house|mundane|home|4|3|',
    'got a song stuck in my head that I haven''t heard in 10 years|mundane|transit|5|5|',
    'ran the dishwasher without soap|mundane|home|5|4|',
    'bought fruit and actually ate it|mundane|thirdPlace|5|7|',
    'made my bed and it genuinely improved my day|mundane|home|5|7|'
  ];
  e TEXT;
  parts TEXT[];
  e_title TEXT;
  e_cat TEXT;
  e_loc TEXT;
  e_mb INTEGER;
  e_ma INTEGER;
  e_trigger TEXT;
  r_score NUMERIC;
  fp JSONB;
  events_per_day INTEGER;
  hour_offset INTEGER;
BEGIN
  RAISE NOTICE 'Seeding 90 days of life events...';

  FOR i IN 0..89 LOOP
    event_date := NOW() - (i || ' days')::INTERVAL;
    -- Vary events per day: weekends slightly more chaotic
    events_per_day := CASE
      WHEN EXTRACT(DOW FROM event_date) IN (0, 6) THEN 2 + floor(random() * 3)::int
      ELSE 1 + floor(random() * 2)::int
    END;

    FOR j IN 1..events_per_day LOOP
      -- Pick random event
      e := events[1 + floor(random() * array_length(events, 1))::int];
      parts := string_to_array(e, '|');
      e_title := parts[1];
      e_cat := parts[2];
      e_loc := parts[3];
      e_mb := parts[4]::int + floor((random() * 3 - 1))::int;
      e_ma := parts[5]::int + floor((random() * 3 - 1))::int;
      e_trigger := NULLIF(trim(parts[6]), '');

      -- Clamp moods
      e_mb := GREATEST(1, LEAST(10, e_mb));
      e_ma := GREATEST(1, LEAST(10, e_ma));

      -- Randomness score
      r_score := 30 + random() * 70;

      -- Frequency pattern
      fp := jsonb_build_object(
        'daily', round((random() * 2)::numeric, 2),
        'weekly', round((random() * 3 + 0.5)::numeric, 2),
        'monthly', round((random() * 8 + 1)::numeric, 2),
        'evidence_strength', round((random() * 0.9)::numeric, 2)
      );

      -- Time of day: weighted toward morning (8-10) and evening (20-23)
      hour_offset := CASE
        WHEN random() < 0.3 THEN 7 + floor(random() * 3)::int
        WHEN random() < 0.6 THEN 12 + floor(random() * 4)::int
        ELSE 19 + floor(random() * 4)::int
      END;

      INSERT INTO life_events (
        user_id, event_title, event_category, randomness_score,
        frequency_pattern, timestamp, location_rough,
        mood_before, mood_after, is_recurring_trigger, tags, raw_entropy
      ) VALUES (
        user_id, e_title, e_cat, r_score,
        fp,
        event_date + (hour_offset || ' hours')::interval + (floor(random()*60) || ' minutes')::interval,
        e_loc, e_mb, e_ma, e_trigger,
        ARRAY[]::text[], round((random() * 100)::numeric, 2)
      );
    END LOOP;
  END LOOP;

  -- Update user chaos index based on seeded data
  UPDATE users SET chaos_index = 67.3 + (random() * 10 - 5)
  WHERE id = user_id;

  RAISE NOTICE '✓ Seeded 90 days of life events';
END $$;

-- Update autocomplete corpus with seeded event vocabulary
INSERT INTO autocomplete_corpus (user_id, base_term, suggestion, suggestion_type, weight)
SELECT
  '00000000-0000-0000-0000-000000000001',
  lower(split_part(event_title, ' ', 1)),
  event_title,
  'learned',
  1.0 + (randomness_score / 100.0)
FROM life_events
WHERE user_id = '00000000-0000-0000-0000-000000000001'
  AND length(event_title) > 10
ON CONFLICT (user_id, base_term, suggestion) DO UPDATE
SET weight = LEAST(5.0, autocomplete_corpus.weight + 0.2),
    usage_count = autocomplete_corpus.usage_count + 1;

EOSQL

echo ""
echo "✅ Seed complete!"
echo "   90 days of human chaos injected into the database."
echo "   Refresh the dashboard to see your patterns emerge."
echo ""
