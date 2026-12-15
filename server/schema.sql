CREATE TABLE IF NOT EXISTS appointments (
 id TEXT PRIMARY KEY, payload TEXT NOT NULL, created_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent')),
 attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL DEFAULT 0,
 lease TEXT, telegram_message_id TEXT
);
CREATE INDEX IF NOT EXISTS appointments_queue ON appointments(status,next_attempt);
