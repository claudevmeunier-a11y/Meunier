import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';

/**
 * Avaliação do morador sobre a visita do Food Truck.
 *
 * A nota pertence à visita, não ao fornecedor: só avalia quem tinha a visita acontecendo no
 * condomínio naquela noite, e uma vez por visita. É o que impede a média de ser construída por
 * quem nunca comprou nada.
 *
 * Só visita que aconteceu entra. Visita cancelada ou com falta não tem o que avaliar, e deixar
 * avaliar uma falta transformaria a nota em punição por ausência, que já tem o seu próprio
 * mecanismo (bloqueio por faltas).
 */

export type Estrela = 'cheia' | 'meia' | 'vazia';

/**
 * As cinco estrelas de uma média, arredondada para a meia estrela mais próxima:
 * 4,5 vira quatro cheias e meia; 4,2 vira quatro cheias; 4,3 vira quatro cheias e meia.
 * Arredondar para meia, e não para inteiro, é o que faz a nota ao lado bater com o desenho.
 */
export function estrelas(media: number): Estrela[] {
  const meias = Math.round(Math.max(0, Math.min(5, media)) * 2);
  return Array.from({ length: 5 }, (_, i) => {
    const resta = meias - i * 2;
    return resta >= 2 ? 'cheia' : resta === 1 ? 'meia' : 'vazia';
  });
}

/** "4,5" — uma casa decimal, vírgula, como se escreve nota no Brasil. Sem avaliação, traço. */
export function notaEscrita(media: number | null): string {
  return media === null ? '—' : media.toFixed(1).replace('.', ',');
}

export type ResumoAvaliacoes = {
  media: number | null;
  total: number;
  /** Quantas notas de cada valor, de 1 a 5, para a tela mostrar a distribuição. */
  distribuicao: Record<1 | 2 | 3 | 4 | 5, number>;
};

export type ComentarioRecebido = {
  visitaId: string;
  data: string;
  autor: string;
  nota: number;
  comentario: string | null;
  criadoEm: string;
};

const VAZIO: ResumoAvaliacoes = { media: null, total: 0, distribuicao: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };

/**
 * Em produção as migrações são um passo manual, então o código pode chegar ao ar antes da tabela.
 * Nesse intervalo a tela mostra "nenhuma avaliação ainda" em vez de quebrar — que é a verdade,
 * já que ninguém avaliou nada. Só o erro de relação inexistente (42P01) é tratado assim; qualquer
 * outra falha continua subindo, para não esconder problema de verdade atrás de uma tela vazia.
 */
function tabelaAindaNaoExiste(erro: unknown): boolean {
  return typeof erro === 'object' && erro !== null && (erro as { code?: string }).code === '42P01';
}

/** Média e distribuição das notas de um fornecedor. Comentário oculto não tira a nota da média. */
export async function resumoDoFornecedor(pool: pg.Pool, ctx: Contexto, fornecedorId: string): Promise<ResumoAvaliacoes> {
  try {
    return await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT nota, count(*)::int AS quantas
         FROM servicos.avaliacoes_food_truck
        WHERE fornecedor_id = $1
        GROUP BY nota`,
      [fornecedorId],
    );
    if (r.rows.length === 0) return VAZIO;
    const distribuicao = { ...VAZIO.distribuicao };
    let soma = 0;
    let total = 0;
    for (const l of r.rows) {
      const nota = Number(l.nota) as 1 | 2 | 3 | 4 | 5;
      const quantas = Number(l.quantas);
      distribuicao[nota] = quantas;
      soma += nota * quantas;
      total += quantas;
    }
      return { media: soma / total, total, distribuicao };
    });
  } catch (erro) {
    if (tabelaAindaNaoExiste(erro)) return VAZIO;
    throw erro;
  }
}

/**
 * Comentários que o fornecedor recebeu, do mais recente para o mais antigo.
 * Comentário ocultado pela Administração não aparece; a avaliação sem texto também não entra,
 * porque não há o que ler.
 */
export async function comentariosDoFornecedor(
  pool: pg.Pool,
  ctx: Contexto,
  fornecedorId: string,
  limite = 50,
): Promise<ComentarioRecebido[]> {
  try {
    return await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT av.visita_id, to_char(a.data, 'YYYY-MM-DD') AS data, u.nome AS autor, av.nota, av.comentario,
              to_char(av.criado_em, 'YYYY-MM-DD') AS criado_em
         FROM servicos.avaliacoes_food_truck av
         JOIN servicos.agendamentos_food_truck a
           ON a.organizacao_id = av.organizacao_id AND a.id = av.visita_id
         JOIN identidade.usuarios u ON u.id = av.autor_id
        WHERE av.fornecedor_id = $1 AND av.oculto_em IS NULL AND av.comentario IS NOT NULL
        ORDER BY av.criado_em DESC
        LIMIT $2`,
      [fornecedorId, limite],
    );
    return r.rows.map((l) => ({
      visitaId: l.visita_id as string,
      data: l.data as string,
      autor: primeiroNome(l.autor as string),
      nota: Number(l.nota),
      comentario: l.comentario as string | null,
        criadoEm: l.criado_em as string,
      }));
    });
  } catch (erro) {
    if (tabelaAindaNaoExiste(erro)) return [];
    throw erro;
  }
}

/** Só o primeiro nome do morador: identifica sem expor o nome completo na tela do fornecedor. */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

