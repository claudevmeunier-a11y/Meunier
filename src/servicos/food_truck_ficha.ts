import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import type { CategoriaFoodTruck } from './food_truck';

export type FichaFoodTruck = {
  nome: string;
  tipoComida: CategoriaFoodTruck;
  descricao: string;
  whatsapp: string;
  cardapioUrl: string | null;
};

const TIPOS: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];

/** Valida e normaliza os dados da ficha. Lança ErroValidacao com a mensagem para a pessoa. */
export function validarFicha(d: {
  nome: string;
  tipoComida: string;
  descricao: string;
  whatsapp: string;
  cardapioUrl?: string;
}): FichaFoodTruck {
  const nome = d.nome.trim();
  const descricao = d.descricao.trim();
  const whatsapp = d.whatsapp.replace(/\D/g, '');
  const cardapio = (d.cardapioUrl ?? '').trim();
  if (nome.length < 1 || nome.length > 200) throw new ErroValidacao('Informe o nome do Food Truck');
  if (!TIPOS.includes(d.tipoComida as CategoriaFoodTruck)) throw new ErroValidacao('Escolha o tipo de comida');
  if (descricao.length < 1 || descricao.length > 500) throw new ErroValidacao('Descreva o que vende (até 500 caracteres)');
  if (!/^[0-9]{10,15}$/.test(whatsapp)) throw new ErroValidacao('Informe o WhatsApp com DDD, só números (ex.: 19999990000)');
  if (cardapio && (!cardapio.startsWith('https://') || cardapio.length > 500)) {
    throw new ErroValidacao('O link do cardápio deve começar com https:// (até 500 caracteres)');
  }
  return { nome, tipoComida: d.tipoComida as CategoriaFoodTruck, descricao, whatsapp, cardapioUrl: cardapio || null };
}

export async function lerFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<FichaFoodTruck | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query('SELECT nome, tipo_comida, descricao, whatsapp, cardapio_url FROM servicos.fichas_food_truck WHERE usuario_id = $1', [usuarioId]),
  );
  const l = r.rows[0];
  return l ? { nome: l.nome, tipoComida: l.tipo_comida, descricao: l.descricao, whatsapp: l.whatsapp, cardapioUrl: l.cardapio_url } : null;
}

export async function salvarFicha(
  pool: pg.Pool,
  organizacaoId: string,
  usuarioId: string,
  dados: { nome: string; tipoComida: string; descricao: string; whatsapp: string; cardapioUrl?: string },
): Promise<FichaFoodTruck> {
  const f = validarFicha(dados);
  await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, cardapio_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (organizacao_id, usuario_id)
       DO UPDATE SET nome = EXCLUDED.nome, tipo_comida = EXCLUDED.tipo_comida, descricao = EXCLUDED.descricao,
                     whatsapp = EXCLUDED.whatsapp, cardapio_url = EXCLUDED.cardapio_url, atualizado_em = now()`,
      [organizacaoId, usuarioId, f.nome, f.tipoComida, f.descricao, f.whatsapp, f.cardapioUrl],
    ),
  );
  return f;
}

/** Texto da descrição do evento, montado a partir da ficha. */
export function descricaoEvento(f: FichaFoodTruck): string {
  const linhas = [
    `Tipo: ${f.tipoComida}`,
    `O que vende: ${f.descricao}`,
    `WhatsApp: https://wa.me/55${f.whatsapp}`,
  ];
  if (f.cardapioUrl) linhas.push(`Cardápio: ${f.cardapioUrl}`);
  linhas.push('Horário: 18h às 22h');
  return linhas.join('\n');
}
