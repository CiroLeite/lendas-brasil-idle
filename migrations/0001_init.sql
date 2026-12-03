-- Lendas do Brasil Idle — esquema inicial
-- Todo o estado do jogo vive aqui, no servidor. O navegador só mostra.

CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  username    TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash   TEXT NOT NULL,
  pass_salt   TEXT NOT NULL,
  is_admin    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE players (
  user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  gold          INTEGER NOT NULL DEFAULT 0,
  patacas       INTEGER NOT NULL DEFAULT 0,
  stage_max     INTEGER NOT NULL DEFAULT 0,   -- último estágio vencido
  farm_stage    INTEGER NOT NULL DEFAULT 1,   -- onde a party farma no idle
  last_claim    INTEGER NOT NULL,             -- ms do último "coletar"
  last_fight    INTEGER NOT NULL DEFAULT 0,
  party         TEXT NOT NULL DEFAULT '[]',   -- JSON com até 4 hero_key
  pity5         INTEGER NOT NULL DEFAULT 0,   -- invocações desde o último 5★
  novato_pulls  INTEGER NOT NULL DEFAULT 0,   -- invocações no banner de novato
  novato_got5   INTEGER NOT NULL DEFAULT 0,
  total_pulls   INTEGER NOT NULL DEFAULT 0,
  version       INTEGER NOT NULL DEFAULT 0    -- trava otimista contra corrida
);

CREATE TABLE heroes (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hero_key   TEXT NOT NULL,
  level      INTEGER NOT NULL DEFAULT 1,
  xp         INTEGER NOT NULL DEFAULT 0,
  dupes      INTEGER NOT NULL DEFAULT 0,      -- cópias extras (viram fragmentos)
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, hero_key)
);

CREATE TABLE rate_limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- Registro de invocações: auditoria do gacha (as chances são públicas).
CREATE TABLE summon_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL,
  banner    TEXT NOT NULL,
  hero_key  TEXT NOT NULL,
  rarity    INTEGER NOT NULL,
  pity_at   INTEGER NOT NULL,
  at        INTEGER NOT NULL
);
CREATE INDEX idx_summon_user ON summon_log(user_id, at);
