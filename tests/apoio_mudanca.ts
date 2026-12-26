import { somarDiasUteis } from '../src/obras/calendario.js';
import { bancos, novoUsuario } from './apoio.js';
import { aceitarPreRequisito } from '../src/servicos/pre_requisitos.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { confirmarContatoMudanca, confirmarEmailMudanca, solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';

/** CPF sintético com dígitos verificadores válidos. */
export const CPF_TESTE = '11144477735';

/** Cria um pedido, confirma o e-mail com o código enviado e confirma o contato pela administração. Devolve o protocolo. */
export async function pedidoConfirmado(
  pool: typeof bancos.app,
  org: { id: string; admin: { id: string } },
  p: { nome: string; email: string; unidade: string; dataPrevista: string; cpf?: string; telefone?: string; condicao?: 'proprietario' | 'inquilino' | 'morador' },
): Promise<string> {
  let codigo = '';
  const protocolo = await solicitarAutorizacaoMudanca(pool, org.id, { cpf: CPF_TESTE, condicao: 'inquilino', ...p }, async (_e, c) => {
    codigo = c;
  });
  await confirmarEmailMudanca(pool, org.id, protocolo, p.email, codigo);
  const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
  await confirmarContatoMudanca(pool, { organizacaoId: org.id, usuarioId: org.admin.id } as never, id);
  return protocolo;
}

/** Usuário do Setor de Obras da organização de teste (aprova a autorização de mudança). */
export async function contextoObras(org: { id: string; admin: { id: string } }): Promise<{ organizacaoId: string; usuarioId: string }> {
  const u = await novoUsuario('obras');
  await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: ['obras'] });
  return { organizacaoId: org.id, usuarioId: u.id };
}

/** Administração aceita todos os pré-requisitos da unidade (cenário de aprovação completa). */
export async function aceitarTodosPreRequisitos(org: { id: string; admin: { id: string } }, identificador: string): Promise<void> {
  const unidade = (await bancos.dono.query('SELECT id FROM cadastro.unidades WHERE organizacao_id = $1 AND identificador = $2', [org.id, identificador])).rows[0].id as string;
  const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const ontem = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  for (const item of ['documento_posse', 'interfone', 'limpeza_lote', 'limpeza_rua', 'jardinagem', 'sentinel']) {
    await aceitarPreRequisito(bancos.app, ctx, unidade, item, ontem);
  }
}

/** Próximo dia útil: mudança não pode cair em fim de semana ou feriado. */
export const proximoDiaUtil = () => somarDiasUteis(new Date().toISOString().slice(0, 10), 1);
