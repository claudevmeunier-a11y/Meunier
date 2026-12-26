import type pg from 'pg';
import { comOrganizacao, transacao } from '../nucleo/db';
import { criarUsuario } from '../identidade/servico';
import { gerarSenhaTemporaria } from '../identidade/senha_temporaria';
import { hashToken, novoToken } from '../seguranca/cripto';
import { registrar } from '../auditoria/registro';

/**
 * Pedido de cadastro de Food Truck por e-mail.
 *
 * O fornecedor escreve para o endereço do Food Truck (ex.: foodtruck@goldenpark.eco.br). O sistema:
 *  1. ignora respostas automáticas, listas, remetentes do próprio domínio, falhas de autenticação e repetições;
 *  2. limita os pedidos (1 por remetente a cada 24 h e um teto diário para a organização);
 *  3. se o e-mail já tem acesso na organização, só orienta a usar "Esqueci minha senha";
 *  4. senão, cria a conta (sem senha utilizável) com o papel food_truck e um link de primeiro acesso;
 *  5. responde com o passo a passo e avisa a Administração.
 * O cadastro entra sem ficha: o fornecedor preenche a ficha no portal e ela segue para a aprovação
 * manual da Administração. Sem aprovação, não há agendamento (regra existente). Nenhuma senha vai por e-mail.
 */

export type MensagemRecebida = {
  mensagemId: string;
  de: string;
  nome?: string | null;
  /** Cabeçalhos relevantes, em minúsculas: auto-submitted, precedence, list-id, x-autoreply... */
  cabecalhos?: Record<string, string | undefined>;
  /** Resultado da autenticação do remetente, quando o provedor informa. */
  autenticacao?: { spf?: string; dkim?: string; dmarc?: string };
};

export type ResultadoPedido =
  | { resultado: 'duplicado' }
  | { resultado: 'ignorado'; motivo: string }
  | { resultado: 'limite'; motivo: string }
  | { resultado: 'ja_cadastrado' }
  | { resultado: 'conta_criada'; usuarioId: string };

export type EnvioPedido = {
  responder: (p: { para: string; assunto: string; texto: string }) => Promise<void>;
  avisarAdministracao: (p: { assunto: string; texto: string }) => Promise<void>;
};

export const LIMITE_DIARIO_ORGANIZACAO = 20;
/** Motivo registrado quando o teto diário barra a criação da conta; é o único limite que recebe resposta. */
const TETO_DIARIO = 'teto diário atingido';
const VALIDADE_PRIMEIRO_ACESSO_HORAS = 72;

const REMETENTES_AUTOMATICOS = /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounce[s]?|notifica(c|ç)(o|õ)es|notifications?)@/i;

function normalizarEmail(email: string): string | null {
  const m = email.trim().toLowerCase().match(/<([^>]+)>$/);
  const e = (m ? m[1] : email).trim().toLowerCase();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e) && e.length <= 200 ? e : null;
}

