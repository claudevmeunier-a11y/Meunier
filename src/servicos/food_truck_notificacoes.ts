import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';

type Mensagem = { para: string; assunto: string; texto: string; idempotencia?: string };
type Enviar = (p: Mensagem) => Promise<void>;
type Linha = { id: string; destino: 'administracao'|'fornecedor'; itens: string[]; email: string | null; nome: string; tentativas: number };
export function comporNotificacaoFoodTruck(l: Linha): Mensagem | null {
  const para = l.email?.trim();
  if (!para || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para) || para.endsWith('.invalid')) return null;
  const admin = l.destino === 'administracao';
  const titulo = admin ? 'Food Truck — alterações realizadas pelo fornecedor' : 'Food Truck — alterações realizadas pela administração';
  const link = admin ? 'https://goldenpark.eco.br/admin/food-truck/fornecedores' : 'https://goldenpark.eco.br/portal/food-truck';
  return { para, assunto: titulo, texto: [`Fornecedor: ${l.nome}`, '', ...l.itens.map(i => '- ' + i), '', 'Consulte os detalhes no portal autenticado:', link, '', 'Associação Golden Park Ecolazer Residence'].join('\n'), idempotencia: 'food-truck-notificacao-' + l.id };
}

/** Reserva mensagens antes de enviar; uma falha fica pendente e não repete a alteração de dados. */
export async function processarNotificacoesFoodTruck(pool: pg.Pool, organizacaoId: string, enviar: Enviar, usuarioId?: string, limite=5): Promise<{ enviados: number; pendentes: number }> {
  const resultado={enviados:0,pendentes:0};
  for (let i=0;i<limite;i++) {
    const l = await comOrganizacao(pool,organizacaoId,async c => {
      const r = await c.query(`WITH prox AS (
        SELECT id FROM servicos.notificacoes_food_truck WHERE organizacao_id=$1 AND enviado_em IS NULL AND proxima_tentativa<=now()
          AND ($2::uuid IS NULL OR usuario_id=$2) ORDER BY criado_em,id LIMIT 1 FOR UPDATE SKIP LOCKED
      ), reservada AS (
        UPDATE servicos.notificacoes_food_truck n SET tentativas=n.tentativas+1, proxima_tentativa=now()+interval '15 minutes'
          FROM prox WHERE n.id=prox.id RETURNING n.*
      )
      SELECT n.id,n.destino,n.itens,n.tentativas,coalesce(f.nome,u.nome,'Food Truck') AS nome,
        CASE WHEN n.destino='administracao' THEN p.email_notificacoes_admin ELSE u.email END AS email
      FROM reservada n LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id=n.organizacao_id AND f.usuario_id=n.usuario_id
      LEFT JOIN identidade.usuarios u ON u.id=n.usuario_id LEFT JOIN servicos.parametros_food_truck p ON p.organizacao_id=n.organizacao_id`, [organizacaoId,usuarioId??null]);
      return r.rows[0] as Linha|undefined;
    });
    if (!l) break;
    let erro:string|null=null;
    const msg=comporNotificacaoFoodTruck(l);
    try { if (!msg) erro='Destinatário sem e-mail válido'; else await enviar(msg); } catch { erro='Falha no envio do e-mail'; }
    await comOrganizacao(pool,organizacaoId,c=>c.query(`UPDATE servicos.notificacoes_food_truck SET
      enviado_em=CASE WHEN $2::text IS NULL THEN now() ELSE NULL END, ultimo_erro=$2,
      proxima_tentativa=CASE WHEN $2::text IS NULL THEN now() ELSE now()+make_interval(mins=>LEAST(1440,15*tentativas)) END
      WHERE organizacao_id=$3 AND id=$1 AND enviado_em IS NULL`,[l.id,erro,organizacaoId]));
    if (erro) resultado.pendentes++; else resultado.enviados++;
  }
  return resultado;
}

/** O cadastro/visita já foi salvo; se o envio imediato falhar a rotina tentará novamente. */
export async function tentarNotificacoesFoodTruck(pool: pg.Pool, organizacaoId: string, enviar: Enviar, usuarioId?: string): Promise<void> {
  try { await processarNotificacoesFoodTruck(pool,organizacaoId,enviar,usuarioId); } catch { console.error('Notificações Food Truck pendentes de processamento'); }
}
