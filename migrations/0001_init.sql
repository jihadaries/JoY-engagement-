-- J & Y engagement invitations: initial schema.
-- One invitation (personal link) per person. Household is an optional, organizer-only label.

CREATE TABLE invitation (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,          -- SHA-256 of the link token; used for lookups
  token_enc TEXT NOT NULL,                  -- AES-GCM encrypted token, so organizers can copy links again
  display_name TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar', 'en')),
  host_side TEXT NOT NULL DEFAULT 'both' CHECK (host_side IN ('jihad', 'yasser', 'both')),
  household TEXT,
  phone TEXT,                               -- private; used only to open WhatsApp for the organizer
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE rsvp (
  invitation_id TEXT PRIMARY KEY REFERENCES invitation(id) ON DELETE CASCADE,
  attendance TEXT NOT NULL CHECK (attendance IN ('yes', 'no')),
  version INTEGER NOT NULL DEFAULT 1,       -- optimistic concurrency between devices
  last_request_id TEXT,                     -- idempotency: a retried submission is not applied twice
  source TEXT NOT NULL DEFAULT 'guest' CHECK (source IN ('guest', 'organizer')),
  updated_by TEXT,                          -- organizer email for corrections/offline replies
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE attendee (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitation(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  display_name TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  attending INTEGER NOT NULL DEFAULT 1,
  word_for_yasser TEXT,
  word_for_jihad TEXT
);
CREATE INDEX attendee_by_invitation ON attendee (invitation_id, position);

CREATE TABLE rsvp_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_id TEXT NOT NULL,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,                      -- 'guest' or organizer email
  action TEXT NOT NULL,                     -- 'submit', 'organizer_edit', 'organizer_clear'
  snapshot TEXT                             -- JSON of the saved response
);
CREATE INDEX audit_by_invitation ON rsvp_audit (invitation_id, at);

CREATE TABLE event_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  start_time TEXT NOT NULL,
  time_is_final INTEGER NOT NULL DEFAULT 0,
  venue_ar TEXT,
  venue_en TEXT,
  venue_is_final INTEGER NOT NULL DEFAULT 0,
  map_url TEXT,
  rsvp_deadline TEXT,
  updated_at TEXT,
  updated_by TEXT
);
INSERT INTO event_config (id, start_time, time_is_final, venue_is_final, rsvp_deadline)
VALUES (1, '15:00', 0, 0, '2027-01-15');

CREATE TABLE rate_limit (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
