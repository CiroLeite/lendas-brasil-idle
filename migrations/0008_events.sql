-- Serra do Roncador (torre, temporada mensal) e Chefe da Semana, com ranking.
ALTER TABLE players ADD COLUMN tower_season TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN tower_best INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN tower_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN boss_week INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN boss_best INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN boss_day TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN boss_tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN boss_tiers INTEGER NOT NULL DEFAULT 0;
CREATE INDEX idx_players_tower ON players (tower_season, tower_best DESC, tower_at);
CREATE INDEX idx_players_boss ON players (boss_week, boss_best DESC);
