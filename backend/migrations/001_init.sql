-- Migration 001: Initial schema for accounts, sessions, tokens, profiles, game records, and match history

CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS verification_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    purpose TEXT NOT NULL, -- 'VERIFY_EMAIL' | 'RESET_PASSWORD'
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tokens_user_purpose ON verification_tokens(user_id, purpose);

CREATE TABLE IF NOT EXISTS player_profiles (
    user_id INTEGER PRIMARY KEY,
    explorer_name TEXT NOT NULL,
    suit_color TEXT NOT NULL DEFAULT '#e2e8f0',
    visor_finish TEXT NOT NULL DEFAULT 'CYAN_CHROME',
    trim_color TEXT NOT NULL DEFAULT '#38bdf8',
    settings_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS game_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    mode TEXT NOT NULL,       -- 'CAMPAIGN' | 'INFINITY' | 'GRAVITY_SHIFT' | 'MULTIPLAYER'
    level_key TEXT NOT NULL,  -- 'level_1'..'level_5', 'endless', 'puzzle_1'..'puzzle_4', 'race'
    best_time_ms INTEGER,
    best_score INTEGER NOT NULL DEFAULT 0,
    best_coins INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    matches_played INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, mode, level_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_records_user ON game_records(user_id);

CREATE TABLE IF NOT EXISTS match_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_code TEXT NOT NULL,
    course_id TEXT NOT NULL,
    winner_user_id INTEGER,
    results_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (winner_user_id) REFERENCES users(id) ON DELETE SET NULL
);
