-- Táticas da party: alvo preferido, uso da Ginga e quem fica na retaguarda.
ALTER TABLE players ADD COLUMN tactics TEXT NOT NULL DEFAULT '{}';
