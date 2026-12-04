-- Rotina: missões diárias, metas semanais e presente de login (JSON, renovado no servidor).
ALTER TABLE players ADD COLUMN routine TEXT NOT NULL DEFAULT '{}';
