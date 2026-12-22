-- Скільки місця займає своя картинка листівки: щоб не переповнити безкоштовне сховище.
ALTER TABLE cards ADD COLUMN image_bytes INTEGER NOT NULL DEFAULT 0;
CREATE INDEX idx_cards_image ON cards (image_bytes) WHERE image_bytes > 0;
