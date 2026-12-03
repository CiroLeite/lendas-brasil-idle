-- Modo livre: conta ADM pode testar sem gastar recursos. Só vale se is_admin = 1.
ALTER TABLE users ADD COLUMN free_mode INTEGER NOT NULL DEFAULT 0;
