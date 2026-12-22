CREATE TABLE cards (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT,                                   -- NULL для гостя
  template_id TEXT NOT NULL,
  payload     TEXT NOT NULL CHECK (json_valid(payload)),
  created_at  INTEGER NOT NULL,                       -- unix-час у секундах
  expires_at  INTEGER,                                -- NULL = безстрокова
  views       INTEGER NOT NULL DEFAULT 0
);

-- Для щоденного прибирання прострочених листівок
CREATE INDEX idx_cards_expires ON cards (expires_at) WHERE expires_at IS NOT NULL;
-- Для майбутнього списку «мої листівки» і ліміту на 3 активні
CREATE INDEX idx_cards_owner ON cards (owner_id, created_at) WHERE owner_id IS NOT NULL;

-- Денний лічильник створених листівок. Замість IP зберігається його HMAC.
CREATE TABLE daily_quota (
  day     TEXT NOT NULL,                              -- YYYY-MM-DD, UTC
  ip_hash TEXT NOT NULL,
  used    INTEGER NOT NULL,
  PRIMARY KEY (day, ip_hash)
) WITHOUT ROWID;
