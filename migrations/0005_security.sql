-- Segurança: verificação em 2 etapas (TOTP) para ADM.
ALTER TABLE users ADD COLUMN totp_secret  TEXT;                       -- segredo confirmado (base32)
ALTER TABLE users ADD COLUMN totp_pending TEXT;                       -- segredo gerado, aguardando o 1º código
ALTER TABLE users ADD COLUMN totp_last    INTEGER NOT NULL DEFAULT 0; -- último código usado (contra reuso)
ALTER TABLE sessions ADD COLUMN mfa_at    INTEGER NOT NULL DEFAULT 0; -- quando esta sessão confirmou o código

-- Os limites antigos usavam o IP sem proteção; a partir de agora só guardamos um apelido (hash).
DELETE FROM rate_limits;