export type VisitaAvaliavel = {
  id: string;
  data: string;
  nome: string;
  categoria: string;
  /** Nota que este morador já deu, ou null se ainda não avaliou. */
  minhaNota: number | null;
  meuComentario: string | null;
};

/**
 * Visitas que já aconteceram e que este morador pode avaliar, da mais recente para a mais antiga.
 * Traz junto a avaliação dele, quando existe, para a tela mostrar o que ele já respondeu.
 */
export async function visitasAvaliaveis(
  pool: pg.Pool,
  ctx: Contexto,
  hoje: string,
  limite = 20,
): Promise<VisitaAvaliavel[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.avaliar');
    const r = await c.query(
      `SELECT a.id, to_char(a.data, 'YYYY-MM-DD') AS data, a.nome, a.categoria, av.nota, av.comentario
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.avaliacoes_food_truck av
           ON av.organizacao_id = a.organizacao_id AND av.visita_id = a.id AND av.autor_id = $2
        WHERE a.estado = 'confirmada' AND a.data <= $1::date
        ORDER BY a.data DESC, a.nome
        LIMIT $3`,
      [hoje, ctx.usuarioId, limite],
    );
    return r.rows.map((l) => ({
      id: l.id as string,
      data: l.data as string,
      nome: l.nome as string,
      categoria: l.categoria as string,
      minhaNota: l.nota === null ? null : Number(l.nota),
      meuComentario: (l.comentario as string | null) ?? null,
    }));
  });
}

export class ErroAvaliacao extends Error {}

/**
 * Registra ou corrige a avaliação do morador sobre uma visita.
 * A visita precisa ter acontecido: a própria consulta recusa data futura, cancelamento e falta,
 * de modo que a regra não depende da tela ter escondido o botão.
 */
export async function avaliarVisita(
  pool: pg.Pool,
  ctx: Contexto,
  dados: { visitaId: string; nota: number; comentario?: string | null; hoje: string },
): Promise<void> {
  const nota = Math.trunc(dados.nota);
  if (!Number.isFinite(nota) || nota < 1 || nota > 5) throw new ErroAvaliacao('A nota vai de 1 a 5 estrelas.');
  const comentario = (dados.comentario ?? '').trim();
  if (comentario.length > 600) throw new ErroAvaliacao('O comentário passa de 600 caracteres.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.avaliar');
    const r = await c.query(
      `INSERT INTO servicos.avaliacoes_food_truck (organizacao_id, visita_id, autor_id, fornecedor_id, nota, comentario)
       SELECT a.organizacao_id, a.id, $2, a.agendado_por, $3, $4
         FROM servicos.agendamentos_food_truck a
        WHERE a.id = $1 AND a.estado = 'confirmada' AND a.data <= $5::date
       ON CONFLICT (organizacao_id, visita_id, autor_id)
       DO UPDATE SET nota = excluded.nota, comentario = excluded.comentario, criado_em = now(),
                     oculto_em = NULL, oculto_por = NULL`,
      [dados.visitaId, ctx.usuarioId, nota, comentario === '' ? null : comentario, dados.hoje],
    );
    if (r.rowCount === 0) throw new ErroAvaliacao('Esta visita não pode ser avaliada.');
  });
}

/** Moderação: esconde o texto de um comentário. A nota continua na média. Exige food_truck.gerenciar. */
export async function ocultarComentario(
  pool: pg.Pool,
  ctx: Contexto,
  chave: { visitaId: string; autorId: string },
): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    await c.query(
      `UPDATE servicos.avaliacoes_food_truck SET oculto_em = now(), oculto_por = $3
        WHERE visita_id = $1 AND autor_id = $2 AND oculto_em IS NULL`,
      [chave.visitaId, chave.autorId, ctx.usuarioId],
    );
  });
}

export type MediaDaCategoria = { media: number | null; total: number; fornecedores: number };

/**
 * Média das notas de todos os Food Trucks da mesma categoria, para o fornecedor ter com o que
 * comparar a nota dele. Um 4,2 sozinho não diz nada; ao lado de uma média 3,8 da categoria ele diz
 * que o fornecedor está acima, e ao lado de 4,7 diz o contrário.
 *
 * A média inclui o próprio fornecedor: é a média da categoria a que ele pertence, não a dos
 * concorrentes. Tirar ele mudaria o número conforme quem está olhando, e duas pessoas veriam
 * "médias da categoria" diferentes para a mesma categoria.
 */
export async function mediaDaCategoria(pool: pg.Pool, ctx: Contexto, categoria: string): Promise<MediaDaCategoria> {
  try {
    return await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
      const r = await c.query(
        `SELECT avg(av.nota)::float AS media, count(*)::int AS total, count(DISTINCT av.fornecedor_id)::int AS fornecedores
           FROM servicos.avaliacoes_food_truck av
           JOIN servicos.agendamentos_food_truck a
             ON a.organizacao_id = av.organizacao_id AND a.id = av.visita_id
          WHERE a.categoria = $1`,
        [categoria],
      );
      const l = r.rows[0];
      return { media: l.media === null ? null : Number(l.media), total: Number(l.total), fornecedores: Number(l.fornecedores) };
    });
  } catch (erro) {
    if (tabelaAindaNaoExiste(erro)) return { media: null, total: 0, fornecedores: 0 };
    throw erro;
  }
}
