-- 0120 | Vaga fixa: confirmação de presença por e-mail opcional.
-- Por padrão a vaga fixa não recebe o e-mail de confirmação (o fornecedor só cancela se não puder vir).
-- A administração liga a opção quando o fornecedor pedir; aí as visitas seguem a regra dos não fixos.
ALTER TABLE servicos.vagas_fixas_food_truck
  ADD COLUMN IF NOT EXISTS confirmacao_email boolean NOT NULL DEFAULT false;
