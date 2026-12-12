import { bancos, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { confirmarContatoMudanca, confirmarEmailMudanca, solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';

/** CPF sintético com dígitos verificadores válidos. */
export const CPF_TESTE = '11144477735';

/** Cria um pedido, confirma o e-mail com o código enviado e confirma o contato pela administração. Devolve o protocolo. */
export async function pedidoConfirmado(
  pool: typeof bancos.app,
  org: { id: string; admin: { id: string } },
  p: { nome: string; email: string; unidade: string; dataPrevista: string; cpf?: string; telefone?: string; condicao?: 'proprietario' | 'inquilino' },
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
