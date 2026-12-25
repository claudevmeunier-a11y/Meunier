/**
 * Texto das Regras de uso do Food Truck (puro, sem banco).
 *
 * Os números saem da Parametrização da organização, e não de valores escritos à mão: se a
 * Administração mudar as vagas, o horário ou a escada de bloqueios, a tela de regras muda junto.
 * Regra escrita que diverge do sistema é pior do que regra nenhuma — o fornecedor segue a tela,
 * leva uma falta e tem razão na reclamação.
 */
import { DIAS_ANTECEDENCIA } from './food_truck_janela';
import { capacidadeDiaria, textoHorario, textoRegraFaltas, type ParametrosFoodTruck } from './food_truck_parametros';
import { MINUTOS_PRAZO_CONVOCACAO, HORA_LEMBRETE } from './food_truck_automacao';

export { DIAS_ANTECEDENCIA };

export type Pergunta = { pergunta: string; resposta: string[] };

const hora = (h: number) => `${h}h`;

/** Números que aparecem no texto das regras, já formatados. */
export function numerosDasRegras(p: ParametrosFoodTruck) {
  return {
    antecedencia: DIAS_ANTECEDENCIA,
    horario: textoHorario(p),
    horaLimite: hora(p.horaLimite),
    horaLembrete: hora(HORA_LEMBRETE),
    minutosFila: MINUTOS_PRAZO_CONVOCACAO,
    vagas: p.vagas,
    capacidade: capacidadeDiaria(p),
    faltas: textoRegraFaltas(p),
  };
}

/**
 * Perguntas que a Administração mais recebe na implantação. A resposta vem em parágrafos
 * para a tela não virar um bloco único de texto.
 */
