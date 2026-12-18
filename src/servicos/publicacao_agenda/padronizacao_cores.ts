import type pg from 'pg';
import { comOrganizacao } from '../../nucleo/db';
import { exigir, type Contexto } from '../../autorizacao/permissoes';
import { registrar } from '../../auditoria/registro';
import type { EventoListado } from '../agenda_google';
import { emojiDoFoodTruck } from '../food_truck_emoji';
import { colorIdGoogle, coresDaOrganizacao, type TipoCor } from './cores';
import { comTentativas } from './correcao_cores';

/**
 * Padronização das cores de TODOS os eventos já existentes na Agenda Oficial (autorizada pela diretoria),
 * inclusive os lançados à mão. Muda só o colorId; nunca título, data, descrição ou participantes.
 * Classificação, em ordem:
 *  1. evento criado pelo portal (extendedProperties.origem = meunier) → tipo registrado no evento;
 *  2. título com o nome fantasia de um fornecedor do Food Truck → categoria cadastrada dele;
 *  2b. sem nome: telefone (WhatsApp) cadastrado do fornecedor no título ou na descrição → categoria dele
 *      (só quando o telefone aponta para um único fornecedor);
 *  3. emoji de comida no título → Food Truck (doce ou salgado pelo emoji; só 🚚 sem pista → mantém, pendente);
 *  3b. "restaurante" no título ou na descrição → Restaurante;
 *  4. demais eventos da Agenda Oficial → Associação.
 */
export type Fornecedor = { nome: string; categoria: 'salgado' | 'doce' | 'livre'; telefone?: string | null };

/** Telefone no formato nacional (DDD + número), sem o 55 do país. */
function nacional(digitos: string): string {
  return digitos.length >= 12 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
}

/** Mesmo telefone: igual, ou mesmo DDD e mesmos 8 últimos dígitos (com ou sem o 9 na frente). */
function mesmoTelefone(a: string, b: string): boolean {
  if (a === b) return true;
  return a.length >= 10 && b.length >= 10 && a.slice(0, 2) === b.slice(0, 2) && a.slice(-8) === b.slice(-8);
}

/** Telefones escritos no texto (aceita espaços, traços, pontos, parênteses e +55). */
export function telefonesNoTexto(texto: string): string[] {
  return (texto.match(/\+?\d[\d\s().-]{8,18}\d/g) ?? [])
    .map((t) => nacional(t.replace(/\D/g, '')))
    .filter((t) => t.length === 10 || t.length === 11);
}

/** Fornecedor cujo telefone cadastrado aparece no evento. Null se nenhum ou mais de um. */
export function fornecedorPeloTelefone(texto: string, fornecedores: Fornecedor[]): Fornecedor | null {
  const noEvento = telefonesNoTexto(texto);
  if (!noEvento.length) return null;
  const achados = fornecedores.filter((f) => {
    const tel = f.telefone ? nacional(f.telefone.replace(/\D/g, '')) : '';
    return tel.length >= 10 && noEvento.some((t) => mesmoTelefone(t, tel));
  });
  return achados.length === 1 ? achados[0] : null;
}
export type Proposta = EventoListado & { tipoCor: TipoCor; corNova: string | null; motivo: string; mudar: boolean; pendente?: boolean };

/** Emojis de comida usados nos títulos da agenda: doces e salgados. */
const EMOJIS_DOCE = ['🍧', '🍨', '🍦', '🍩', '🍰', '🧁', '🍫', '🍬', '🍭', '🥞', '🍪', '🍮', '🎂', '🥧', '🍓'];
const EMOJIS_SALGADO = ['🌭', '🍔', '🍕', '🥟', '🥖', '🌽', '🫓', '🍟', '🌮', '🍣', '🍝', '🍢', '🍜', '🥪', '🌯', '🥙', '🍖', '🍗', '🥩', '🍤', '🍱', '🍛', '🥗', '🧀', '🥓', '🍳', '🥐', '🫔', '🍲', '🍙', '🍘', '🥘', '🧆'];

/** Categoria pelo emoji de comida no título (ou pelas palavras, quando só há 🚚). Null quando não dá para saber. */
export function categoriaPeloTitulo(titulo: string): { foodTruck: boolean; categoria: 'salgado' | 'doce' | 'livre' | null } {
  // Hortifrutigranjeiros (ex.: "Cido verduras"): nem doce nem salgado → Livre. Confirmado pela diretoria.
  if (/hortifruti|hortifrutigranjeiro|verdura|legume|\bfrutas?\b|\bcido v/i.test(sem(titulo))) return { foodTruck: true, categoria: 'livre' };
  if (EMOJIS_DOCE.some((e) => titulo.includes(e))) return { foodTruck: true, categoria: 'doce' };
  if (EMOJIS_SALGADO.some((e) => titulo.includes(e))) return { foodTruck: true, categoria: 'salgado' };
  if (titulo.includes('🚚') || /food ?truck/i.test(titulo)) {
    const pelaPalavra = emojiDoFoodTruck(titulo, 'livre', '?');
    if (EMOJIS_DOCE.includes(pelaPalavra)) return { foodTruck: true, categoria: 'doce' };
    if (pelaPalavra !== '?') return { foodTruck: true, categoria: 'salgado' };
    return { foodTruck: true, categoria: null };
  }
  return { foodTruck: false, categoria: null };
}

