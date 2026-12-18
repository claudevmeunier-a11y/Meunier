import type pg from 'pg';
import { comOrganizacao } from '../../nucleo/db';
import { ErroValidacao } from '../../nucleo/erros';
import { exigir, type Contexto } from '../../autorizacao/permissoes';
import { registrar } from '../../auditoria/registro';

/**
 * Identidade visual dos eventos da Agenda Oficial (serviço único de cores).
 * colorId da paleta padrão de eventos do Google Calendar (GET /colors, campo "event").
 */
export const PALETA_GOOGLE: Record<string, { nome: string; hex: string }> = Object.freeze({
  '1': { nome: 'Lavanda', hex: '#7986cb' },
  '2': { nome: 'Sálvia', hex: '#33b679' },
  '3': { nome: 'Uva', hex: '#8e24aa' },
  '4': { nome: 'Flamingo', hex: '#e67c73' },
  '5': { nome: 'Banana', hex: '#f6bf26' },
  '6': { nome: 'Tangerina', hex: '#f4511e' },
  '7': { nome: 'Pavão', hex: '#039be5' },
  '8': { nome: 'Grafite', hex: '#616161' },
  '9': { nome: 'Mirtilo', hex: '#3f51b5' },
  '10': { nome: 'Manjericão', hex: '#0b8043' },
  '11': { nome: 'Tomate', hex: '#d50000' },
});

/** Código interno de "Cor padrão da agenda": o evento vai ao Google sem colorId. */
export const COR_PADRAO_AGENDA = '0';

/** Opções do seletor: a cor padrão da agenda e as 11 cores de evento do Google. */
export const OPCOES_COR_AGENDA: Record<string, { nome: string; hex: string }> = Object.freeze({
  [COR_PADRAO_AGENDA]: { nome: 'Cor padrão da agenda', hex: '#ffffff' },
  ...PALETA_GOOGLE,
});

/** colorId a enviar ao Google (null = cor da agenda). */
export function colorIdGoogle(cor: string): string | null {
  return cor === COR_PADRAO_AGENDA ? null : cor;
}

export const TIPOS_COR = ['food_truck_salgado', 'food_truck_doce', 'food_truck_livre', 'restaurante', 'associacao'] as const;
export type TipoCor = (typeof TIPOS_COR)[number];

/** Padrão aprovado pela diretoria. */
export const CORES_PADRAO: Readonly<Record<TipoCor, string>> = Object.freeze({
  food_truck_salgado: '6',
  food_truck_doce: '4',
  food_truck_livre: '10',
  restaurante: '5',
  associacao: '9',
});

export const DESCRICAO_TIPO_COR: Record<TipoCor, { modulo: string; categoria: string; exemplo: string; publica: boolean }> = {
  food_truck_salgado: { modulo: 'Food Truck', categoria: 'Salgado', exemplo: '🍔 Sabor na Rua | Hambúrguer artesanal', publica: true },
  food_truck_doce: { modulo: 'Food Truck', categoria: 'Doce', exemplo: '🍰 Doce Encanto | Sobremesas', publica: true },
  food_truck_livre: { modulo: 'Food Truck', categoria: 'Livre', exemplo: '🌽 Milho da Roça | Pamonha e curau', publica: true },
  restaurante: { modulo: 'Restaurante', categoria: 'Eventos do restaurante', exemplo: '🎶 Noite de música ao vivo', publica: false },
  associacao: { modulo: 'Associação', categoria: 'Eventos institucionais', exemplo: '🎉 Festa Junina', publica: false },
};

/** Cores vigentes da organização (padrão quando não configurada). Leitura liberada a quem publica. */
export async function coresDaOrganizacao(c: pg.PoolClient): Promise<Record<TipoCor, string>> {
  const r = await c.query('SELECT chave, color_id FROM servicos.cores_agenda');
  const cores = { ...CORES_PADRAO };
  for (const l of r.rows) if ((TIPOS_COR as readonly string[]).includes(l.chave)) cores[l.chave as TipoCor] = l.color_id as string;
  return cores;
}

export async function lerCoresAgenda(pool: pg.Pool, organizacaoId: string): Promise<Record<TipoCor, string>> {
  return comOrganizacao(pool, organizacaoId, (c) => coresDaOrganizacao(c));
}

/** Altera as cores. Só o Gestor do Sistema (sistema.configurar). Cada mudança fica na auditoria. */
export async function definirCoresAgenda(pool: pg.Pool, ctx: Contexto, novas: Partial<Record<string, string>>): Promise<number> {
  for (const [k, v] of Object.entries(novas)) {
    if (!(TIPOS_COR as readonly string[]).includes(k)) throw new ErroValidacao('Tipo de evento inválido.');
    if (!v || !(v in OPCOES_COR_AGENDA)) throw new ErroValidacao('Cor inválida.');
  }
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    const atuais = await coresDaOrganizacao(c);
    const mudancas: Record<string, { anterior: string; nova: string }> = {};
    for (const [k, v] of Object.entries(novas) as [TipoCor, string][]) {
      if (atuais[k] === v) continue;
      await c.query(
        `INSERT INTO servicos.cores_agenda (organizacao_id, chave, color_id, atualizado_por) VALUES ($1, $2, $3, $4)
         ON CONFLICT (organizacao_id, chave) DO UPDATE SET color_id = EXCLUDED.color_id, atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
        [ctx.organizacaoId, k, v, ctx.usuarioId],
      );
      mudancas[k] = { anterior: atuais[k], nova: v };
    }
    if (Object.keys(mudancas).length) {
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'cores_agenda_definidas', alvoTipo: 'agenda_oficial', dados: mudancas });
    }
    return Object.keys(mudancas).length;
  });
}

/** Cor do Food Truck pela categoria cadastrada (não pela vaga ocupada). */
export function corFoodTruckDe(cores: Record<TipoCor, string>, categoria: 'salgado' | 'doce' | 'livre'): string | null {
  return colorIdGoogle(cores[`food_truck_${categoria}` as TipoCor]);
}

/** Confere na API (colors.get) se os colorId configurados existem na paleta de eventos da conta. */
export async function validarCoresNaApi(cores: Record<TipoCor, string>, obterPaleta: () => Promise<Record<string, unknown>>): Promise<TipoCor[]> {
  const paleta = await obterPaleta();
  return TIPOS_COR.filter((t) => cores[t] !== COR_PADRAO_AGENDA && !(cores[t] in paleta));
}
