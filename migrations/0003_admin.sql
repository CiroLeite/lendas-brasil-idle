-- Histórico de ações de ADM: tudo que for dado ou alterado fica registrado.
CREATE TABLE admin_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id  INTEGER NOT NULL,
  target_id INTEGER NOT NULL,
  action    TEXT    NOT NULL,
  detail    TEXT    NOT NULL,
  at        INTEGER NOT NULL
);
CREATE INDEX idx_admin_log_at ON admin_log(at);
