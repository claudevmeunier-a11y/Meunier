import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { cifrar, decifrar } from '../seguranca/cripto';

export const LIMITE_LINHAS_PROPRIETARIOS = 5000;
export const LIMITE_BYTES_PROPRIETARIOS = 2_000_000;

export type LinhaProprietario = {
  linha: number;
  nome: string;
  cpfMascarado: string;
  unidades: string[];
  email: string;
  telefone: string;
  erros: string[];
  avisos: string[];
  situacao: 'ok' | 'erro';
};

type LinhaInterna = LinhaProprietario & { cpf: string };

/** Separa uma linha CSV respeitando aspas ("a;b" fica numa célula só). */
function celulasCsv(linha: string, separador: string): string[] {
  const saida: string[] = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (aspas) {
      if (ch === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (ch === '"') aspas = false;
      else atual += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === separador) { saida.push(atual); atual = ''; }
    else atual += ch;
  }
  saida.push(atual);
  return saida.map((c) => c.trim());
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** "A 01" → "A-1"; "A1 02" → "A1-2"; "A-1" fica igual. */
export function normalizarUnidade(texto: string): string {
  const t = texto.trim().toUpperCase().replace(/\s+/g, ' ');
  const m = t.match(/^([A-Z]+\d?)[\s-]+0*(\d+)$/);
  return m ? `${m[1]}-${m[2]}` : t;
}

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

/**
 * Lê a lista de membros (CSV com ; ou ,). Colunas usadas: Nome, CPF, Unidade(s); opcionais: E-mail, Telefone.
 * Uma pessoa pode ter várias unidades na mesma célula, separadas por vírgula.
 */
function analisarInterno(texto: string): { linhas: LinhaInterna[]; erroGeral?: string } {
  if (Buffer.byteLength(texto, 'utf8') > LIMITE_BYTES_PROPRIETARIOS) return { linhas: [], erroGeral: 'Arquivo acima de 2 MB' };
  const brutas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (brutas.length < 2) return { linhas: [], erroGeral: 'O arquivo precisa de cabeçalho e pelo menos uma linha' };
  if (brutas.length - 1 > LIMITE_LINHAS_PROPRIETARIOS) return { linhas: [], erroGeral: `Máximo de ${LIMITE_LINHAS_PROPRIETARIOS} linhas por arquivo` };

  const separador = brutas[0].includes(';') ? ';' : ',';
  const cabecalho = celulasCsv(brutas[0], separador).map(semAcento);
  const col = (...nomes: string[]) => cabecalho.findIndex((c) => nomes.includes(c));
  const iNome = col('nome');
  const iCpf = col('cpf');
  const iUnid = col('unidade(s)', 'unidades', 'unidade');
  const iEmail = col('e-mail', 'email');
  const iTel = col('telefone', 'whatsapp');
  const faltando = [iNome < 0 && 'Nome', iCpf < 0 && 'CPF', iUnid < 0 && 'Unidade(s)'].filter(Boolean);
  if (faltando.length) return { linhas: [], erroGeral: `Colunas obrigatórias ausentes: ${faltando.join(', ')}` };

  const linhas = brutas.slice(1).map((bruta, i): LinhaInterna => {
    const c = celulasCsv(bruta, separador);
    const nome = (c[iNome] ?? '').replace(/\s+/g, ' ').trim();
    const cpf = (c[iCpf] ?? '').replace(/\D/g, '');
    const unidades = [...new Set((c[iUnid] ?? '').split(',').map(normalizarUnidade).filter(Boolean))];
    const email = iEmail >= 0 ? (c[iEmail] ?? '').trim().toLowerCase() : '';
    const telefone = iTel >= 0 ? (c[iTel] ?? '').trim() : '';
    const erros: string[] = [];
    if (!nome) erros.push('nome vazio');
    if (nome.length > 200) erros.push('nome com mais de 200 caracteres');
    if (!cpfValido(cpf)) erros.push('CPF inválido');
    if (unidades.length === 0) erros.push('unidade vazia');
    if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) erros.push('e-mail inválido');
    if (telefone.length > 30) erros.push('telefone com mais de 30 caracteres');
    return {
      linha: i + 2, nome, cpf, cpfMascarado: cpf.length === 11 ? `***.***.***-${cpf.slice(-2)}` : '', unidades, email, telefone,
      erros, avisos: [], situacao: erros.length ? 'erro' : 'ok',
    };
  });
  return { linhas };
}

/** Versão pública (sem o CPF em claro) da análise só do arquivo. */
export function analisarCsvProprietarios(texto: string): { linhas: LinhaProprietario[]; erroGeral?: string } {
  const r = analisarInterno(texto);
  return { erroGeral: r.erroGeral, linhas: r.linhas.map(({ cpf: _cpf, ...l }) => l) };
}

