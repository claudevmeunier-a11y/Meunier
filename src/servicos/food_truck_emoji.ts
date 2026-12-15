import { EMOJI_CATEGORIA, type CategoriaFoodTruck } from './food_truck';

/** Palavras do "O que vende" e o emoji correspondente. A primeira que aparecer vence. */
const PALAVRAS: Array<{ palavras: string[]; emoji: string }> = [
  { palavras: ['acai', 'sorvete', 'picole', 'paleta', 'gelado'], emoji: '🍧' },
  { palavras: ['hot dog', 'hotdog', 'cachorro quente'], emoji: '🌭' },
  { palavras: ['hamburguer', 'burger', 'lanche'], emoji: '🍔' },
  { palavras: ['pizza'], emoji: '🍕' },
  { palavras: ['pastel', 'esfirra', 'coxinha', 'kibe', 'empada', 'salgado'], emoji: '🥟' },
  { palavras: ['pao', 'paes'], emoji: '🥖' },
  { palavras: ['pamonha', 'milho', 'curau'], emoji: '🌽' },
  { palavras: ['sobremesa', 'torta', 'cheesecake'], emoji: '🍰' },
  { palavras: ['crepe', 'panqueca', 'waffle'], emoji: '🥞' },
  { palavras: ['tapioca'], emoji: '🫓' },
  { palavras: ['cafe', 'cafeteria'], emoji: '☕' },
  { palavras: ['batata', 'fritas'], emoji: '🍟' },
  { palavras: ['taco', 'mexicana', 'burrito', 'nachos'], emoji: '🌮' },
  { palavras: ['bolo', 'brigadeiro', 'doce', 'churros', 'donut', 'pudim'], emoji: '🍩' },
  { palavras: ['sushi', 'japones', 'japonesa'], emoji: '🍣' },
  { palavras: ['massa', 'macarrao', 'lasanha', 'espaguete'], emoji: '🍝' },
  { palavras: ['churrasco', 'espetinho', 'churrasquinho'], emoji: '🍢' },
];

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Escolhe o emoji pelo que a pessoa vende (mapeamento reutilizável). Sem palavra conhecida, usa o reserva (padrão: emoji da categoria). */
export function emojiDoFoodTruck(descricao: string, categoria: CategoriaFoodTruck, reserva?: string): string {
  const texto = ` ${semAcento(descricao).replace(/[^a-z0-9 ]+/g, ' ')} `;
  for (const grupo of PALAVRAS) {
    if (grupo.palavras.some((p) => texto.includes(` ${p} `) || texto.includes(` ${p}s `))) return grupo.emoji;
  }
  return reserva ?? EMOJI_CATEGORIA[categoria];
}