export function perguntasFrequentes(p: ParametrosFoodTruck): Pergunta[] {
  const n = numerosDasRegras(p);
  return [
    {
      pergunta: 'Marquei a visita. Preciso fazer mais alguma coisa antes do dia?',
      resposta: [
        `Sim, e esta é a pergunta mais importante da página. Marcar não basta: você precisa confirmar a presença. A confirmação abre na véspera e vai até as ${n.horaLimite} do dia da visita.`,
        `Na manhã do dia da visita, às ${n.horaLembrete}, você recebe um e-mail de lembrete com os botões de confirmar e de cancelar. A confirmação também fica no portal, na tela de Agendamento.`,
      ],
    },
    {
      pergunta: `E se eu não confirmar até as ${n.horaLimite}?`,
      resposta: [
        'A visita vira falta automática, mesmo que você fosse comparecer. Para o sistema, quem não confirma e não cancela simplesmente não deu notícia.',
        'A falta gera bloqueio de novos agendamentos. Não existe falta "sem querer": se você esqueceu de confirmar, a falta é registrada igual.',
      ],
    },
    {
      pergunta: 'Qual a diferença entre cancelar e simplesmente não confirmar?',
      resposta: [
        'É a diferença entre uma anotação e uma punição. Cancelar não gera falta, não conta no seu limite da semana e ainda libera a vaga: o sistema chama na hora quem está na fila de espera daquele dia.',
        'Não confirmar gera falta, gera bloqueio e não chama ninguém da fila. A vaga fica vazia para os moradores e o prejuízo é de todos.',
        'Se não vai dar para ir, cancele. Cancelar cedo não tem punição nenhuma.',
      ],
    },
    {
      pergunta: 'Quantas visitas posso marcar por semana?',
      resposta: [
        'Uma. A semana vai de domingo a sábado.',
        'Se você cancelar essa visita, ela deixa de contar e você pode marcar outra na mesma semana. Faltas, não: elas continuam ocupando a sua semana.',
      ],
    },
    {
      pergunta: 'Com quanta antecedência posso marcar?',
      resposta: [
        `Até ${n.antecedencia} dias à frente, contando de hoje. Datas passadas não abrem.`,
        'Quem tem agenda fixa semanal ou quinzenal não marca pelo portal: essas datas são lançadas pela Administração.',
      ],
    },
    {
      pergunta: 'O dia tem vaga livre, mas o sistema não deixa eu marcar. Por quê?',
      resposta: [
        'Provavelmente já existe um Food Truck do mesmo tipo principal que o seu naquele dia. A regra olha o dia inteiro, não a vaga: dois churros na mesma noite seriam dois churros, mesmo em vagas de categorias diferentes.',
        'A mensagem na tela sempre diz o motivo exato. Vale conferir também se você já tem visita naquela semana.',
      ],
    },
    {
      pergunta: 'Posso ficar na fila de espera de um dia que já tem um Food Truck igual ao meu?',
      resposta: [
        'Pode. Entrar na fila não é bloqueado por esse motivo, porque o outro Food Truck pode cancelar e aí a vaga é sua.',
        'O que o sistema não faz é convocar você enquanto o conflito existir. Se a vaga abrir e ainda houver um do seu tipo no dia, ela passa para o próximo da fila.',
      ],
    },
    {
      pergunta: 'Fui convocado da fila. Quanto tempo tenho para aceitar?',
      resposta: [
        `${n.minutosFila} minutos. Passou o prazo, a convocação expira e o sistema chama o próximo da fila.`,
        'Por isso vale manter o e-mail do cadastro atualizado e acessível no celular.',
      ],
    },
    {
      pergunta: 'Por que só algumas vagas por dia?',
      resposta: [
        `Hoje são ${n.capacidade} por dia: ${n.vagas.salgado} de salgado, ${n.vagas.doce} de doce e ${n.vagas.livre} livre.`,
        'O condomínio é residencial, não é praça de alimentação. A quantidade é limitada para não virar evento todo dia, e as categorias existem para o morador encontrar opções diferentes na mesma noite, em vez de três salgados iguais.',
      ],
    },
    {
      pergunta: 'Confirmei a presença, mas não consegui ir. O que acontece?',
      resposta: [
        'A Administração registra a falta manualmente, e ela segue a mesma escada de bloqueios.',
        `Se ainda der tempo, cancele: até as ${n.horaLimite} do dia da visita o cancelamento está aberto e não gera falta.`,
      ],
    },
    {
      pergunta: 'Quanto tempo fico bloqueado depois de uma falta?',
      resposta: [n.faltas, 'O bloqueio impede marcar datas novas. Enquanto ele durar, o calendário aparece fechado para você.'],
    },
    {
      pergunta: 'Meu cadastro está em análise. Por que não consigo marcar?',
      resposta: [
        'Agendar exige cadastro aprovado. Enquanto a Administração não aprova, o calendário fica bloqueado.',
        'Quem entra no condomínio precisa estar identificado antes, com documentos e veículo conferidos. Se a Administração pedir correção, a tela de Meu perfil mostra o que falta.',
      ],
    },
    {
      pergunta: 'Posso trocar a data de uma visita já marcada?',
      resposta: [
        'Não existe botão de trocar. Cancele a visita e marque a nova data.',
        'Como o cancelamento não conta no limite da semana, essa troca funciona mesmo dentro da mesma semana.',
      ],
    },
    {
      pergunta: 'Qual é o horário da visita?',
      resposta: [
        `${n.horario}. É o horário em que os moradores procuram o Food Truck.`,
        'Chegar antes para montar e sair depois de desmontar é normal; o que vale para o sistema é o período de atendimento.',
      ],
    },
    {
      pergunta: 'Onde vejo o que já aconteceu com as minhas visitas?',
      resposta: [
        'Na tela de Histórico de visitas, com a situação de cada uma: confirmada, cancelada ou falta.',
        'É a mesma informação que a Administração vê. Se algo estiver diferente do que você lembra, procure a Administração com a data em mãos.',
      ],
    },
    {
      pergunta: 'Não recebi o e-mail de lembrete. A falta vale assim mesmo?',
      resposta: [
        'Vale, porque a confirmação não depende do e-mail: ela está sempre disponível no portal, na tela de Agendamento.',
        'O e-mail é um lembrete a mais, não o único caminho. Se ele não chegou, confira a caixa de spam e o endereço cadastrado em Meu perfil.',
      ],
    },
  ];
}
