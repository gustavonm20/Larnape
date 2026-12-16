-- 0004: the learning engine (Phase 2.2). Study sessions, answers, progress per
-- activity and XP, all per person. Streaks, levels and mastery are not stored:
-- they are derived from these rows by the pure rules in shared/domain (ADR 0003).

-- One sitting with an episode (or a special, an unplugged session, a review).
CREATE TABLE study_session (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id         INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  activity_id       TEXT    NOT NULL,
  kind              TEXT    NOT NULL CHECK (kind IN ('regular', 'reinforcement', 'special', 'unplugged', 'review', 'placement')),
  started_at        TEXT    NOT NULL,                       -- ISO instant
  ended_at          TEXT,                                   -- null while in progress
  local_day         TEXT,                                   -- study day of the end (rollover applied)
  minutes           INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  scenes_completed  INTEGER NOT NULL DEFAULT 0 CHECK (scenes_completed BETWEEN 0 AND 5),
  completed         INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
);
CREATE INDEX study_session_person_idx ON study_session (person_id, local_day);

-- One answer to one exercise.
CREATE TABLE attempt (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id      INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  session_id     INTEGER REFERENCES study_session (id) ON DELETE SET NULL,
  exercise_id    TEXT    NOT NULL,
  activity_id    TEXT,
  topic          TEXT    NOT NULL,                         -- fundamental id, 'english' or 'theme'
  exercise_type  TEXT    NOT NULL,
  difficulty     INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  correct        INTEGER NOT NULL CHECK (correct IN (0, 1)),
  score          REAL    NOT NULL CHECK (score BETWEEN 0 AND 1),
  confidence     INTEGER CHECK (confidence BETWEEN 1 AND 5),
  ai_use         TEXT    NOT NULL DEFAULT 'none' CHECK (ai_use IN ('none', 'concept', 'hint', 'solution')),
  hints_used     INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
  time_ms        INTEGER NOT NULL DEFAULT 0 CHECK (time_ms >= 0),
  first_try      INTEGER NOT NULL CHECK (first_try IN (0, 1)),
  unplugged      INTEGER NOT NULL DEFAULT 0 CHECK (unplugged IN (0, 1)),
  answer         TEXT    NOT NULL DEFAULT 'null',          -- JSON
  local_day      TEXT    NOT NULL,
  created_at     TEXT    NOT NULL
);
CREATE INDEX attempt_person_topic_idx ON attempt (person_id, topic, created_at);

-- Where each activity stands (docs/adr/0013: activities open by completion).
CREATE TABLE activity_progress (
  person_id    INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  activity_id  TEXT    NOT NULL,
  status       TEXT    NOT NULL CHECK (status IN ('in-progress', 'done', 'skipped')),
  mastered     INTEGER NOT NULL DEFAULT 0 CHECK (mastered IN (0, 1)),
  best_score   REAL    CHECK (best_score BETWEEN 0 AND 1),
  started_at   TEXT    NOT NULL,
  done_at      TEXT,
  updated_at   TEXT    NOT NULL,
  PRIMARY KEY (person_id, activity_id)
);

-- Every XP gain, so the total and the level are always a sum (never a counter).
CREATE TABLE xp_event (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id   INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  type        TEXT    NOT NULL CHECK (type IN ('scene', 'firstTryItem', 'episode', 'dailyGoal', 'unplugged', 'reelEntry', 'special', 'finale')),
  amount      INTEGER NOT NULL CHECK (amount > 0),
  ref_id      TEXT,
  local_day   TEXT    NOT NULL,
  created_at  TEXT    NOT NULL
);
CREATE INDEX xp_event_person_idx ON xp_event (person_id, local_day);
