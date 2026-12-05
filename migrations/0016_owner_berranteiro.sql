-- Expansão do Pantanal (05/12/2026): o herói novo (Berranteiro) também vai para a conta do dono,
-- no mesmo padrão da 0014 (6★, nível 45, desperto 5). Só cirok4; fica no histórico de ADM.
INSERT OR IGNORE INTO heroes (user_id, hero_key, level, xp, dupes, stars, awaken, created_at)
  SELECT id, 'berranteiro', 45, 0, 0, 6, 5, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users WHERE username = 'cirok4';
INSERT INTO admin_log (admin_id, target_id, action, detail, at)
  SELECT id, id, 'grant-hero', '{"hero":"berranteiro","via":"migration 0016"}', CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users
  WHERE username = 'cirok4';
