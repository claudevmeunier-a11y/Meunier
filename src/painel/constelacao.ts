import { estruturaDoMapa, type EstadoModulo } from './mapa_gestao';

/**
 * Constelação dos setores: o Golden Park no centro e os setores em volta, ligados pelo que
 * realmente conversa entre si hoje.
 *
 * O estado e o endereço de cada setor vêm de `estruturaDoMapa`, a mesma fonte do painel. Aqui não
 * se decide o que está em operação: se decidisse, as duas telas poderiam discordar.
 *
 * As posições são fixas e escolhidas à mão, não calculadas: um arranjo automático muda a cada
 * mudança de dados, e quem usa a tela todo dia precisa reencontrar cada setor no mesmo lugar.
 */

export const CENTRO = { x: 620, y: 355 };
export const QUADRO = { largura: 1240, altura: 720 };

/** Ângulo em graus e distância do centro, por setor. */
const LUGARES: Record<string, { angulo: number; raio: number }> = {
  food_truck: { angulo: 180, raio: 200 },
  administrativo: { angulo: -115, raio: 185 },
  agenda: { angulo: -38, raio: 190 },
  patrimonio: { angulo: -170, raio: 265 },
  obras: { angulo: -82, raio: 295 },
  restaurante: { angulo: -10, raio: 300 },
  juridico: { angulo: 26, raio: 230 },
  morador: { angulo: 62, raio: 290 },
  financeiro: { angulo: 99, raio: 235 },
  seguranca: { angulo: 122, raio: 285 },
  manutencao: { angulo: 166, raio: 300 },
};

export type NoDaConstelacao = {
  id: string;
  nome: string;
  estado: EstadoModulo;
  href: string | null;
  x: number;
  y: number;
};

export type Ligacao = { de: string; para: string; viva: boolean; porque: string };

/**
 * As ligações que existem hoje no sistema, cada uma com o motivo. Só entram aqui as que dá para
 * apontar no código: inventar uma conversa que não acontece seria dizer que um módulo opera
 * quando não opera (regra 11).
 */
export const LIGACOES_VIVAS: Ligacao[] = [
  { de: 'food_truck', para: 'administrativo', viva: true, porque: 'A administração aprova a ficha e trata a falta.' },
  { de: 'food_truck', para: 'agenda', viva: true, porque: 'A visita marcada entra na Agenda Oficial.' },
  { de: 'administrativo', para: 'agenda', viva: true, porque: 'A administração publica os eventos da associação.' },
];

/** Ligações que passarão a existir quando o setor entrar em operação. Vão apagadas na tela. */
export const LIGACOES_PREVISTAS: Ligacao[] = [
  { de: 'food_truck', para: 'morador', viva: false, porque: 'O morador verá a programação dos food trucks.' },
  { de: 'administrativo', para: 'morador', viva: false, porque: 'Solicitações e comunicados do morador.' },
  { de: 'administrativo', para: 'financeiro', viva: false, porque: 'Cobrança e prestação de contas.' },
  { de: 'administrativo', para: 'seguranca', viva: false, porque: 'Ocorrências e controle de acesso.' },
  { de: 'administrativo', para: 'manutencao', viva: false, porque: 'Chamados das áreas comuns.' },
  { de: 'administrativo', para: 'obras', viva: false, porque: 'Projetos e obras nas casas.' },
  { de: 'administrativo', para: 'juridico', viva: false, porque: 'Documentos e processos das unidades.' },
  { de: 'administrativo', para: 'patrimonio', viva: false, porque: 'Acervo de documentos da associação.' },
  { de: 'agenda', para: 'restaurante', viva: false, porque: 'Os eventos do restaurante entram na agenda.' },
  { de: 'agenda', para: 'morador', viva: false, porque: 'O morador acompanha a agenda da associação.' },
];

/**
 * Arranjo para telas estreitas. No celular o desenho inteiro encolhe, e onze nomes em volta de um
 * círculo ficam ilegíveis por menor que seja a fonte. Então o telefone tem o seu próprio arranjo:
 * o centro em cima e os setores descendo em duas colunas, com o nome embaixo de cada ponto.
 */
export const CENTRO_ESTREITO = { x: 350, y: 140 };
export const QUADRO_ESTREITO = { largura: 700, altura: 1180 };

const ORDEM_ESTREITA = [
  'administrativo', 'agenda', 'food_truck', 'morador', 'financeiro',
  'seguranca', 'manutencao', 'obras', 'juridico', 'patrimonio', 'restaurante',
];

export function nosEstreitos(): NoDaConstelacao[] {
  const porId = Object.fromEntries(nosDaConstelacao().map((n) => [n.id, n]));
  return ORDEM_ESTREITA.filter((id) => porId[id]).map((id, i) => ({
    ...porId[id]!,
    x: i % 2 === 0 ? 170 : 530,
    y: 330 + Math.floor(i / 2) * 150,
  }));
}

export function nosDaConstelacao(): NoDaConstelacao[] {
  return estruturaDoMapa()
    .filter((m) => LUGARES[m.id])
    .map((m) => {
      const { angulo, raio } = LUGARES[m.id]!;
      const a = (angulo * Math.PI) / 180;
      return {
        id: m.id,
        nome: m.nome,
        estado: m.estado,
        href: m.href,
        // O achatamento (1.25 na horizontal, 0.9 na vertical) acompanha o quadro, que é mais
        // largo do que alto: num círculo perfeito sobraria vazio dos lados.
        x: CENTRO.x + raio * Math.cos(a) * 1.25,
        y: CENTRO.y + raio * Math.sin(a) * 0.9,
      };
    });
}

export function ligacoesDaConstelacao(): Ligacao[] {
  return [...LIGACOES_PREVISTAS, ...LIGACOES_VIVAS];
}

/** Curva suave entre dois pontos. Linha reta deixaria o desenho duro e cruzamentos ilegíveis. */
export function curva(x1: number, y1: number, x2: number, y2: number, k = 0.13): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${(mx - dy * k).toFixed(1)},${(my + dx * k).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

/** Onde o rótulo fica, para não cair em cima do ponto nem sair do quadro. */
export function ancora(x: number): 'start' | 'middle' | 'end' {
  if (x > CENTRO.x + 25) return 'start';
  if (x < CENTRO.x - 25) return 'end';
  return 'middle';
}