const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function classificarEvento(e: EventoListado, fornecedores: Fornecedor[], cores: Record<TipoCor, string>): Proposta {
  let tipoCor: TipoCor;
  let motivo: string;
  const titulo = sem(e.titulo);
  const doFornecedor = fornecedores
    .filter((f) => f.nome.trim().length >= 3)
    .sort((a, b) => b.nome.length - a.nome.length)
    .find((f) => titulo.includes(sem(f.nome.trim())));
  const peloTelefone = doFornecedor ? null : fornecedorPeloTelefone(`${e.titulo}\n${e.descricao ?? ''}`, fornecedores);
  if (e.origem === 'meunier' && e.tipo === 'food_truck' && doFornecedor) {
    tipoCor = `food_truck_${doFornecedor.categoria}`; motivo = 'Criado pelo portal (Food Truck)';
  } else if (doFornecedor) {
    tipoCor = `food_truck_${doFornecedor.categoria}`; motivo = `Fornecedor do Food Truck: ${doFornecedor.nome}`;
  } else if (peloTelefone) {
    tipoCor = `food_truck_${peloTelefone.categoria}`; motivo = `Fornecedor do Food Truck pelo telefone: ${peloTelefone.nome}`;
  } else if (categoriaPeloTitulo(e.titulo).foodTruck) {
    const { categoria } = categoriaPeloTitulo(e.titulo);
    if (!categoria) {
      // Food Truck sem categoria identificável: não adivinha, fica como está para ajuste manual.
      return { ...e, tipoCor: 'food_truck_livre', corNova: e.colorId, motivo: 'Food Truck sem categoria identificável (manter)', mudar: false, pendente: true };
    }
    tipoCor = `food_truck_${categoria}`; motivo = `Food Truck (${categoria}, pelo título)`;
  } else if (/restaurante/.test(titulo) || /restaurante/.test(sem(e.descricao))) {
    tipoCor = 'restaurante'; motivo = 'Menciona o restaurante';
  } else {
    tipoCor = 'associacao'; motivo = 'Evento da Associação';
  }
  const corNova = colorIdGoogle(cores[tipoCor]);
  return { ...e, tipoCor, corNova, motivo, mudar: e.colorId !== corNova };
}

export async function dadosParaClassificar(pool: pg.Pool, ctx: Contexto): Promise<{ fornecedores: Fornecedor[]; cores: Record<TipoCor, string> }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    const f = await c.query('SELECT nome, tipo_comida, whatsapp FROM servicos.fichas_food_truck');
    return {
      fornecedores: f.rows.map((l) => ({ nome: l.nome as string, categoria: l.tipo_comida as Fornecedor['categoria'], telefone: l.whatsapp as string })),
      cores: await coresDaOrganizacao(c),
    };
  });
}

export type GoogleCor = {
  obter: (eventoId: string) => Promise<{ colorId: string | null } | null>;
  alterar: (eventoId: string, colorId: string | null) => Promise<void>;
};

/** Aplica as propostas que mudam a cor. Relê a cor antes (idempotente) e registra cada evento na auditoria. */
export async function aplicarPadronizacao(
  pool: pg.Pool, ctx: Contexto, calendarId: string, propostas: Proposta[], google: GoogleCor, lote: string,
): Promise<{ alterados: number; jaCorretos: number; falhas: number }> {
  await comOrganizacao(pool, ctx.organizacaoId, (c) => exigir(c, ctx, 'sistema.configurar'));
  const total = { alterados: 0, jaCorretos: 0, falhas: 0 };
  for (const p of propostas.filter((x) => x.mudar)) {
    let resultado: 'corrigido' | 'falha' | 'ja_correto' = 'falha';
    let anterior = p.colorId;
    try {
      const atual = await comTentativas(() => google.obter(p.id));
      if (!atual) { continue; }
      anterior = atual.colorId;
      if (atual.colorId === p.corNova) { resultado = 'ja_correto'; total.jaCorretos++; }
      else { await comTentativas(() => google.alterar(p.id, p.corNova)); resultado = 'corrigido'; total.alterados++; }
    } catch { total.falhas++; }
    if (resultado === 'ja_correto') continue;
    await comOrganizacao(pool, ctx.organizacaoId, (c) => registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'cor_evento_agenda_corrigida', alvoTipo: 'evento_agenda',
      dados: { lote, eventoId: p.id, calendarId, origem: p.tipoCor, titulo: p.titulo.slice(0, 120), anterior, nova: p.corNova, resultado },
    }));
  }
  return total;
}
