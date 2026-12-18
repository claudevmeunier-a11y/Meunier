import type { CategoriaFoodTruck } from '../food_truck';
import { emojiDoFoodTruck } from '../food_truck_emoji';
import { corFoodTruckDe, type TipoCor } from './cores';
import { MENSAGEM_WHATSAPP_PADRAO, linkInstagram, linkSeguro, linkWhatsapp, telefoneFormatado } from './links';
import type { Publicacao } from './tipos';

/**
 * Modelo de publicação do Food Truck na Agenda Oficial.
 * Usa só dados comerciais autorizados; nunca CPF, documentos, endereço residencial, faltas ou fila.
 * Campo opcional vazio: a linha (ou a seção inteira) é omitida.
 */
export type DadosPublicacaoFoodTruck = {
  data: string;
  nome: string;
  /** Categoria cadastrada do fornecedor (a vaga livre não muda a identidade gastronômica). */
  categoria: CategoriaFoodTruck;
  descricao: string;
  especialidade: string | null;
  cardapioUrl: string | null;
  whatsapp: string | null;
  whatsappDivulgacao: boolean;
  instagram: string | null;
  formasPagamento: string[];
  aceitaEncomendas: boolean | null;
  fazEntrega: boolean | null;
  observacaoComercial: string | null;
};

export type ContextoPublicacao = {
  horario: { inicio: string; fim: string };
  local: string | null;
  nomeInstitucional: string;
  urlPortal: string;
  /** Cores vigentes da Agenda Oficial (serviço único de cores). */
  cores: Record<TipoCor, string>;
};

export const ROTULO_CATEGORIA_PUBLICA: Record<CategoriaFoodTruck, string> = { salgado: 'Salgados', doce: 'Doces', livre: 'Diversos' };
export const ROTULO_PAGAMENTO: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito', credito: 'Cartão de crédito', vale_refeicao: 'Vale-refeição' };
const LIMITE_TITULO = 70;
/** O portal ainda não foi lançado oficialmente: não citá-lo nos eventos publicados até o anúncio. */
export const PORTAL_DIVULGADO = false;

const hora = (hhmm: string) => {
  const [h, m] = hhmm.split(':');
  return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

export function tituloFoodTruck(d: Pick<DadosPublicacaoFoodTruck, 'nome' | 'especialidade' | 'descricao' | 'categoria'>): string {
  const especialidade = d.especialidade?.trim() || null;
  // A especialidade tem prioridade; sem palavra conhecida nela, tenta o "o que vende"; por fim, 🚚.
  const pelaDescricao = emojiDoFoodTruck(d.descricao, d.categoria, '🚚');
  const emoji = especialidade ? emojiDoFoodTruck(especialidade, d.categoria, pelaDescricao) : pelaDescricao;
  const nome = d.nome.trim();
  let titulo = especialidade ? `${emoji} ${nome} | ${especialidade}` : `${emoji} ${nome}`;
  if (titulo.length > LIMITE_TITULO) titulo = `${titulo.slice(0, LIMITE_TITULO - 1).trimEnd()}…`;
  return titulo;
}


export function descricaoFoodTruck(d: DadosPublicacaoFoodTruck, ctx: ContextoPublicacao): string {
  const secoes: string[][] = [];
  secoes.push(['🍴 GASTRONOMIA NO GOLDEN PARK', 'Confira a programação gastronômica e aproveite com sua família!']);
  const conheca = ['🚚 CONHEÇA O FOOD TRUCK', `Nome fantasia: ${d.nome.trim()}`, `Categoria: ${ROTULO_CATEGORIA_PUBLICA[d.categoria]}`];
  if (d.especialidade?.trim()) conheca.push(`Especialidade: ${d.especialidade.trim()}`);
  if (d.descricao.trim()) conheca.push(`O que oferece: ${d.descricao.trim()}`);
  secoes.push(conheca);
  const cardapio = linkSeguro(d.cardapioUrl);
  if (cardapio) secoes.push(['📋 CARDÁPIO', cardapio]);
  const contato: string[] = [];
  if (d.whatsappDivulgacao && d.whatsapp) {
    const tel = telefoneFormatado(d.whatsapp);
    const link = linkWhatsapp(d.whatsapp, MENSAGEM_WHATSAPP_PADRAO);
    if (tel && link) contato.push(`WhatsApp: ${tel}`, `Fazer pedido: ${link}`);
  }
  const insta = linkInstagram(d.instagram);
  if (insta) contato.push(`Instagram: ${insta}`);
  if (contato.length) secoes.push(['📲 PEDIDOS E INFORMAÇÕES', ...contato]);
  const pagamentos = d.formasPagamento.map((f) => ROTULO_PAGAMENTO[f]).filter(Boolean);
  if (pagamentos.length) secoes.push(['💳 FORMAS DE PAGAMENTO', pagamentos.join(' · ')]);
  const facilidades: string[] = [];
  if (d.aceitaEncomendas !== null) facilidades.push(`Encomendas antecipadas: ${d.aceitaEncomendas ? 'Sim' : 'Não'}`);
  if (d.fazEntrega !== null) facilidades.push(`Entrega nas residências: ${d.fazEntrega ? 'Sim' : 'Não'}`);
  if (d.observacaoComercial?.trim()) facilidades.push(d.observacaoComercial.trim());
  if (facilidades.length) secoes.push(['🛍️ FACILIDADES', ...facilidades]);
  secoes.push(['🕒 HORÁRIO DE ATENDIMENTO', `${hora(ctx.horario.inicio)} às ${hora(ctx.horario.fim)}`]);
  if (PORTAL_DIVULGADO) {
    secoes.push([`🌳 ${ctx.nomeInstitucional.toUpperCase()}`, 'Confira a programação completa no Portal Golden Park.', ctx.urlPortal]);
    secoes.push(['Evento publicado automaticamente pelo Portal Golden Park.']);
  }
  return secoes.map((s) => s.join('\n')).join('\n\n');
}

export function publicacaoFoodTruck(d: DadosPublicacaoFoodTruck, ctx: ContextoPublicacao): Publicacao {
  return {
    titulo: tituloFoodTruck(d),
    descricao: descricaoFoodTruck(d, ctx),
    data: d.data,
    inicio: ctx.horario.inicio,
    fim: ctx.horario.fim,
    local: ctx.local,
    colorId: corFoodTruckDe(ctx.cores, d.categoria),
  };
}
