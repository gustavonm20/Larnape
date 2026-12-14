-- 0001: profile, settings, milestones and study days.
-- Written by hand on purpose (docs/adr/0002). server/db/schema.ts must describe
-- the same tables; server/db/database.test.ts checks that they match.

-- Single row (id = 1): who you are and your internship.
CREATE TABLE user_profile (
  id                         INTEGER PRIMARY KEY CHECK (id = 1),
  display_name               TEXT    NOT NULL DEFAULT '',
  course                     TEXT    NOT NULL,
  semester                   INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 10),
  class_group                TEXT    NOT NULL DEFAULT '',
  graduation_month           TEXT    NOT NULL,              -- YYYY-MM
  internship_start           TEXT    NOT NULL,              -- YYYY-MM-DD
  internship_area            TEXT    NOT NULL,
  internship_team            TEXT    NOT NULL DEFAULT '',
  internship_tasks           TEXT    NOT NULL DEFAULT '',
  work_model                 TEXT    NOT NULL CHECK (work_model IN ('onsite', 'hybrid', 'remote')),
  internship_hours_per_week  INTEGER NOT NULL CHECK (internship_hours_per_week BETWEEN 1 AND 30),
  study_hours_per_week       REAL    NOT NULL CHECK (study_hours_per_week > 0),
  preferred_days             TEXT    NOT NULL,              -- JSON array of ISO weekdays (1 = Monday)
  preferred_time             TEXT    NOT NULL,
  english_reading            INTEGER NOT NULL CHECK (english_reading BETWEEN 1 AND 5),
  english_listening          INTEGER NOT NULL CHECK (english_listening BETWEEN 1 AND 5),
  english_speaking           INTEGER NOT NULL CHECK (english_speaking BETWEEN 1 AND 5),
  english_writing            INTEGER NOT NULL CHECK (english_writing BETWEEN 1 AND 5),
  goals                      TEXT    NOT NULL,              -- JSON array
  goals_note                 TEXT    NOT NULL DEFAULT '',
  onboarded_at               TEXT,                          -- ISO instant
  updated_at                 TEXT    NOT NULL
);

-- Single row (id = 1): preferences and game rules you can change.
CREATE TABLE settings (
  id                 INTEGER PRIMARY KEY CHECK (id = 1),
  theme              TEXT    NOT NULL CHECK (theme IN ('dark', 'light', 'system')),
  sound              INTEGER NOT NULL CHECK (sound IN (0, 1)),
  motion             TEXT    NOT NULL CHECK (motion IN ('system', 'reduced')),
  day_rollover_hour  INTEGER NOT NULL CHECK (day_rollover_hour IN (0, 3)),
  unplugged_weekday  INTEGER NOT NULL CHECK (unplugged_weekday BETWEEN 1 AND 7),
  rest_weekdays      TEXT    NOT NULL,                      -- JSON array
  exam_periods       TEXT    NOT NULL,                      -- JSON array of {start, end, label}
  episode_minutes    INTEGER NOT NULL CHECK (episode_minutes IN (15, 25, 40, 60)),
  rhythm             TEXT    NOT NULL,                      -- JSON object: weekday -> focus
  autoplay_next      INTEGER NOT NULL CHECK (autoplay_next IN (0, 1)),
  ai_enabled         INTEGER NOT NULL CHECK (ai_enabled IN (0, 1)),
  updated_at         TEXT    NOT NULL
);

-- Career timeline. Rows with a rule_id come from content/marcos.yaml and are
-- recalculated when the profile changes, unless you edited them (edited = 1).
CREATE TABLE milestone (
  id             TEXT    PRIMARY KEY,
  rule_id        TEXT,
  title          TEXT    NOT NULL,
  description    TEXT    NOT NULL DEFAULT '',
  kind           TEXT    NOT NULL,
  date           TEXT    NOT NULL,                          -- YYYY-MM-DD
  precision      TEXT    NOT NULL CHECK (precision IN ('day', 'month', 'quarter')),
  source         TEXT    NOT NULL,
  report_status  TEXT    NOT NULL CHECK (report_status IN ('verified', 'unverified', 'uncertain', 'cited')),
  link_verified  INTEGER NOT NULL DEFAULT 0 CHECK (link_verified IN (0, 1)),
  is_estimate    INTEGER NOT NULL DEFAULT 0 CHECK (is_estimate IN (0, 1)),
  caveat         TEXT,
  edited         INTEGER NOT NULL DEFAULT 0 CHECK (edited IN (0, 1)),
  done_at        TEXT,
  notes          TEXT    NOT NULL DEFAULT '',
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

CREATE INDEX milestone_date_idx ON milestone (date);

-- One row per study day (local day in America/Sao_Paulo). Filled in by Phase 2.
CREATE TABLE streak_day (
  local_day      TEXT    PRIMARY KEY,                       -- YYYY-MM-DD
  minutes        INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  scenes         INTEGER NOT NULL DEFAULT 0 CHECK (scenes >= 0),
  min_goal_met   INTEGER NOT NULL DEFAULT 0 CHECK (min_goal_met IN (0, 1)),
  full_goal_met  INTEGER NOT NULL DEFAULT 0 CHECK (full_goal_met IN (0, 1)),
  flag           TEXT    CHECK (flag IN ('rest', 'exam')),
  updated_at     TEXT    NOT NULL
);
