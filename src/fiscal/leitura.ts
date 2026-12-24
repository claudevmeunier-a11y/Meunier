/**
 * Leitura dos documentos fiscais que chegam por e-mail.
 *
 * Os fornecedores da associação mandam nota, fatura e boleto em formatos muito
 * diferentes. Esta leitura tira do texto o que a tesouraria precisa conferir e
 * diz honestamente o que não conseguiu entender, em vez de chutar.
 */

/** CNPJ da própria associação: nos documentos recebidos ela é sempre a tomadora. */
export const CNPJ_ASSOCIACAO = '10864303000106';

export type TipoDocumento = 'nfe' | 'nfse' | 'fatura' | 'boleto' | 'recibo' | 'outro';

export type DocumentoLido = {
  tipo: TipoDocumento;
  emitenteNome: string;
  emitenteCnpj: string;
  numero: string;
  serie: string;
  chaveAcesso: string;
  emissao: string | null;
  vencimento: string | null;
  valor: number | null;
  /** O que a leitura não entendeu. Vazio quando veio tudo. */
  pendencia: string;
};

const digitos = (t: string) => t.replace(/\D+/g, '');

/** Converte 21/12/2026 ou 21-12-2026 em 2026-12-21. Devolve null se a data não existir. */
export function lerData(bruto: string): string | null {
  const m = bruto.match(/(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  if (!m) return null;
  const [, d, mes, ano] = m;
  const data = new Date(`${ano}-${mes}-${d}T00:00:00Z`);
  if (Number.isNaN(data.getTime())) return null;
  // 31/02 vira 03/03 no construtor: só aceita se voltar igual.
  if (data.getUTCDate() !== Number(d) || data.getUTCMonth() + 1 !== Number(mes)) return null;
  return `${ano}-${mes}-${d}`;
}

/** Converte 1.234,56 em 1234.56. Formato brasileiro: ponto agrupa, vírgula separa. */
export function lerValor(bruto: string): number | null {
  const m = bruto.match(/(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})\b/);
  if (!m) return null;
  const n = Number(`${m[1].replace(/\./g, '')}.${m[2]}`);
  return Number.isFinite(n) ? n : null;
}

/** A chave da NF-e tem 44 dígitos, às vezes impressa em grupos de quatro. */
export function lerChaveAcesso(texto: string): string {
  for (const m of texto.matchAll(/(?:\d[\s.]?){44,}/g)) {
    const so = digitos(m[0]);
    if (so.length === 44) return so;
  }
  return '';
}

/**
 * CNPJ do emitente: o primeiro do documento que não seja o da associação.
 * Emitente vem no cabeçalho; a associação aparece depois, como tomadora.
 */
export function lerCnpjEmitente(texto: string): string {
  // A chave da NF-e começa com UF, data e o CNPJ do emitente: sem tirá-la do
  // caminho, um pedaço dela passa por CNPJ. Só sai a sequência que tem
  // exatamente 44 dígitos — apagar "40 ou mais" levava junto o CNPJ seguinte,
  // quando os dois caem na mesma linha.
  const semChaves = texto.replace(/(?:\d[\s.]?){40,}/g, (trecho) => {
    const so = digitos(trecho);
    if (so.length < 44) return trecho;
    // A chave está aí dentro: tira os 44 dígitos e devolve o que sobrou.
    const inicio = trecho.search(/\d/);
    let vistos = 0;
    let fim = inicio;
    while (fim < trecho.length && vistos < 44) {
      if (/\d/.test(trecho[fim] as string)) vistos += 1;
      fim += 1;
    }
    return ` ${trecho.slice(fim)}`;
  });
  // O CNPJ pontuado é inequívoco e vale mesmo colado ao texto seguinte, o que
  // acontece quando o PDF não deixa espaço entre um campo e outro. Já os 14
  // dígitos crus só valem isolados, senão um pedaço de número maior passaria por CNPJ.
  const padrao = /(?<![\d/-])(?:(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})|(\d{14})(?![\d/-]))/g;
  for (const m of semChaves.matchAll(padrao)) {
    const so = digitos(m[1] ?? m[2] ?? '');
    if (so.length === 14 && so !== CNPJ_ASSOCIACAO) return so;
  }
  return '';
}