type Planejamento = {
  linhas: LinhaInterna[];
  inserir: { unidadeId: string; linha: LinhaInterna }[];
  erroGeral?: string;
};

/** Confere com as unidades e os proprietários já gravados: unidade inexistente, CPF repetido na unidade. */
async function planejar(c: pg.PoolClient, ctx: Contexto, texto: string): Promise<Planejamento> {
  const analise = analisarInterno(texto);
  if (analise.erroGeral) return { linhas: [], inserir: [], erroGeral: analise.erroGeral };
  const unidades = new Map<string, string>(
    (await c.query('SELECT id, upper(identificador) AS ident FROM cadastro.unidades WHERE organizacao_id = $1 AND desativada_em IS NULL', [ctx.organizacaoId]))
      .rows.map((r) => [r.ident as string, r.id as string]),
  );
  const jaGravados = new Set<string>();
  for (const r of (await c.query('SELECT unidade_id, cpf_cifrado FROM cadastro.proprietarios_unidade WHERE organizacao_id = $1', [ctx.organizacaoId])).rows) {
    jaGravados.add(`${r.unidade_id}|${decifrar(r.cpf_cifrado)}`);
  }
  const inserir: Planejamento['inserir'] = [];
  for (const l of analise.linhas) {
    if (l.situacao !== 'ok') continue;
    const encontradas: string[] = [];
    for (const u of l.unidades) {
      const id = unidades.get(u);
      if (!id) { l.avisos.push(`unidade ${u} não existe no sistema`); continue; }
      const chave = `${id}|${l.cpf}`;
      if (jaGravados.has(chave)) { l.avisos.push(`já cadastrado na ${u}`); continue; }
      jaGravados.add(chave);
      encontradas.push(u);
      inserir.push({ unidadeId: id, linha: l });
    }
    if (encontradas.length === 0) {
      l.situacao = 'erro';
      l.erros.push('nenhuma unidade para lançar');
    }
  }
  return { linhas: analise.linhas, inserir };
}

const publico = (linhas: LinhaInterna[]): LinhaProprietario[] => linhas.map(({ cpf: _cpf, ...l }) => l);

/** Prévia: nada é gravado. Exige unidades.dados. */
export async function previaProprietarios(pool: pg.Pool, ctx: Contexto, texto: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'unidades.dados');
    const p = await planejar(c, ctx, texto);
    return { erroGeral: p.erroGeral, linhas: publico(p.linhas), lancamentos: p.inserir.length };
  });
}

/** Grava os proprietários válidos em uma única transação (ou tudo, ou nada). */
export async function confirmarProprietarios(pool: pg.Pool, ctx: Contexto, texto: string): Promise<{ lancados: number; pessoas: number; ignoradas: number }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'unidades.dados');
    const p = await planejar(c, ctx, texto);
    if (p.erroGeral) throw new ErroValidacao(p.erroGeral);
    for (const { unidadeId, linha } of p.inserir) {
      await c.query(
        `INSERT INTO cadastro.proprietarios_unidade (organizacao_id, unidade_id, nome, cpf_cifrado, cpf_final, email, telefone, criado_por)
         VALUES ($1, $2, $3, $4, $5, NULLIF($6,''), NULLIF($7,''), $8)`,
        [ctx.organizacaoId, unidadeId, linha.nome, cifrar(linha.cpf), linha.cpf.slice(-2), linha.email, linha.telefone, ctx.usuarioId],
      );
    }
    const pessoas = new Set(p.inserir.map((x) => x.linha.linha)).size;
    const resultado = { lancados: p.inserir.length, pessoas, ignoradas: p.linhas.length - pessoas };
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'proprietarios_importados', alvoTipo: 'unidade', dados: resultado });
    return resultado;
  });
}

export type Proprietario = { id: string; nome: string; cpfMascarado: string; email: string | null; telefone: string | null; criadoEm: Date };

/** Proprietários de uma unidade, com CPF mascarado. Exige cadastro.gerenciar. */
export async function proprietariosDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<Proprietario[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT id, nome, cpf_final, email, telefone, criado_em FROM cadastro.proprietarios_unidade
        WHERE organizacao_id = $1 AND unidade_id = $2 ORDER BY nome`,
      [ctx.organizacaoId, unidadeId],
    );
    return r.rows.map((x) => ({ id: x.id, nome: x.nome, cpfMascarado: `***.***.***-${x.cpf_final}`, email: x.email, telefone: x.telefone, criadoEm: x.criado_em }));
  });
}
