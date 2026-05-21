-- Migration: 001_create_quadras_table.sql
-- Gerada por: Prisma Migrate / Flyway / Liquibase
-- Data: 2026-05-21
-- Descrição: Criação inicial das tabelas de quadras e reservas

CREATE TABLE IF NOT EXISTS quadras (
  id          VARCHAR(36)  PRIMARY KEY DEFAULT (UUID()),
  nome        VARCHAR(100) NOT NULL,
  ativa       BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reservas (
  id           VARCHAR(36)  PRIMARY KEY DEFAULT (UUID()),
  quadra_id    VARCHAR(36)  NOT NULL,
  usuario_id   VARCHAR(36)  NOT NULL,
  data         DATE         NOT NULL,
  hora_inicio  TIME         NOT NULL,
  hora_fim     TIME         NOT NULL,
  status       ENUM('CONFIRMADA', 'CANCELADA', 'PENDENTE') NOT NULL DEFAULT 'CONFIRMADA',
  criado_em    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_reserva_quadra FOREIGN KEY (quadra_id) REFERENCES quadras(id),
  CONSTRAINT chk_horario CHECK (hora_inicio < hora_fim)
);

-- Índice para buscas de conflito (quadra + data + horário) — crítico para performance
CREATE INDEX idx_reservas_conflito ON reservas (quadra_id, data, hora_inicio, hora_fim);

-- Dados iniciais de exemplo
INSERT INTO quadras (id, nome, ativa) VALUES
  ('quadra-001', 'Quadra A - Futsal', TRUE),
  ('quadra-002', 'Quadra B - Tênis', TRUE),
  ('quadra-003', 'Quadra C - Vôlei', FALSE);