/** Tipo do documento, pelo que ele se chama. A ordem importa: do mais específico ao genérico. */
export function lerTipo(texto: string, nomeArquivo: string): TipoDocumento {
  const t = `${texto} ${nomeArquivo}`.toLowerCase();
  if (/nota fiscal de servi|nfs-?e|servi[çc]os eletr[oô]nica/.test(t)) return 'nfse';
  if (/danfe|nota fiscal eletr[oô]nica|nf-?e\b/.test(t)) return 'nfe';
  if (/\bfatura\b|locação de bens|nota de débito|\bnd-\d/i.test(t)) return 'fatura';
  if (/\bboleto\b|ficha de compensa|linha digit[áa]vel/.test(t)) return 'boleto';
  if (/\brecibo\b/.test(t)) return 'recibo';
  return 'outro';
}

/** Primeira linha não vazia com letras: nos documentos recebidos é a razão social. */
export function lerEmitenteNome(texto: string): string {
  // O canhoto do DANFE nomeia o emitente de forma explícita.
  const canhoto = texto.match(/RECEBEMOS\s+DE\s+(.+?)\s+OS\s+PRODUTOS/i);
  if (canhoto) return canhoto[1].trim().replace(/\s{2,}/g, ' ').slice(0, 120);
  for (const linha of texto.split('\n').slice(0, 12)) {
    const limpa = linha.trim().replace(/\s{2,}/g, ' ');
    if (limpa.length >= 6 && /[A-Za-zÀ-ÿ]{4}/.test(limpa) && !/^(danfe|documento|recibo)\b/i.test(limpa)) {
      return limpa.slice(0, 120);
    }
  }
  return '';
}

/** Número do documento, pelos rótulos que os emitentes usam. */
export function lerNumero(texto: string): string {
  const rotulos = [
    /\bn[ºo°]\.?\s*([A-Z]{0,3}-?\d{3,12})/i,
    /\bn[uú]mero\s*(?:do\s*documento)?\s*:?\s*([A-Z]{0,3}-?\d{3,12})/i,
    /\bnf\s*:?\s*(\d{3,12})/i,
    /\bnota\s*(?:fiscal)?\s*n[ºo°]?\.?\s*(\d{3,12})/i,
  ];
  for (const r of rotulos) {
    const m = texto.match(r);
    // "Nº 000" aparece em cabeçalho de formulário vazio: não é número de documento.
    if (m && /[1-9]/.test(m[1])) return m[1].toUpperCase();
  }
  return '';
}

/**
 * Nos PDFs dos fornecedores o rótulo fica numa linha e o dado na linha de baixo,
 * alinhado pela coluna. Procura primeiro na mesma linha; depois nas duas
 * seguintes, escolhendo o que estiver sob o rótulo.
 */
export type Alinhamento = 'esquerda' | 'direita' | 'ambos';

export function lerSobRotulo(
  texto: string,
  rotulo: RegExp,
  dado: RegExp,
  alinhamento: Alinhamento = 'ambos',
  aceitar: (achado: string) => boolean = () => true,
): string {
  const linhas = texto.split('\n');
  const alvo = new RegExp(rotulo.source, rotulo.flags.replace('g', ''));
  const busca = new RegExp(dado.source, dado.flags.includes('g') ? dado.flags : `${dado.flags}g`);
  for (let i = 0; i < linhas.length; i += 1) {
    const r = linhas[i].match(alvo);
    if (!r || r.index === undefined) continue;
    const depois = linhas[i].slice(r.index + r[0].length).match(busca)?.find(aceitar);
    if (depois) return depois;
    const coluna = r.index;
    let melhor = '';
    let distancia = Number.POSITIVE_INFINITY;
    // O DANFE deixa linhas em branco entre o rótulo e o número: elas não contam.
    const abaixo = linhas.slice(i + 1).filter((l) => l.trim() !== '').slice(0, 3);
    for (const linha of abaixo) {
      for (const m of linha.matchAll(busca)) {
        if (m.index === undefined || !aceitar(m[0])) continue;
        // Texto alinha pela esquerda; número, pela direita. Em coluna de valores,
        // medir pela esquerda faz um zero vizinho ganhar do total.
        const pelaEsquerda = Math.abs(m.index - coluna);
        const pelaDireita = Math.abs(m.index + m[0].length - (coluna + r[0].length));
        const d =
          alinhamento === 'direita'
            ? pelaDireita
            : alinhamento === 'esquerda'
              ? pelaEsquerda
              : Math.min(pelaEsquerda, pelaDireita);
        if (d < distancia && d <= Math.max(r[0].length, 12)) {
          melhor = m[0];
          distancia = d;
        }
      }
      if (melhor) break;
    }
    if (melhor) return melhor;
  }
  return '';
}

