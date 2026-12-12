PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('guest','account')),
  google_sub TEXT UNIQUE,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT 'Penyelam',
  username TEXT UNIQUE,
  avatar_url TEXT,
  share_answers INTEGER NOT NULL DEFAULT 1 CHECK (share_answers IN (0,1)),
  rating INTEGER NOT NULL DEFAULT 1000,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  csrf_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_player_idx ON sessions(player_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS csrf_tokens (
  token_hash TEXT PRIMARY KEY,
  session_token_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS csrf_tokens_session_idx ON csrf_tokens(session_token_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS csrf_tokens_expiry_idx ON csrf_tokens(expires_at);

CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash TEXT PRIMARY KEY,
  nonce TEXT NOT NULL,
  verifier TEXT NOT NULL,
  guest_player_id TEXT,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS guest_merges (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  guest_player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  UNIQUE(sender_id, receiver_id),
  CHECK(sender_id <> receiver_id)
);
CREATE INDEX IF NOT EXISTS friend_requests_receiver_idx ON friend_requests(receiver_id, created_at);

CREATE TABLE IF NOT EXISTS friendships (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(player_id, friend_id),
  CHECK(player_id <> friend_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(blocker_id, blocked_id),
  CHECK(blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS friend_invites (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_runs (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_date TEXT NOT NULL,
  round INTEGER NOT NULL DEFAULT 0,
  round_start INTEGER,
  completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
  prompts_json TEXT NOT NULL,
  results_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(player_id, game_date)
);
CREATE TABLE IF NOT EXISTS daily_scores (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_date TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 700),
  results_json TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'server' CHECK(source IN ('server','imported')),
  completed_at INTEGER NOT NULL,
  PRIMARY KEY(player_id, game_date)
);
CREATE INDEX IF NOT EXISTS daily_scores_date_idx ON daily_scores(game_date, score DESC);

CREATE TABLE IF NOT EXISTS party_rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  host_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  host_name TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK(visibility IN ('public','private')),
  mode TEXT NOT NULL CHECK(mode IN ('quick','rated')),
  max_players INTEGER NOT NULL,
  player_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK(status IN ('lobby','playing','finished','expired')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS party_rooms_public_idx ON party_rooms(visibility, status, created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
