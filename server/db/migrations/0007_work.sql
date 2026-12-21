-- 0007: the Modo Trabalho (Phase 2B). See docs/ideias/modo-trabalho.md §8 and docs/adr/0022.
-- Nothing here is ever sent anywhere, and nothing here writes to the study engine
-- (study_session, attempt, xp_event, streak_day): working gives no XP and no streak.

-- One note of one person, in a tree. The id is a UUID made on the device that
-- wrote the note, so the phone's offline queue can resend it without duplicating.
-- parent_id has no foreign key: a note whose parent is gone shows at the top level.
CREATE TABLE work_note (
  id              TEXT    PRIMARY KEY,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  parent_id       TEXT,
  position        INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),  -- order among the siblings
  title           TEXT    NOT NULL DEFAULT '' CHECK (length(title) <= 200),
  body            TEXT    NOT NULL DEFAULT '' CHECK (length(body) <= 20000),  -- Markdown, stored as text, never run
  tags            TEXT    NOT NULL DEFAULT '[]',          -- JSON list
  inbox           INTEGER NOT NULL DEFAULT 0 CHECK (inbox IN (0, 1)),  -- a quick note not organized yet
  archived_at     TEXT,
  deleted_at      TEXT,                                   -- in the trash since then; purged after 30 days
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX work_note_tree_idx ON work_note (person_id, parent_id, position);

-- One ticket of one person: someone asked for help (service), the person's own
-- work (task) or something to propose (improvement). The app writes the text for
-- the company's system; it never talks to it.
CREATE TABLE ticket (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  title           TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description     TEXT    NOT NULL DEFAULT '' CHECK (length(description) <= 10000),
  type            TEXT    NOT NULL DEFAULT 'service' CHECK (type IN ('service', 'task', 'improvement')),
  requester       TEXT    NOT NULL DEFAULT '' CHECK (length(requester) <= 120),
  category        TEXT    NOT NULL DEFAULT '' CHECK (length(category) <= 60),
  impact          INTEGER NOT NULL DEFAULT 2 CHECK (impact BETWEEN 1 AND 3),    -- 1 high, 3 low
  urgency         INTEGER NOT NULL DEFAULT 2 CHECK (urgency BETWEEN 1 AND 3),   -- 1 high, 3 low
  priority        INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 5),            -- impact + urgency - 1
  status          TEXT    NOT NULL DEFAULT 'new' CHECK (status IN
                    ('new', 'in-progress', 'waiting-user', 'waiting-third', 'resolved', 'closed')),
  steps           TEXT    NOT NULL DEFAULT '' CHECK (length(steps) <= 10000),
  tried           TEXT    NOT NULL DEFAULT '' CHECK (length(tried) <= 10000),
  solution        TEXT    NOT NULL DEFAULT '' CHECK (length(solution) <= 10000),
  cause           TEXT    NOT NULL DEFAULT '' CHECK (length(cause) <= 2000),
  minutes         INTEGER CHECK (minutes IS NULL OR minutes BETWEEN 0 AND 100000),  -- time spent, optional
  resolved_at     TEXT,
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL
);
CREATE INDEX ticket_person_status_idx ON ticket (person_id, status, priority);

-- The timeline of a ticket: created, a status change (from → to), an update
-- (to = the names of the fields changed) or a comment.
CREATE TABLE ticket_event (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  ticket_id       INTEGER NOT NULL REFERENCES ticket (id) ON DELETE CASCADE,
  kind            TEXT    NOT NULL CHECK (kind IN ('created', 'status', 'update', 'comment')),
  from_value      TEXT,
  to_value        TEXT,
  text            TEXT    NOT NULL DEFAULT '' CHECK (length(text) <= 4000),
  at              TEXT    NOT NULL
);
CREATE INDEX ticket_event_ticket_idx ON ticket_event (ticket_id, at);

-- A link between a note and a ticket (for example, the note a ticket came from),
-- with the stretch of text quoted. Ids are text: a note id is a UUID, a ticket id
-- a number written as text.
CREATE TABLE work_link (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id       INTEGER NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  from_kind       TEXT    NOT NULL CHECK (from_kind IN ('note', 'ticket')),
  from_id         TEXT    NOT NULL,
  to_kind         TEXT    NOT NULL CHECK (to_kind IN ('note', 'ticket')),
  to_id           TEXT    NOT NULL,
  excerpt         TEXT    NOT NULL DEFAULT '' CHECK (length(excerpt) <= 4000)
);
CREATE INDEX work_link_from_idx ON work_link (person_id, from_kind, from_id);
CREATE INDEX work_link_to_idx ON work_link (person_id, to_kind, to_id);
