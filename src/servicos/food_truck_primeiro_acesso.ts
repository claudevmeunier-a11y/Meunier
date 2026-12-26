import type pg from 'pg';
import { comOrganizacao, transacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { hashToken, novoToken } from '../seguranca/cripto';

/**
 * Link de primeiro acesso enviado pela Administração.
 *
 * As fichas vindas do grupo de WhatsApp têm conta criada, mas sem senha utilizável: ninguém nunca
 * entrou. Parte delas também veio sem e-mail, com endereço provisório. Quando o fornecedor informa
 * o e-mail dele, a Administração registra aqui e o sistema manda o link — o mesmo caminho do
 * cadastro por e-mail, sem depender da caixa foodtruck@ estar ativa.
 *
 * O link vale 72 horas e uma única vez, e nenhuma senha trafega por e-mail. Mandar "Esqueci minha
 * senha" para quem nunca teve senha confunde, e aquele link dura 60 minutos — curto demais para
 * quem vai mexer à noite.
 */
const VALIDADE_HORAS = 72;

export type ResultadoPrimeiroAcesso = { nome: string; email: string; token: string };

/** Troca o e-mail de acesso do fornecedor, quando ele informa o endereço verdadeiro. */
export async function definirEmailFornecedor(pool: pg.Pool, ctx: Contexto, usuarioId: string, email: string): Promise<void> {
  const novo = email.trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(novo) || novo.length > 200) throw new ErroValidacao('Informe um e-mail válido.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const f = (await c.query(
      `SELECT u.email AS atual FROM servicos.fichas_food_truck f JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2`,
      [ctx.organizacaoId, usuarioId],
    )).rows[0];
    if (!f) throw new ErroValidacao('Fornecedor não encontrado.');
    if (f.atual === novo) return;
    const emUso = (await c.query('SELECT 1 FROM identidade.usuarios WHERE email = $1 AND id <> $2', [novo, usuarioId])).rowCount;
    if (emUso) throw new ErroValidacao('Este e-mail já é usado por outra conta. Confira o endereço informado pelo fornecedor.');
    await c.query('UPDATE identidade.usuarios SET email = $2 WHERE id = $1', [usuarioId, novo]);
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck.email_acesso_definido',
      alvoTipo: 'pessoa', alvoId: usuarioId, dados: { provisorioAntes: String(f.atual).startsWith('pendente.') },
    });
  });
}

/**
 * Gera o link de primeiro acesso do fornecedor. Quem chama envia o e-mail e não guarda o token.
 * Recusa endereço provisório: sem e-mail verdadeiro, o convite não chega a lugar nenhum.
 */
export async function gerarLinkPrimeiroAcesso(pool: pg.Pool, ctx: Contexto, usuarioId: string): Promise<ResultadoPrimeiroAcesso> {
  const dados = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const f = (await c.query(
      `SELECT f.nome, u.email FROM servicos.fichas_food_truck f JOIN identidade.usuarios u ON u.id = f.usuario_id
         JOIN identidade.participacoes p ON p.organizacao_id = f.organizacao_id AND p.usuario_id = f.usuario_id AND p.excluido_em IS NULL
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2`,
      [ctx.organizacaoId, usuarioId],
    )).rows[0];
    if (!f) throw new ErroValidacao('Fornecedor não encontrado.');
    const email = String(f.email);
    if (email.startsWith('pendente.') || email.endsWith('.invalid')) {
      throw new ErroValidacao('Este fornecedor ainda está sem e-mail. Informe o endereço que ele passou antes de enviar o link.');
    }
    return { nome: f.nome as string, email };
  });

  const token = novoToken();
  await transacao(pool, async (c) => {
    await c.query(
      `INSERT INTO identidade.redefinicoes_senha (usuario_id, token_hash, expira_em)
       VALUES ($1, $2, now() + make_interval(hours => $3::int))`,
      [usuarioId, hashToken(token), VALIDADE_HORAS],
    );
    await registrar(c, { usuarioId, acao: 'primeiro_acesso_gerado' });
  });
  await comOrganizacao(pool, ctx.organizacaoId, (c) => registrar(c, {
    organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck.primeiro_acesso_enviado',
    alvoTipo: 'pessoa', alvoId: usuarioId, dados: { validadeHoras: VALIDADE_HORAS },
  }));
  return { ...dados, token };
}

/** Passo a passo do fornecedor. Nenhuma senha vai no texto: só o link de uso único. */
export function textoPrimeiroAcesso(nome: string, link: string): string {
  return [
    `Olá! O acesso de ${nome} ao portal do Food Truck do Golden Park está liberado.`,
    '',
    'Para começar, crie sua senha pelo endereço abaixo. Ele vale por 72 horas e só pode ser usado uma vez:',
    link,
    '',
    'Depois de entrar, complete sua ficha — inclusive o tipo principal do seu Food Truck — e aceite as Regras de uso.',
    'Assim que a Administração aprovar o cadastro, você já pode agendar suas visitas.',
    '',
    'Qualquer dúvida, é só responder esta mensagem.',
    '',
    'Associação Golden Park',
  ].join('\n');
}
