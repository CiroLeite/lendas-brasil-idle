-- Tutorial: até qual dica o jogador já viu (só visual; não dá recompensa).
ALTER TABLE players ADD COLUMN tutorial INTEGER NOT NULL DEFAULT 0;
