-- Скарги на листівки: лише причина й кількість, без даних про того, хто скаржився.
CREATE TABLE reports (
  card_id TEXT NOT NULL,
  reason  TEXT NOT NULL,
  count   INTEGER NOT NULL DEFAULT 1,
  last_at INTEGER NOT NULL,                           -- unix-час у секундах
  PRIMARY KEY (card_id, reason)
) WITHOUT ROWID;
