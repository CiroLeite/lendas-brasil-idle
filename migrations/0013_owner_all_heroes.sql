-- Pedido do dono (04/12/2026): todos os heróis na conta cirok4, para testar sem invocar.
-- Não mexe nos que ele já tem; fica registrado no histórico de ADM.
INSERT OR IGNORE INTO heroes (user_id, hero_key, level, xp, dupes, created_at)
  SELECT u.id, k.key, 1, 0, 0, CAST(strftime('%s','now') AS INTEGER) * 1000
  FROM users u, (SELECT value AS key FROM json_each('["ze_gibao","toinha","benedita","severina","tonho","ventania","catireiro","raizeira","raimundo","toada","mc","nina","velha_guarda","payador","peao","cangaceira","caboclo","folia","violeiro","pantaneiro","garimpeiro","lurdinha","curandeira","arpoador","seringueira","peconheiro","carimbo","canoeira","muralista","porta_bandeira","capoeira_lapa","slam","dudu","beatbox","lanceiro","gaiteiro","fronteira","chimarreira","chula","fulozinha","caipora","boi","iemanja","xango","mae_ouro","oxossi","guaraci","pai_mato","iara","boto_rosa","curupira","jaci","matinta","naia","uirapuru","saci","cuca","ogum","iansa","boitata","oxum","tupa","gralha","jaci_jatere","ravenna","tropeira"]')) k
  WHERE u.username = 'cirok4';
INSERT INTO admin_log (admin_id, target_id, action, detail, at)
  SELECT id, id, 'grant-hero', '{"hero":"todos","via":"migration 0013"}', CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users
  WHERE username = 'cirok4';
