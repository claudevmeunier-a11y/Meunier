import { BLOCOS_CONTEUDO, type BlocoConteudo } from './servico';

export type Item = { titulo: string; texto: string };

/** Formato de cada bloco do CMS. Os campos são os que as páginas do site exibem. */
export type Blocos = {
  apresentacao: { texto: string };
  contato: { telefone: string; email: string; horario: string };
  endereco: { texto: string };
  estrutura: { itens: Item[] };
  servicos: { itens: Item[] };
  galeria: { itens: { imagemId: string; legenda: string }[] };
};

/** Lê "Título | Texto", uma linha por item. Linhas vazias são ignoradas. */
export function lerItens(texto: string): Item[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [titulo, ...resto] = l.split('|');
      return { titulo: titulo.trim(), texto: resto.join('|').trim() };
    })
    .filter((i) => i.titulo.length > 0);
}

export function itensParaTexto(itens: Item[]): string {
  return itens.map((i) => `${i.titulo} | ${i.texto}`).join('\n');
}

/** Monta os dados de um bloco a partir dos campos do formulário. */
export function dadosDoFormulario(chave: BlocoConteudo, campos: Record<string, string>): Record<string, unknown> {
  switch (chave) {
    case 'apresentacao':
    case 'endereco':
      return { texto: (campos.texto ?? '').trim() };
    case 'contato':
      return {
        telefone: (campos.telefone ?? '').trim(),
        email: (campos.email ?? '').trim(),
        horario: (campos.horario ?? '').trim(),
      };
    case 'estrutura':
    case 'servicos':
      return { itens: lerItens(campos.itens ?? '') };
    case 'galeria':
      return { itens: lerGaleria(campos.itens ?? '') };
  }
}

/** Galeria: uma imagem por linha, no formato "ID da imagem | legenda". */
export function lerGaleria(texto: string): { imagemId: string; legenda: string }[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [id, ...resto] = l.split('|');
      return { imagemId: id.trim(), legenda: resto.join('|').trim() };
    })
    .filter((i) => /^[0-9a-f-]{36}$/i.test(i.imagemId));
}

/**
 * Junta o conteúdo publicado com os valores padrão. Blocos ainda não publicados
 * ficam com o padrão. Campos ausentes no publicado também usam o padrão.
 */
export function mesclar(padrao: Blocos, publicado: Partial<Record<BlocoConteudo, Record<string, unknown>>>): Blocos {
  const resultado = { ...padrao } as Blocos;
  for (const chave of BLOCOS_CONTEUDO) {
    const dados = publicado[chave];
    if (dados) resultado[chave] = { ...padrao[chave], ...dados } as never;
  }
  return resultado;
}

/** Valores iniciais dos campos do formulário de um bloco (inverso de dadosDoFormulario). */
export function camposDoBloco(chave: BlocoConteudo, dados: Record<string, unknown> | null | undefined): Record<string, string> {
  const d = (dados ?? {}) as Record<string, any>;
  switch (chave) {
    case 'apresentacao':
    case 'endereco':
      return { texto: String(d.texto ?? '') };
    case 'contato':
      return { telefone: String(d.telefone ?? ''), email: String(d.email ?? ''), horario: String(d.horario ?? '') };
    case 'estrutura':
    case 'servicos':
      return { itens: itensParaTexto(Array.isArray(d.itens) ? d.itens : []) };
    case 'galeria':
      return {
        itens: (Array.isArray(d.itens) ? d.itens : []).map((i: any) => `${i.imagemId} | ${i.legenda ?? ''}`).join('\n'),
      };
  }
}
