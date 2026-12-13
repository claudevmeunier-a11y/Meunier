import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';

export type AvisoAniversario = { organizacaoId: string; fichaItemId: string; ano: number; nome: string; emailResponsavel: string };
export type EnviarEmail = (p: { para: string; assunto: string; texto: string }) => Promise<void>;

/** Hoje, em São Paulo, no formato AAAA-MM-DD. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Responsáveis validados que fazem aniversário hoje (só o próprio responsável, nunca dependentes),
 * com a conta de login do responsável marcado no cadastro da unidade. Quem desligou o aviso fica de fora.
 */
export async function avisosDeAniversarioDaOrganizacao(pool: pg.Pool, organizacaoId: string, hoje: string): Promise<AvisoAniversario[]> {
  const ano = Number(hoje.slice(0, 4));
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT f.id AS item_id, f.dados->>'nome' AS nome, u.email AS email_responsavel
         FROM cadastro.morador_dados x
         JOIN cadastro.ficha_itens f ON f.organizacao_id = x.organizacao_id AND f.id = x.ficha_item_id
         JOIN LATERAL (
           SELECT us.email, us.avisos_aniversario FROM cadastro.vinculos v
             JOIN identidade.usuarios us ON us.id = v.usuario_id
            WHERE v.organizacao_id = f.organizacao_id AND v.unidade_id = f.unidade_id
              AND v.fim IS NULL AND v.responsavel
            LIMIT 1
         ) u ON true
        WHERE f.organizacao_id = $1
          AND f.estado = 'validado' AND f.encerrado_em IS NULL
          AND f.categoria = 'morador' AND f.dados->>'papel' = 'responsavel'
          AND to_char(x.data_nascimento, 'MM-DD') = to_char($2::date, 'MM-DD')
          AND u.avisos_aniversario
          AND NOT EXISTS (
            SELECT 1 FROM cadastro.aniversarios_avisados a
             WHERE a.organizacao_id = f.organizacao_id AND a.ficha_item_id = f.id AND a.ano = $3
          )`,
      [organizacaoId, hoje, ano],
    );
    return r.rows.map((x) => ({ organizacaoId, fichaItemId: x.item_id, ano, nome: x.nome ?? '', emailResponsavel: x.email_responsavel }));
  });
}

/** Envia os avisos do dia e marca cada um como enviado. Devolve os totais, sem dados pessoais. */
export async function enviarAvisosDeAniversario(pool: pg.Pool, hoje: string, enviar: EnviarEmail): Promise<{ enviados: number; falhas: number }> {
  const orgs = await pool.query("SELECT id FROM plataforma.organizacoes WHERE status = 'ativa'");
  let enviados = 0;
  let falhas = 0;
  for (const org of orgs.rows as { id: string }[]) {
    const avisos = await avisosDeAniversarioDaOrganizacao(pool, org.id, hoje);
    for (const a of avisos) {
      try {
        const primeiro = a.nome.split(' ')[0] || 'morador';
        await enviar({
          para: a.emailResponsavel,
          assunto: `Feliz aniversário, ${primeiro}!`,
          texto: `Olá! A Associação Golden Park Ecolazer Residence deseja um feliz aniversário para ${a.nome || 'o morador'}. Que o novo ano seja cheio de saúde e alegria.\n\nPara não receber mais estes avisos, desligue a opção em "Meu perfil" no portal.`,
        });
        await comOrganizacao(pool, a.organizacaoId, (c) =>
          c.query('INSERT INTO cadastro.aniversarios_avisados (organizacao_id, ficha_item_id, ano) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [a.organizacaoId, a.fichaItemId, a.ano]),
        );
        enviados++;
      } catch {
        falhas++;
      }
    }
  }
  return { enviados, falhas };
}
