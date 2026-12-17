import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { idadeEm } from './ficha';

export const FAIXAS_ETARIAS = [
  { chave: 'criancas', rotulo: 'Crianças (0 a 11 anos)', ate: 11 },
  { chave: 'adolescentes', rotulo: 'Adolescentes (12 a 17 anos)', ate: 17 },
  { chave: 'adultos', rotulo: 'Adultos (18 a 59 anos)', ate: 59 },
  { chave: 'idosos', rotulo: 'Idosos (60 anos ou mais)', ate: Infinity },
] as const;

/** Abaixo disto, a quadra mostra só "menos de 5": totais muito pequenos identificariam a família. */
export const MINIMO_POR_QUADRA = 5;
export const SEM_QUADRA = 'Quadra não informada';

export type TotaisPerfil = { total: number; homens: number; mulheres: number; naoInformado: number };
export type PerfilMoradores = {
  geral: TotaisPerfil;
  idadeMedia: number | null;
  faixas: (TotaisPerfil & { rotulo: string })[];
  /** totais = null quando há menos de MINIMO_POR_QUADRA cadastros. */
  quadras: { quadra: string; totais: (TotaisPerfil & { criancas: number }) | null }[];
  /** Moradores e dependentes validados sem data de nascimento válida (ausente ou futura), por unidade. Não entram nos totais. */
  incompletos: { unidadeId: string; identificador: string; quantidade: number }[];
  /** Unidades ativas sem nenhum morador validado. */
  semMorador: { unidadeId: string; identificador: string }[];
};

type Pessoa = { idade: number; sexo: string; quadra: string };

function somar(pessoas: Pessoa[]): TotaisPerfil {
  const homens = pessoas.filter((p) => p.sexo === 'masculino').length;
  const mulheres = pessoas.filter((p) => p.sexo === 'feminino').length;
  return { total: pessoas.length, homens, mulheres, naoInformado: pessoas.length - homens - mulheres };
}

/** Percentual com uma casa decimal; 0 quando não há total. */
export const percentual = (valor: number, total: number) => (total === 0 ? 0 : Math.round((valor / total) * 1000) / 10);

const ordenar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });

/** Perfil dos moradores validados em ocupação aberta, só em totais (sem nomes nem CPF). Exige cadastro.gerenciar. */
export async function perfilMoradores(pool: pg.Pool, ctx: Contexto, hoje = new Date()): Promise<PerfilMoradores> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT un.id, un.identificador, NULLIF(trim(un.agrupamento), '') AS quadra, f.id AS item,
              to_char(COALESCE(m.data_nascimento, d.data_nascimento), 'YYYY-MM-DD') AS nascimento, COALESCE(m.sexo, d.sexo) AS sexo
         FROM cadastro.unidades un
         LEFT JOIN cadastro.ficha_itens f ON f.organizacao_id = un.organizacao_id AND f.unidade_id = un.id
              AND f.categoria IN ('morador', 'conjuge', 'dependente') AND f.estado = 'validado' AND f.encerrado_em IS NULL
         LEFT JOIN cadastro.morador_dados m ON m.organizacao_id = f.organizacao_id AND m.ficha_item_id = f.id
         LEFT JOIN cadastro.dependente_dados d ON d.organizacao_id = f.organizacao_id AND d.ficha_item_id = f.id
        WHERE un.organizacao_id = $1 AND (un.desativada_em IS NULL OR f.id IS NOT NULL)`,
      [ctx.organizacaoId],
    );
    const pessoas: Pessoa[] = [];
    const incompletos = new Map<string, PerfilMoradores['incompletos'][number]>();
    const semMorador: PerfilMoradores['semMorador'] = [];
    for (const x of r.rows) {
      const unidade = { unidadeId: x.id as string, identificador: x.identificador as string };
      if (!x.item) semMorador.push(unidade);
      else if (!x.nascimento || idadeEm(x.nascimento, hoje) < 0) {
        const atual = incompletos.get(unidade.unidadeId) ?? { ...unidade, quantidade: 0 };
        atual.quantidade++;
        incompletos.set(unidade.unidadeId, atual);
      } else pessoas.push({ idade: idadeEm(x.nascimento, hoje), sexo: x.sexo, quadra: x.quadra ?? SEM_QUADRA });
    }
    let desde = 0;
    const faixas = FAIXAS_ETARIAS.map((f) => {
      const grupo = pessoas.filter((p) => p.idade >= desde && p.idade <= f.ate);
      desde = f.ate + 1;
      return { rotulo: f.rotulo, ...somar(grupo) };
    });
    const quadras = [...new Set(pessoas.map((p) => p.quadra))].sort(ordenar).map((quadra) => {
      const grupo = pessoas.filter((p) => p.quadra === quadra);
      return { quadra, totais: grupo.length < MINIMO_POR_QUADRA ? null : { ...somar(grupo), criancas: grupo.filter((p) => p.idade <= FAIXAS_ETARIAS[0].ate).length } };
    });
    const soma = pessoas.reduce((t, p) => t + p.idade, 0);
    return {
      geral: somar(pessoas),
      idadeMedia: pessoas.length ? Math.round((soma / pessoas.length) * 10) / 10 : null,
      faixas,
      quadras,
      incompletos: [...incompletos.values()].sort((a, b) => ordenar(a.identificador, b.identificador)),
      semMorador: semMorador.sort((a, b) => ordenar(a.identificador, b.identificador)),
    };
  });
}