const DATA = /\d{2}[/.-]\d{2}[/.-]\d{4}/g;

/** Data de emissão: a que vier rotulada, na linha ou sob o rótulo. Sem rótulo, não inventa. */
export function lerEmissao(texto: string): string | null {
  const achado = lerSobRotulo(texto, /data\s*d[ae]\s*emiss[ãa]o|data\s*emiss[ãa]o|emiss[ãa]o\s*d[ao]\s*nfs-?e|emitid[ao]\s*em/i, DATA);
  return achado ? lerData(achado) : null;
}

/** Vencimento: o primeiro rotulado. Carnês trazem vários; o primeiro é o mais próximo. */
export function lerVencimento(texto: string): string | null {
  const m = texto.match(/(?:vencimento|vence\s*em|venc\.)\s*:?\s*([\d/.-]{8,10})/i);
  return m ? lerData(m[1]) : null;
}

/** Valor do documento: o rotulado como total. Sem rótulo de total, não adivinha. */
export function lerValorTotal(texto: string): number | null {
  const rotulos = [
    /valor\s*total\s*(?:da\s*nota|do\s*documento)?\s*:?\s*R?\$?\s*([\d.,]+)/i,
    /valor\s*(?:do\s*)?documento\s*:?\s*R?\$?\s*([\d.,]+)/i,
    /total\s*(?:geral|da\s*fatura|a\s*pagar)\s*:?\s*R?\$?\s*([\d.,]+)/i,
  ];
  for (const r of rotulos) {
    const m = texto.match(r);
    if (m) {
      const v = lerValor(m[1]);
      // Zero é campo em branco de formulário, não o total do documento.
      if (v !== null && v > 0) return v;
    }
  }
  // No DANFE o rótulo fica acima do número, na linha de totais, alinhado à direita.
  const sob = lerSobRotulo(
    texto,
    /valor\s*total\s*da\s*nota|valor\s*(?:do\s*)?documento|valor\s*l[ií]quido/i,
    /\d{1,3}(?:\.\d{3})*,\d{2}/g,
    'direita',
    (achado) => (lerValor(achado) ?? 0) > 0,
  );
  if (sob) {
    const v = lerValor(sob);
    if (v !== null && v > 0) return v;
  }
  return null;
}

/** Competência de um documento: o mês da emissão, que é quando o fato ocorreu. */
export function competenciaDe(emissao: string | null): string | null {
  return emissao ? `${emissao.slice(0, 7)}-01` : null;
}

/** A NFS-e declara a competência do serviço; quando declara, ela vale mais que a emissão. */
export function lerCompetenciaDeclarada(texto: string): string | null {
  const m = texto.match(/compet[êe]ncia\s*:?\s*(\d{2})\/(\d{4})/i);
  if (!m) return null;
  const mes = Number(m[1]);
  if (mes < 1 || mes > 12) return null;
  return `${m[2]}-${m[1]}-01`;
}

/** Lê um documento inteiro e aponta o que ficou faltando. */
export function lerDocumento(texto: string, nomeArquivo: string): DocumentoLido {
  const emissao = lerEmissao(texto);
  const valor = lerValorTotal(texto);
  const emitenteCnpj = lerCnpjEmitente(texto);
  const faltando: string[] = [];
  if (!emissao) faltando.push('emissão');
  if (valor === null) faltando.push('valor');
  if (!emitenteCnpj) faltando.push('CNPJ do emitente');
  return {
    tipo: lerTipo(texto, nomeArquivo),
    emitenteNome: lerEmitenteNome(texto),
    emitenteCnpj,
    numero: lerNumero(texto),
    serie: '',
    chaveAcesso: lerChaveAcesso(texto),
    emissao,
    vencimento: lerVencimento(texto),
    valor,
    pendencia: faltando.length ? `conferir: ${faltando.join(', ')}` : '',
  };
}
