ALTER TABLE servicos.parametros_food_truck ADD COLUMN email_notificacoes_admin text;

CREATE TABLE servicos.notificacoes_food_truck (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organizacao_id uuid NOT NULL,
 usuario_id uuid NOT NULL,
 destino text NOT NULL CHECK (destino IN ('administracao','fornecedor')),
 transacao bigint NOT NULL DEFAULT txid_current(),
 itens text[] NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT now(),
 proxima_tentativa timestamptz NOT NULL DEFAULT now(),
 tentativas integer NOT NULL DEFAULT 0,
 enviado_em timestamptz,
 ultimo_erro text,
 UNIQUE (organizacao_id,usuario_id,destino,transacao)
);

ALTER TABLE servicos.notificacoes_food_truck ENABLE ROW LEVEL SECURITY;

ALTER TABLE servicos.notificacoes_food_truck FORCE ROW LEVEL SECURITY;

CREATE POLICY isolamento ON servicos.notificacoes_food_truck USING (organizacao_id=plataforma.contexto_organizacao()) WITH CHECK (organizacao_id=plataforma.contexto_organizacao());

GRANT SELECT,INSERT,UPDATE ON servicos.notificacoes_food_truck TO meunier_app;

CREATE INDEX notificacoes_ft_pendentes ON servicos.notificacoes_food_truck (organizacao_id,proxima_tentativa) WHERE enviado_em IS NULL;

CREATE FUNCTION servicos.enfileirar_notificacao_ft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE origem text := current_setting('app.food_truck_notificacao',true);
  org uuid; fornecedor uuid; destino_email text; item text;
