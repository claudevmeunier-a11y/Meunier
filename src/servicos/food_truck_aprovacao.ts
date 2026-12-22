import { comVisual } from './email_visual';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export type SituacaoCadastro = 'em_analise' | 'aprovado' | 'correcao';
export const ROTULO_SITUACAO_CADASTRO: Record<SituacaoCadastro, string> = {
  em_analise: 'Em análise', aprovado: 'Aprovado', correcao: 'Correção solicitada',
};
export type Aviso = { para: string; assunto: string; texto: string };
export type Envio = (a: Aviso) => Promise<void>;

/** Mensagem para quem ainda não pode agendar, conforme a situação do cadastro. Null quando aprovado. */
export function bloqueioPorCadastro(situacao: string | null | undefined): string | null {
  if (!situacao || situacao === 'aprovado') return null;
  if (situacao === 'correcao') return 'A Administração solicitou correções no seu cadastro. Corrija os dados para poder agendar.';
  return 'Seu cadastro está em análise pela Administração. Você poderá agendar assim que for aprovado.';
}

/** Confere no servidor, dentro da transação, se a ficha (quando existe) está aprovada. */
export async function exigirCadastroAprovado(c: pg.PoolClient, organizacaoId: string, usuarioId: string): Promise<void> {
  const r = await c.query(
    'SELECT situacao_cadastro FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2',
    [organizacaoId, usuarioId],
  );
  const msg = bloqueioPorCadastro(r.rows[0]?.situacao_cadastro as string | undefined);
  if (msg) throw new ErroValidacao(msg);
}

/**
 * Administração decide sobre o cadastro (food_truck.gerenciar). Aprovar exige cadastro completo;
 * solicitar correção exige motivo. Fica na auditoria e o fornecedor é avisado.
 */
export async function decidirCadastro(
  pool: pg.Pool, ctx: Contexto, p: { usuarioId: string; decisao: 'aprovar' | 'correcao'; motivo?: string; notificarPersistente?: boolean }, enviar: Envio,
): Promise<void> {
  const motivo = (p.motivo ?? '').trim();
  if (p.decisao === 'correcao' && (motivo.length < 10 || motivo.length > 500)) throw new ErroValidacao('Informe o que precisa ser corrigido (de 10 a 500 caracteres).');
  const avisos: Aviso[] = [];
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    if (p.notificarPersistente) await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    const f = (await c.query(
      `SELECT f.nome, f.situacao_cadastro, u.email,
              (f.responsavel_nome IS NOT NULL AND f.cpf_cifrado IS NOT NULL AND f.endereco IS NOT NULL AND f.placa IS NOT NULL AND f.documento IS NOT NULL) AS completo
         FROM servicos.fichas_food_truck f JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2 FOR UPDATE OF f`,
      [ctx.organizacaoId, p.usuarioId],
    )).rows[0];
    if (!f) throw new ErroValidacao('Cadastro não encontrado.');
    if (p.decisao === 'aprovar' && !f.completo) throw new ErroValidacao('O cadastro está incompleto (responsável, CPF, endereço, placa e documento). Solicite a correção.');
    const nova: SituacaoCadastro = p.decisao === 'aprovar' ? 'aprovado' : 'correcao';
    await c.query(
      `UPDATE servicos.fichas_food_truck SET situacao_cadastro = $3, analisado_em = now(), analisado_por = $4, motivo_correcao = $5
        WHERE organizacao_id = $1 AND usuario_id = $2`,
      [ctx.organizacaoId, p.usuarioId, nova, ctx.usuarioId, nova === 'correcao' ? motivo : null],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: nova === 'aprovado' ? 'ficha_food_truck_aprovada' : 'ficha_food_truck_correcao_solicitada',
      alvoTipo: 'pessoa', alvoId: p.usuarioId, dados: { anterior: f.situacao_cadastro, ...(nova === 'correcao' ? { motivo } : {}) },
    });
    if (f.email && !p.notificarPersistente) {
      avisos.push(nova === 'aprovado'
        ? { para: f.email, assunto: 'Cadastro do Food Truck aprovado', texto: `O cadastro de ${f.nome} foi aprovado pela Administração do Golden Park. Você já pode agendar suas visitas pelo portal.` }
        : { para: f.email, assunto: 'Correção no cadastro do Food Truck', texto: `A Administração do Golden Park pediu correções no cadastro de ${f.nome}:\n\n${motivo}\n\nAcesse o portal, em Meu cadastro, para corrigir.` });
    }
  });
  for (const a of avisos) await enviar(comVisual(a));
}
