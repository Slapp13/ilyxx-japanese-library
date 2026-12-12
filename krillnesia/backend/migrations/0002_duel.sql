ALTER TABLE party_rooms ADD COLUMN game_type TEXT NOT NULL DEFAULT 'party' CHECK (game_type IN ('party', 'duel'));
CREATE INDEX IF NOT EXISTS party_rooms_game_type_status_idx ON party_rooms(game_type, visibility, status, expires_at);