BEGIN
  IF origem IS NULL OR origem NOT IN ('administracao','fornecedor') THEN RETURN NEW; END IF;
  destino_email := CASE WHEN origem='administracao' THEN 'fornecedor' ELSE 'administracao' END;
  IF TG_TABLE_NAME='fichas_food_truck' THEN
    org:=NEW.organizacao_id; fornecedor:=NEW.usuario_id;
    IF TG_OP='INSERT' THEN item:='Cadastro criado';
    ELSE
      IF ROW(OLD.nome,OLD.tipo_comida,OLD.descricao,OLD.whatsapp,OLD.cardapio_url,OLD.responsavel_nome,OLD.cpf_cifrado,OLD.endereco,OLD.placa,OLD.tipo_veiculo,OLD.marca_veiculo,OLD.modelo_veiculo,OLD.cor_veiculo,OLD.especialidade,OLD.instagram,OLD.formas_pagamento,OLD.aceita_encomendas,OLD.faz_entrega,OLD.observacao_comercial,OLD.whatsapp_divulgacao,OLD.tipos_alimento,OLD.hora_inicio,OLD.hora_fim,OLD.regulamento_aceito_em,OLD.situacao_cadastro,OLD.motivo_correcao,OLD.modalidade_agendamento,OLD.documento,OLD.documento_nome,OLD.documento_tipo)
        IS NOT DISTINCT FROM ROW(NEW.nome,NEW.tipo_comida,NEW.descricao,NEW.whatsapp,NEW.cardapio_url,NEW.responsavel_nome,NEW.cpf_cifrado,NEW.endereco,NEW.placa,NEW.tipo_veiculo,NEW.marca_veiculo,NEW.modelo_veiculo,NEW.cor_veiculo,NEW.especialidade,NEW.instagram,NEW.formas_pagamento,NEW.aceita_encomendas,NEW.faz_entrega,NEW.observacao_comercial,NEW.whatsapp_divulgacao,NEW.tipos_alimento,NEW.hora_inicio,NEW.hora_fim,NEW.regulamento_aceito_em,NEW.situacao_cadastro,NEW.motivo_correcao,NEW.modalidade_agendamento,NEW.documento,NEW.documento_nome,NEW.documento_tipo) THEN RETURN NEW; END IF;
      IF origem='administracao' AND NEW.situacao_cadastro='aprovado' AND OLD.situacao_cadastro IS DISTINCT FROM NEW.situacao_cadastro THEN item:='Cadastro aprovado';
      ELSIF origem='administracao' AND NEW.situacao_cadastro='correcao' AND ROW(OLD.situacao_cadastro,OLD.motivo_correcao) IS DISTINCT FROM ROW(NEW.situacao_cadastro,NEW.motivo_correcao) THEN item:='Correções solicitadas no cadastro (consulte os detalhes no portal)';
      ELSE item:='Ficha cadastral atualizada'; END IF;
    END IF;
  ELSIF TG_TABLE_NAME='usuarios' THEN
    org:=plataforma.contexto_organizacao(); fornecedor:=NEW.id;
    IF NOT EXISTS(SELECT 1 FROM servicos.fichas_food_truck f WHERE f.organizacao_id=org AND f.usuario_id=fornecedor) THEN RETURN NEW; END IF;
    IF OLD.foto_perfil IS DISTINCT FROM NEW.foto_perfil OR OLD.foto_perfil_tipo IS DISTINCT FROM NEW.foto_perfil_tipo THEN item:='Foto ou logomarca atualizada';
    ELSIF ROW(OLD.email,OLD.nome) IS DISTINCT FROM ROW(NEW.email,NEW.nome) THEN item:='Dados de identificação ou e-mail de acesso atualizados';
    ELSE RETURN NEW; END IF;
  ELSIF TG_TABLE_NAME='agendamentos_food_truck' THEN
    org:=NEW.organizacao_id; fornecedor:=NEW.agendado_por;
    IF fornecedor IS NULL THEN RETURN NEW; END IF;
    IF TG_OP='INSERT' THEN item:='Visita agendada: '||to_char(NEW.data,'DD/MM/YYYY');
    ELSIF ROW(OLD.data,OLD.categoria,OLD.hora_inicio,OLD.hora_fim,OLD.estado,OLD.presenca_registrada_em) IS DISTINCT FROM ROW(NEW.data,NEW.categoria,NEW.hora_inicio,NEW.hora_fim,NEW.estado,NEW.presenca_registrada_em) THEN
      IF NEW.estado='cancelada' AND OLD.estado IS DISTINCT FROM NEW.estado THEN item:='Visita cancelada: '||to_char(NEW.data,'DD/MM/YYYY');
      ELSIF NEW.estado='falta' AND OLD.estado IS DISTINCT FROM NEW.estado THEN item:='Falta registrada: '||to_char(NEW.data,'DD/MM/YYYY');
      ELSIF NEW.presenca_registrada_em IS DISTINCT FROM OLD.presenca_registrada_em THEN item:='Presença registrada: '||to_char(NEW.data,'DD/MM/YYYY');
      ELSIF NEW.data IS DISTINCT FROM OLD.data THEN item:='Visita alterada: '||to_char(OLD.data,'DD/MM/YYYY')||' para '||to_char(NEW.data,'DD/MM/YYYY');
      ELSE item:='Visita atualizada: '||to_char(NEW.data,'DD/MM/YYYY'); END IF;
    ELSE RETURN NEW; END IF;
  ELSIF TG_TABLE_NAME='vagas_fixas_food_truck' THEN
    IF origem<>'administracao' THEN RETURN NEW; END IF;
    org:=NEW.organizacao_id; fornecedor:=NEW.usuario_id;
    IF TG_OP='INSERT' THEN item:='Vaga fixa cadastrada';
    ELSIF ROW(OLD.dia_semana,OLD.categoria,OLD.hora_inicio,OLD.hora_fim,OLD.ativo,OLD.frequencia_semanas,OLD.data_referencia) IS DISTINCT FROM ROW(NEW.dia_semana,NEW.categoria,NEW.hora_inicio,NEW.hora_fim,NEW.ativo,NEW.frequencia_semanas,NEW.data_referencia) THEN item:='Configuração da vaga fixa alterada';
    ELSE RETURN NEW; END IF;
  ELSE RETURN NEW; END IF;
  IF org IS NULL OR fornecedor IS NULL THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM servicos.parametros_food_truck p WHERE p.organizacao_id=org AND p.email_notificacoes_admin IS NOT NULL) THEN RETURN NEW; END IF;
  INSERT INTO servicos.notificacoes_food_truck(organizacao_id,usuario_id,destino,itens)
    VALUES (org,fornecedor,destino_email,ARRAY[item])
    ON CONFLICT (organizacao_id,usuario_id,destino,transacao) DO UPDATE SET itens=ARRAY(SELECT DISTINCT x FROM unnest(notificacoes_food_truck.itens||EXCLUDED.itens) x ORDER BY x);
  RETURN NEW;
END;
$$;

CREATE TRIGGER notificar_ficha_ft AFTER INSERT OR UPDATE ON servicos.fichas_food_truck FOR EACH ROW EXECUTE FUNCTION servicos.enfileirar_notificacao_ft();

CREATE TRIGGER notificar_agenda_ft AFTER INSERT OR UPDATE ON servicos.agendamentos_food_truck FOR EACH ROW EXECUTE FUNCTION servicos.enfileirar_notificacao_ft();

CREATE TRIGGER notificar_vaga_fixa_ft AFTER INSERT OR UPDATE ON servicos.vagas_fixas_food_truck FOR EACH ROW EXECUTE FUNCTION servicos.enfileirar_notificacao_ft();

CREATE TRIGGER notificar_identidade_ft AFTER UPDATE OF foto_perfil,foto_perfil_tipo,email,nome ON identidade.usuarios FOR EACH ROW EXECUTE FUNCTION servicos.enfileirar_notificacao_ft();
