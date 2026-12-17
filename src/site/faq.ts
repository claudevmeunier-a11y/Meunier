import type { ChaveIcone } from './areas';

/**
 * Perguntas frequentes do portal do morador. Só entram dúvidas que valem para qualquer morador:
 * casos pontuais, nomes e unidades ficam de fora.
 */
export type Pergunta = { id: string; pergunta: string; resposta: string[]; passos?: string[]; final?: string; /** Palavras que o morador costuma usar e não estão no texto. */ busca?: string; /** Aguarda revisão do jurídico: não aparece para o morador. */ pendente?: boolean };
export type GrupoFaq = { id: string; titulo: string; icone: ChaveIcone; perguntas: Pergunta[] };

const TODAS: readonly GrupoFaq[] = [
  {
    id: 'boleto', icone: 'moeda', titulo: 'Boleto da taxa associativa',
    perguntas: [
      {
        id: 'boleto-quando', busca: 'data chega receber mensalidade condomínio pagamento pagar', pergunta: 'Quando recebo o boleto?',
        resposta: ['O vencimento é todo dia 20. O boleto é enviado por e-mail, geralmente entre os dias 5 e 10.', 'Dica: coloque um lembrete no celular para o dia 10. Se o boleto ainda não chegou, há tempo de sobra para pedir.'],
      },
      {
        id: 'boleto-nao-chegou', busca: 'segunda via 2 via mensalidade condomínio código barras pagar recebi', pergunta: 'O boleto não chegou. O que faço?',
        resposta: ['Confira a caixa de spam. Se não encontrar, escolha um destes canais antes do dia 20:'],
        passos: ['Aplicativo Sentinel: copie a linha digitável e pague pelo seu banco.', 'WhatsApp da administração da associação.', 'WhatsApp da administradora.'],
        final: 'Mantenha seu e-mail e telefone atualizados no cadastro.',
      },
      {
        id: 'boleto-multa', pendente: true, busca: 'abono abonar atraso atrasado isenção mensalidade tirar cobrança', pergunta: 'Venceu e eu não recebi o boleto. Posso pedir a retirada da multa e dos juros?',
        resposta: [
          'Não, se o boleto não foi solicitado antes do vencimento. A data é a mesma todo mês, e há outros canais além do e-mail. Nesse caso, valem a multa e os juros previstos no Estatuto.',
          'Se você pediu o boleto antes do dia 20 e não foi atendido em nenhum dos canais, envie os comprovantes à administração para análise.',
        ],
      },
      {
        id: 'boleto-desconto', busca: 'mensalidade condomínio valor atraso', pergunta: 'Até quando vale o desconto por pontualidade?',
        resposta: ['O desconto vale para pagamentos feitos até o vencimento. Depois dessa data, ele não se aplica.'],
      },
      {
        id: 'boleto-verdadeiro', busca: 'golpe falso fraude', pergunta: 'Como saber se o boleto é verdadeiro?',
        resposta: ['Antes de pagar, confira se o beneficiário é a Associação Golden Park Residence. Se aparecer outro nome, não pague e fale com a administração.'],
      },
    ],
  },
  {
    id: 'portaria', icone: 'escudo', titulo: 'Portaria e acesso',
    perguntas: [
      {
        id: 'entrada-desconhecida', busca: 'notificação uber visitante erro porteiro saída carro estranho', pergunta: 'Recebi um aviso de entrada na minha unidade, mas não autorizei ninguém. O que faço?',
        resposta: [
          'Pergunte às pessoas da sua casa se alguém esperava visita, entrega, táxi ou prestador de serviço.',
          'Se ninguém reconhecer a entrada, avise a Portaria pelo interfone na hora e informe o horário que aparece no aviso. Pode ter sido um erro de digitação, como a troca da quadra ou do número, mas é importante que a equipe confira.',
          'Se a entrada já aconteceu há algumas horas, avise mesmo assim.',
        ],
      },
    ],
  },
  {
    id: 'energia', icone: 'predio', titulo: 'Luz e fios',
    perguntas: [
      {
        id: 'fio-caido', busca: 'cabo internet poste energia choque solto pendurado', pergunta: 'Vi um fio caído na rua. O que faço?',
        resposta: ['Trate todo fio caído como perigoso, mesmo que pareça ser só de internet.'],
        passos: ['Não toque, não puxe e não se aproxime.', 'Afaste crianças e animais.', 'Avise a Portaria na hora, pelo interfone.', 'Se houver faíscas, fogo ou alguém ferido, ligue antes para os Bombeiros (193). Não toque na vítima.'],
      },
      {
        id: 'luz-queimada', busca: 'lâmpada poste iluminação escuro apagada', pergunta: 'Há uma luz queimada. Quem devo avisar?',
        resposta: ['Dentro da sua casa, o conserto é feito por você, com um eletricista de sua confiança.', 'Em quadras, praças, ruas e outras áreas comuns, avise a associação pelo aplicativo Sentinel e informe o local exato.'],
      },
    ],
  },
  {
    id: 'convivencia', icone: 'pessoas', titulo: 'Convivência e áreas comuns',
    perguntas: [
      {
        id: 'danos', busca: 'vizinho estragou quebrou capa moto carro indenização', pergunta: 'Um bem meu foi danificado por outra pessoa, por exemplo, com fogos. A associação paga o prejuízo?',
        resposta: ['A responsabilidade é de quem causou o dano. Sem provas de quem foi, a associação não tem como responsabilizar alguém.', 'Guarde fotos, vídeos e o nome de testemunhas, com a data e o horário. Se souber quem foi, tente primeiro uma conversa.'],
      },
      {
        id: 'aves', busca: 'pássaro animal bicho ninho', pergunta: 'Um urubu ou outra ave entrou na minha casa. O que faço?',
        resposta: ['Não tente pegar nem afastar a ave e não mexa em ninhos. Chame a Portaria pelo interfone para receber apoio.'],
      },
      {
        id: 'quadras', busca: 'tênis areia beach futevôlei reserva horário esporte', pergunta: 'Quais são as regras de uso das quadras?',
        resposta: ['O uso das quadras segue o regulamento da associação. Consulte o documento antes de reservar ou jogar.'],
      },
    ],
  },
];

