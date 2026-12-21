-- 0006: the placement test (nivelamento, Phase 2.5). See docs/adr/0021.

-- One finished placement test of one person, for one fundamental. Every answer
-- is also an attempt (session kind 'placement'), so mastery learns from it.
CREATE TABLE placement_result (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  topic           TEXT    NOT NULL,
  level           INTEGER NOT NULL CHECK (level BETWEEN 0 AND 5),
  correct         INTEGER NOT NULL CHECK (correct >= 0),
  total           INTEGER NOT NULL CHECK (total BETWEEN 1 AND 20),
  steps           TEXT    NOT NULL DEFAULT '[]',          -- JSON: [{ id, difficulty, correct }]
  local_day       TEXT    NOT NULL,
  created_at      TEXT    NOT NULL
);
CREATE INDEX placement_person_topic_idx ON placement_result (person_id, topic, created_at);
