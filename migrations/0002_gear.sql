-- Patuás, equipamentos, refino, figurinhas e masmorras

ALTER TABLE players ADD COLUMN minerio      INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN protecao     INTEGER NOT NULL DEFAULT 0;  -- Pedras de Proteção (refino)
ALTER TABLE players ADD COLUMN energy       INTEGER NOT NULL DEFAULT 60; -- Fôlego para masmorras
ALTER TABLE players ADD COLUMN energy_at    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN dungeon_max  TEXT    NOT NULL DEFAULT '{}'; -- andar máximo vencido por masmorra
ALTER TABLE players ADD COLUMN starter_gear INTEGER NOT NULL DEFAULT 0;

CREATE TABLE items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL,          -- 'patua' | 'equip'
  slot       TEXT    NOT NULL,          -- patuá: '1'..'6'; equip: arma | armadura | acessorio
  set_key    TEXT,                      -- conjunto do patuá
  rarity     INTEGER NOT NULL,
  level      INTEGER NOT NULL DEFAULT 0, -- nível do patuá ou refino do equipamento
  main       TEXT,                      -- atributo principal do patuá
  subs       TEXT    NOT NULL DEFAULT '[]',
  sticker    TEXT,                      -- figurinha encaixada (só equipamento)
  hero_key   TEXT,                      -- herói que está usando (NULL = na mochila)
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_items_user ON items(user_id);

CREATE TABLE stickers (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sticker_key TEXT    NOT NULL,
  count       INTEGER NOT NULL DEFAULT 0,  -- cópias soltas
  in_album    INTEGER NOT NULL DEFAULT 0,  -- já colada no álbum
  PRIMARY KEY (user_id, sticker_key)
);

-- Registro de refinos (auditoria das chances, que são públicas)
CREATE TABLE refine_log (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id  INTEGER NOT NULL,
  item_id  INTEGER NOT NULL,
  target   INTEGER NOT NULL,
  success  INTEGER NOT NULL,
  protect  INTEGER NOT NULL,
  at       INTEGER NOT NULL
);
