-- 0002: several people in the same Larnape (docs/adr/0011).
-- Each person has their own profile, settings, milestones and study days.
-- The profile becomes a JSON document validated by Zod (docs/adr/0012), so it can
-- fit any situation; an existing Phase 1 profile is kept as person 1 (version 1,
-- upgraded by the app when it is read).

CREATE TABLE person (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  profile       TEXT    NOT NULL CHECK (json_valid(profile)),   -- JSON, see shared/schemas/profile.ts
  onboarded_at  TEXT    NOT NULL,                                -- ISO instant: the plan starts that day
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

INSERT INTO person (id, name, profile, onboarded_at, created_at, updated_at)
SELECT
  1,
  CASE WHEN trim(display_name) = '' THEN 'Você' ELSE substr(trim(display_name), 1, 60) END,
  json_object(
    'version', 1,
    'displayName', display_name,
    'course', course,
    'semester', semester,
    'classGroup', class_group,
    'graduationMonth', graduation_month,
    'internshipStart', internship_start,
    'internshipArea', internship_area,
    'internshipTeam', internship_team,
    'internshipTasks', internship_tasks,
    'workModel', work_model,
    'internshipHoursPerWeek', internship_hours_per_week,
    'studyHoursPerWeek', study_hours_per_week,
    'preferredDays', json(preferred_days),
    'preferredTime', preferred_time,
    'english', json_object(
      'reading', english_reading,
      'listening', english_listening,
      'speaking', english_speaking,
      'writing', english_writing
    ),
    'goals', json(goals),
    'goalsNote', goals_note
  ),
  COALESCE(onboarded_at, updated_at),
  COALESCE(onboarded_at, updated_at),
  updated_at
FROM user_profile;

-- Settings: one row per person, plus the text size.
CREATE TABLE settings_new (
  person_id          INTEGER PRIMARY KEY REFERENCES person (id) ON DELETE CASCADE,
  theme              TEXT    NOT NULL CHECK (theme IN ('dark', 'light', 'system')),
  sound              INTEGER NOT NULL CHECK (sound IN (0, 1)),
  motion             TEXT    NOT NULL CHECK (motion IN ('system', 'reduced')),
  text_size          TEXT    NOT NULL DEFAULT 'normal' CHECK (text_size IN ('normal', 'large', 'larger')),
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
INSERT INTO settings_new (
  person_id, theme, sound, motion, day_rollover_hour, unplugged_weekday, rest_weekdays,
  exam_periods, episode_minutes, rhythm, autoplay_next, ai_enabled, updated_at
)
SELECT 1, theme, sound, motion, day_rollover_hour, unplugged_weekday, rest_weekdays,
       exam_periods, episode_minutes, rhythm, autoplay_next, ai_enabled, updated_at
FROM settings
WHERE EXISTS (SELECT 1 FROM person WHERE id = 1);
DROP TABLE settings;
ALTER TABLE settings_new RENAME TO settings;

-- Milestones: the id is unique per person; two more source statuses.
CREATE TABLE milestone_new (
  person_id      INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  id             TEXT    NOT NULL,
  rule_id        TEXT,
  title          TEXT    NOT NULL,
  description    TEXT    NOT NULL DEFAULT '',
  kind           TEXT    NOT NULL,
  date           TEXT    NOT NULL,                          -- YYYY-MM-DD
  precision      TEXT    NOT NULL CHECK (precision IN ('day', 'month', 'quarter')),
  source         TEXT    NOT NULL,
  report_status  TEXT    NOT NULL CHECK (report_status IN
                   ('verified', 'unverified', 'uncertain', 'cited', 'profile', 'suggestion')),
  link_verified  INTEGER NOT NULL DEFAULT 0 CHECK (link_verified IN (0, 1)),
  is_estimate    INTEGER NOT NULL DEFAULT 0 CHECK (is_estimate IN (0, 1)),
  caveat         TEXT,
  edited         INTEGER NOT NULL DEFAULT 0 CHECK (edited IN (0, 1)),
  done_at        TEXT,
  notes          TEXT    NOT NULL DEFAULT '',
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  PRIMARY KEY (person_id, id)
);
INSERT INTO milestone_new (
  person_id, id, rule_id, title, description, kind, date, precision, source, report_status,
  link_verified, is_estimate, caveat, edited, done_at, notes, created_at, updated_at
)
SELECT 1, id, rule_id, title, description, kind, date, precision, source, report_status,
       link_verified, is_estimate, caveat, edited, done_at, notes, created_at, updated_at
FROM milestone
WHERE EXISTS (SELECT 1 FROM person WHERE id = 1);
DROP TABLE milestone;
ALTER TABLE milestone_new RENAME TO milestone;
CREATE INDEX milestone_person_date_idx ON milestone (person_id, date);

-- Study days: one row per person and day.
CREATE TABLE streak_day_new (
  person_id      INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  local_day      TEXT    NOT NULL,                          -- YYYY-MM-DD
  minutes        INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  scenes         INTEGER NOT NULL DEFAULT 0 CHECK (scenes >= 0),
  min_goal_met   INTEGER NOT NULL DEFAULT 0 CHECK (min_goal_met IN (0, 1)),
  full_goal_met  INTEGER NOT NULL DEFAULT 0 CHECK (full_goal_met IN (0, 1)),
  flag           TEXT    CHECK (flag IN ('rest', 'exam')),
  updated_at     TEXT    NOT NULL,
  PRIMARY KEY (person_id, local_day)
);
INSERT INTO streak_day_new (
  person_id, local_day, minutes, scenes, min_goal_met, full_goal_met, flag, updated_at
)
SELECT 1, local_day, minutes, scenes, min_goal_met, full_goal_met, flag, updated_at
FROM streak_day
WHERE EXISTS (SELECT 1 FROM person WHERE id = 1);
DROP TABLE streak_day;
ALTER TABLE streak_day_new RENAME TO streak_day;

DROP TABLE user_profile;
