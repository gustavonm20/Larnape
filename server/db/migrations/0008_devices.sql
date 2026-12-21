-- 0008: phones paired to reach the app through Tailscale (Phase 2B). See docs/adr/0022.

-- A device that may use the API from outside this PC. The token is random and
-- only its SHA-256 hash is kept here; the phone holds the token in a cookie.
-- A device belongs to the installation, not to a person: each person is still
-- chosen inside the app (ADR 0011).
CREATE TABLE device (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  token_hash    TEXT    NOT NULL UNIQUE,
  created_at    TEXT    NOT NULL,
  last_seen_at  TEXT,
  revoked_at    TEXT
);
