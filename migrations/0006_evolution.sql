-- Evolução de heróis (estrelas além da raridade), despertar com cópias e o material Fitas.
ALTER TABLE heroes ADD COLUMN stars INTEGER NOT NULL DEFAULT 0;   -- 0 = raridade natural
ALTER TABLE heroes ADD COLUMN awaken INTEGER NOT NULL DEFAULT 0;  -- 0 a 5
ALTER TABLE players ADD COLUMN fitas INTEGER NOT NULL DEFAULT 0;
