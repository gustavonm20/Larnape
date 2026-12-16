-- 0005: the Ensaios (spaced repetition with FSRS, Phase 2.3). See docs/adr/0016.

-- One card of one person. Deck cards keep only where they came from (deck_id and
-- source_id): their text is read from content/baralhos.yaml, in the person's
-- language. Own cards and mistakes keep the text the person wrote.
CREATE TABLE card (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  origin          TEXT    NOT NULL CHECK (origin IN ('deck', 'own', 'mistake')),
  deck_id         TEXT,
  source_id       TEXT,                                    -- card id in the deck, or the exercise of a mistake
  topic           TEXT    NOT NULL,
  front           TEXT    NOT NULL DEFAULT '' CHECK (length(front) <= 2000),
  back            TEXT    NOT NULL DEFAULT '' CHECK (length(back) <= 4000),
  tags            TEXT    NOT NULL DEFAULT '[]',           -- JSON list
  -- FSRS schedule (ts-fsrs card fields)
  due             TEXT    NOT NULL,
  stability       REAL    NOT NULL DEFAULT 0,
  difficulty      REAL    NOT NULL DEFAULT 0,
  scheduled_days  INTEGER NOT NULL DEFAULT 0,
  learning_steps  INTEGER NOT NULL DEFAULT 0,
  reps            INTEGER NOT NULL DEFAULT 0,
  lapses          INTEGER NOT NULL DEFAULT 0,
  state           TEXT    NOT NULL DEFAULT 'new' CHECK (state IN ('new', 'learning', 'review', 'relearning')),
  last_review     TEXT,
  suspended       INTEGER NOT NULL DEFAULT 0 CHECK (suspended IN (0, 1)),
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  CHECK ((origin = 'deck') = (deck_id IS NOT NULL AND source_id IS NOT NULL))
);
CREATE UNIQUE INDEX card_deck_source_idx ON card (person_id, deck_id, source_id) WHERE origin = 'deck';
CREATE INDEX card_person_due_idx ON card (person_id, suspended, due);

-- Every answer to a card, with the schedule it had before (what FSRS needs to
-- replay or re-optimize later).
CREATE TABLE review_log (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  card_id         INTEGER NOT NULL REFERENCES card (id) ON DELETE CASCADE,
  rating          TEXT    NOT NULL CHECK (rating IN ('again', 'hard', 'good', 'easy')),
  state           TEXT    NOT NULL CHECK (state IN ('new', 'learning', 'review', 'relearning')),
  due             TEXT    NOT NULL,
  stability       REAL    NOT NULL,
  difficulty      REAL    NOT NULL,
  scheduled_days  INTEGER NOT NULL,
  learning_steps  INTEGER NOT NULL,
  duration_ms     INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  reviewed_at     TEXT    NOT NULL,
  local_day       TEXT    NOT NULL
);
CREATE INDEX review_log_person_day_idx ON review_log (person_id, local_day);
