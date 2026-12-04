-- Pedido do dono do jogo: a heroína Ravenna (edição limitada) vai para a conta dele (cirok4).
-- Só age se a conta existir e ainda não tiver a Ravenna; fica registrado no histórico de ADM.
INSERT INTO heroes (user_id, hero_key, level, xp, dupes, created_at)
  SELECT id, 'ravenna', 1, 0, 0, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users
  WHERE username = 'cirok4' AND NOT EXISTS (SELECT 1 FROM heroes h WHERE h.user_id = users.id AND h.hero_key = 'ravenna');
INSERT INTO admin_log (admin_id, target_id, action, detail, at)
  SELECT id, id, 'grant-hero', '{"hero":"ravenna","via":"migration 0010"}', CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users
  WHERE username = 'cirok4';