function nomeLimpo(nome: string | null | undefined, email: string): string {
  const n = (nome ?? '').replace(/["<>]/g, '').replace(/\s+/g, ' ').trim();
  return (n.length >= 2 ? n : email.split('@')[0]).slice(0, 120);
}

/** Motivo para ignorar a mensagem, ou null se ela deve ser tratada. */
export function motivoParaIgnorar(m: MensagemRecebida, email: string | null, dominioProprio: string): string | null {
  if (!email) return 'remetente inválido';
  if (REMETENTES_AUTOMATICOS.test(email)) return 'remetente automático';
  if (email.endsWith(`@${dominioProprio.toLowerCase()}`)) return 'remetente do próprio domínio';
  const h = m.cabecalhos ?? {};
  const auto = (h['auto-submitted'] ?? '').toLowerCase();
  if (auto && auto !== 'no') return 'resposta automática';
  if (/^(bulk|junk|list|auto_reply)$/i.test((h['precedence'] ?? '').trim())) return 'mensagem em massa';
  if (h['list-id'] || h['list-unsubscribe']) return 'lista de e-mails';
  if (h['x-autoreply'] || h['x-autorespond'] || h['x-auto-response-suppress']) return 'resposta automática';
  const a = m.autenticacao;
  if (a) {
    const falhou = (v?: string) => v !== undefined && !/^pass$/i.test(v.trim());
    if (falhou(a.dmarc) || (falhou(a.spf) && falhou(a.dkim))) return 'remetente não autenticado';
  }
  return null;
}

function textoResposta(nome: string, link: string): string {
  return [
    `Olá, ${nome}!`,
    '',
    'Recebemos seu pedido de cadastro como fornecedor de Food Truck da Associação Golden Park.',
    '',
    'Passo a passo:',
    `1. Crie sua senha pelo link abaixo (vale por ${VALIDADE_PRIMEIRO_ACESSO_HORAS} horas e uma única vez):`,
    `   ${link}`,
    '2. Entre no site com este e-mail e a senha criada.',
    '3. Preencha "Meu cadastro": nome fantasia, categoria, WhatsApp, CPF do responsável, veículo e documentos.',
    '4. Aceite as Regras de uso.',
    '5. Aguarde a aprovação da Administração. Você receberá um e-mail quando o cadastro for aprovado; a partir daí poderá agendar visitas.',
    '',
    'Se o link expirar, use "Esqueci minha senha" na página de entrada para receber um novo.',
    'Nunca enviamos senhas por e-mail. Se não foi você que pediu, ignore esta mensagem.',
    '',
    'Associação Golden Park',
  ].join('\n');
}

/**
 * Resposta quando o teto diário é atingido. O pedido não se perde: a Administração é avisada
 * e o fornecedor sabe que foi recebido, em vez de ficar sem retorno e reenviar.
 */
function textoTetoDiario(): string {
  return [
    'Olá!',
    '',
    'Recebemos seu pedido de cadastro no Food Truck do Golden Park.',
    'Hoje chegaram muitos pedidos, então o seu será tratado pela Administração em seguida.',
    'Você receberá o passo a passo para criar seu acesso assim que isso acontecer. Não é preciso enviar outra mensagem.',
    '',
    'Associação Golden Park',
  ].join('\n');
}

function textoJaCadastrado(entrar: string): string {
  return [
    'Olá!',
    '',
    'Este e-mail já tem acesso ao sistema da Associação Golden Park.',
    `Para entrar, acesse ${entrar} e, se não lembrar a senha, use "Esqueci minha senha" para receber um link de redefinição.`,
    '',
    'Associação Golden Park',
  ].join('\n');
}

/** Processa uma mensagem recebida. Idempotente pelo identificador da mensagem. */
export async function processarPedidoCadastroEmail(
  pool: pg.Pool,
  organizacaoId: string,
  m: MensagemRecebida,
  envio: EnvioPedido,
  opcoes: { urlPublica: string; dominioProprio: string; limiteDiario?: number },
): Promise<ResultadoPedido> {
  const mensagemId = (m.mensagemId ?? '').trim().slice(0, 500);
  if (!mensagemId) return { resultado: 'ignorado', motivo: 'mensagem sem identificador' };
  const email = normalizarEmail(m.de ?? '');
  const remetente = email ?? ((m.de ?? '').trim().toLowerCase().slice(0, 200) || 'desconhecido');
  const nome = email ? nomeLimpo(m.nome, email) : null;

  // 1) Registro idempotente + filtros + limites, numa transação.
  type Decisao = { tipo: 'duplicado' } | { tipo: 'ignorado' | 'limite'; motivo: string } | { tipo: 'ja_cadastrado' } | { tipo: 'criar' };
  const decisao: Decisao = await comOrganizacao(pool, organizacaoId, async (c) => {
    const ja = (await c.query('SELECT 1 FROM servicos.pedidos_cadastro_food_truck_email WHERE organizacao_id = $1 AND mensagem_id = $2', [organizacaoId, mensagemId])).rows[0];
    if (ja) return { tipo: 'duplicado' };
    const gravar = async (resultado: string, motivo: string | null) => {
      await c.query(
        `INSERT INTO servicos.pedidos_cadastro_food_truck_email (organizacao_id, mensagem_id, remetente_email, remetente_nome, resultado, motivo)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (organizacao_id, mensagem_id) DO NOTHING`,
        [organizacaoId, mensagemId, remetente.slice(0, 200).padEnd(3, '?'), nome, resultado, motivo],
      );
      await registrar(c, { organizacaoId, acao: 'pedido_cadastro_food_truck_email', alvoTipo: 'email', dados: { resultado, motivo } });
    };
    const motivo = motivoParaIgnorar(m, email, opcoes.dominioProprio);
    if (motivo) { await gravar('ignorado', motivo); return { tipo: 'ignorado', motivo }; }
    const doRemetente = (await c.query(
      `SELECT count(*)::int AS n FROM servicos.pedidos_cadastro_food_truck_email
        WHERE organizacao_id = $1 AND remetente_email = $2 AND resultado IN ('conta_criada','ja_cadastrado') AND recebido_em > now() - interval '24 hours'`,
      [organizacaoId, email],
    )).rows[0].n as number;
    if (doRemetente > 0) { await gravar('limite', 'pedido repetido em 24 h'); return { tipo: 'limite', motivo: 'pedido repetido em 24 h' }; }
    // Quem já tem acesso é atendido antes do teto: ele não cria conta, então não deve ser barrado por ele.
    const vinculo = (await c.query(
      `SELECT 1 FROM identidade.participacoes p JOIN identidade.usuarios u ON u.id = p.usuario_id
        WHERE p.organizacao_id = $1 AND u.email = $2 AND p.excluido_em IS NULL`,
      [organizacaoId, email],
    )).rows[0];
    if (vinculo) { await gravar('ja_cadastrado', null); return { tipo: 'ja_cadastrado' }; }
    const doDia = (await c.query(
      `SELECT count(*)::int AS n FROM servicos.pedidos_cadastro_food_truck_email
        WHERE organizacao_id = $1 AND resultado = 'conta_criada' AND recebido_em > now() - interval '24 hours'`,
      [organizacaoId],
    )).rows[0].n as number;
    if (doDia >= (opcoes.limiteDiario ?? LIMITE_DIARIO_ORGANIZACAO)) { await gravar('limite', TETO_DIARIO); return { tipo: 'limite', motivo: TETO_DIARIO }; }
    return { tipo: 'criar' };
  });

  if (decisao.tipo === 'duplicado') return { resultado: 'duplicado' };
  if (decisao.tipo === 'limite' && decisao.motivo === TETO_DIARIO) {
    // Pedido repetido em 24 h não recebe resposta, para não realimentar envios em série.
    await envio.responder({ para: email!, assunto: 'Recebemos seu pedido · Food Truck Golden Park', texto: textoTetoDiario() });
    await envio.avisarAdministracao({
      assunto: 'Pedido de cadastro de Food Truck acima do teto diário',
      texto: 'Um pedido de cadastro chegou depois do teto diário e não gerou conta automaticamente.\nO fornecedor foi avisado de que a Administração vai tratá-lo. Cadastre-o pela Central de Food Trucks ou peça que ele reenvie amanhã.',
    });
    return { resultado: 'limite', motivo: decisao.motivo };
  }
  if (decisao.tipo === 'ignorado' || decisao.tipo === 'limite') return { resultado: decisao.tipo, motivo: decisao.motivo };
  const entrar = `${opcoes.urlPublica}/entrar`;
  if (decisao.tipo === 'ja_cadastrado') {
    await envio.responder({ para: email!, assunto: 'Seu acesso ao Food Truck · Golden Park', texto: textoJaCadastrado(entrar) });
    return { resultado: 'ja_cadastrado' };
  }

  // 2) Conta (sem senha utilizável), vínculo com o papel food_truck e registro do pedido.
  let usuarioId = (await pool.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0]?.id as string | undefined;
  if (!usuarioId) usuarioId = await criarUsuario(pool, { email: email!, nome: nome!, senha: gerarSenhaTemporaria(24) });
  const id = usuarioId;
  const criado = await comOrganizacao(pool, organizacaoId, async (c) => {
    const ja = (await c.query('SELECT 1 FROM servicos.pedidos_cadastro_food_truck_email WHERE organizacao_id = $1 AND mensagem_id = $2', [organizacaoId, mensagemId])).rows[0];
    if (ja) return false;
    const vinculo = (await c.query('SELECT id, excluido_em FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2', [organizacaoId, id])).rows[0];
    let participacaoId: string;
    if (vinculo) {
      participacaoId = vinculo.id;
      await c.query('UPDATE identidade.participacoes SET ativo = true, excluido_em = NULL WHERE organizacao_id = $1 AND id = $2', [organizacaoId, participacaoId]);
      await c.query('DELETE FROM identidade.participacao_papeis WHERE organizacao_id = $1 AND participacao_id = $2', [organizacaoId, participacaoId]);
    } else {
      participacaoId = (await c.query('INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id', [organizacaoId, id])).rows[0].id;
    }
    const papel = (await c.query("SELECT id FROM identidade.papeis WHERE codigo = 'food_truck'")).rows[0];
    if (!papel) throw new Error('Papel food_truck inexistente.');
    await c.query('INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)', [organizacaoId, participacaoId, papel.id]);
    await c.query(
      `INSERT INTO servicos.pedidos_cadastro_food_truck_email (organizacao_id, mensagem_id, remetente_email, remetente_nome, resultado, usuario_id)
       VALUES ($1, $2, $3, $4, 'conta_criada', $5)`,
      [organizacaoId, mensagemId, email, nome, id],
    );
    await registrar(c, { organizacaoId, acao: 'fornecedor_food_truck_cadastrado_por_email', alvoTipo: 'pessoa', alvoId: id, dados: { participacaoId } });
    return true;
  });
  if (!criado) return { resultado: 'duplicado' };

  // 3) Link de primeiro acesso (mesma tabela da redefinição de senha; uso único).
  const token = novoToken();
  await transacao(pool, async (c) => {
    await c.query(
      `INSERT INTO identidade.redefinicoes_senha (usuario_id, token_hash, expira_em)
       VALUES ($1, $2, now() + make_interval(hours => $3::int))`,
      [id, hashToken(token), VALIDADE_PRIMEIRO_ACESSO_HORAS],
    );
    await registrar(c, { usuarioId: id, acao: 'primeiro_acesso_gerado' });
  });
  const link = `${opcoes.urlPublica}/entrar/redefinir?token=${token}`;
  await envio.responder({ para: email!, assunto: 'Cadastro de Food Truck · Golden Park', texto: textoResposta(nome!, link) });
  await envio.avisarAdministracao({
    assunto: 'Novo pedido de cadastro de Food Truck (por e-mail)',
    texto: `Um fornecedor pediu cadastro por e-mail e recebeu o passo a passo.\nA ficha entrará "em análise" quando ele preencher. Acompanhe na Central de Food Trucks.`,
  });
  return { resultado: 'conta_criada', usuarioId: id };
}
