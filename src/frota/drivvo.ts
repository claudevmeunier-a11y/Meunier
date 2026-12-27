import { ErroValidacao } from '../nucleo/erros';

export type TipoLancamento = 'abastecimento' | 'despesa' | 'servico' | 'receita' | 'leitura';
export type LancamentoImportado = {
  tipo: TipoLancamento; data: string; medicao: number; valor: number;
  parcelas: number; primeiraParcela: string | null; descricao: string;
};
export type ArquivoDrivvo = { nome: string; modelo: string; placa: string; lancamentos: LancamentoImportado[] };

const SECOES: Record<string, TipoLancamento> = {
  Refuelling: 'abastecimento', Expense: 'despesa', Service: 'servico', Income: 'receita', Revenue: 'receita', Readings: 'leitura',
};

function linhasCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((v) => v.trim()));
}

const numero = (v: string | undefined) => {
  const n = Number(v ?? '');
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const dia = (v: string | undefined) => /^\d{4}-\d{2}-\d{2}/.exec(v ?? '')?.[0] ?? null;

/** Lê o arquivo CSV exportado pelo Drivvo. Nomes de motoristas não são importados. */
export function lerDrivvo(texto: string): ArquivoDrivvo {
  let secao = '';
  let cabecalho: string[] | null = null;
  let veiculo: Record<string, string> | null = null;
  const lancamentos: LancamentoImportado[] = [];
  for (const linha of linhasCsv(texto.replace(/^\uFEFF/, ''))) {
    if (linha[0].startsWith('##')) { secao = linha[0].slice(2).trim(); cabecalho = null; continue; }
    if (!cabecalho) { cabecalho = linha.map((c) => c.trim()); continue; }
    // Há colunas repetidas (segundo e terceiro combustível): vale a primeira ocorrência.
    const d: Record<string, string> = {};
    cabecalho.forEach((c, i) => { if (!(c in d)) d[c] = linha[i] ?? ''; });
    if (secao === 'Vehicle') { veiculo = d; continue; }
    const tipo = SECOES[secao];
    const data = dia(d['Data']);
    if (!tipo || !data) continue;
    lancamentos.push({
      tipo, data,
      medicao: numero(d['Odômetro (km)']),
      valor: numero(d['Valor total']),
      parcelas: Math.min(120, Math.max(1, Math.trunc(numero(d['Parcelas'])) || 1)),
      primeiraParcela: dia(d['Primeira parcela']),
      descricao: (d['Tipo de serviço'] || d['Tipo de despesa'] || d['Combustível'] || d['Título'] || '').trim().slice(0, 200),
    });
  }
  const nome = veiculo?.['Nome']?.trim().slice(0, 80);
  if (!nome) throw new ErroValidacao('Arquivo não reconhecido: exporte o veículo em CSV pelo Drivvo.');
  return {
    nome,
    modelo: (veiculo?.['Modelo'] ?? '').trim().slice(0, 80),
    placa: (veiculo?.['Placa'] ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10),
    lancamentos,
  };
}