/** Só as perguntas liberadas para o morador. */
export const FAQ: readonly GrupoFaq[] = TODAS
  .map((g) => ({ ...g, perguntas: g.perguntas.filter((p) => !p.pendente) }))
  .filter((g) => g.perguntas.length > 0);

const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COMUNS = new Set('para por com sem que quem qual quais como quando onde uma uns umas dos das nos nas meu minha meus minhas seu sua voce tem ter esta isso este essa nao sim fazer faco devo posso pode foi ser sao mais muito aqui casa'.split(' '));
/** Radical simples: junta singular e plural e flexões próximas (queimada, queimou). */
const radical = (p: string) => (p.length > 5 ? p.slice(0, 5) : p.replace(/s$/, ''));
const palavras = (t: string) => normalizar(t).split(/[^a-z0-9]+/).filter((p) => p.length >= 3 && !COMUNS.has(p)).map(radical);

/** Perguntas que combinam com o texto digitado, da mais para a menos provável. Não usa serviço externo nem guarda a busca. */
export function buscarFaq(termo: string): Pergunta[] {
  const procuradas = [...new Set(palavras(termo))];
  if (procuradas.length === 0) return [];
  // "Não" sozinho não identifica o assunto, mas desempata ("não recebi" x "quando recebo").
  const negativa = /\bnao\b/.test(normalizar(termo));
  const notas = FAQ.flatMap((g) => g.perguntas.map((pergunta) => {
    const forte = new Set(palavras(`${pergunta.pergunta} ${pergunta.busca ?? ''} ${g.titulo}`));
    const fraco = new Set(palavras([...pergunta.resposta, ...(pergunta.passos ?? [])].join(' ')));
    const nota = procuradas.reduce((n, p) => n + (forte.has(p) ? 3 : fraco.has(p) ? 1 : 0), 0);
    return { pergunta, nota: nota > 0 && negativa && /\bnao\b/.test(normalizar(pergunta.pergunta)) ? nota + 0.5 : nota };
  }));
  const melhor = Math.max(...notas.map((n) => n.nota));
  return notas.filter((n) => n.nota > 0 && n.nota >= melhor / 2).sort((a, b) => b.nota - a.nota).slice(0, 5).map((n) => n.pergunta);
}
