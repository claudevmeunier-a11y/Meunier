import type { ReactNode } from 'react';
import type { Pergunta, numerosDasRegras } from '@/src/servicos/food_truck_regras';

/**
 * Texto e desenhos das Regras de uso. Separado da página para poder ser renderizado e conferido
 * sem sessão nem banco: é tela de leitura longa, e o que quebra nela é layout, não dado.
 */
const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

/** Caixa de explicação: o motivo da regra, separado da regra em si. */
function PorQue({ children }: { children: React.ReactNode }) {
  return (
    <p className="regras-porque">
      <strong>Por que é assim:</strong> {children}
    </p>
  );
}

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function ConteudoRegras({ n, faq }: { n: ReturnType<typeof numerosDasRegras>; faq: Pergunta[] }) {
  const vagas = [
    { rotulo: 'Salgado', qtd: n.vagas.salgado, classe: 'regras-vaga-salgado' },
    { rotulo: 'Doce', qtd: n.vagas.doce, classe: 'regras-vaga-doce' },
    { rotulo: 'Livre', qtd: n.vagas.livre, classe: 'regras-vaga-livre' },
  ];
  return (
    <div className="perfis-tela portal-tela regras-tela">
      <div className="perfis-titulo">
        <svg {...ICONE} width={26} height={26}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
        <h1>Regras de uso</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg><span>Comece por aqui</span></summary>
        <div className="perfis-corpo">
          <p>Esta página explica como funciona o agendamento do Food Truck no Golden Park: o que o sistema faz, o que ele espera de você e por que cada regra existe. Leia uma vez com calma. Depois disso, quase toda dúvida do dia a dia se resolve aqui.</p>
          <p className="regras-destaque">Se você só puder guardar uma frase, guarde esta: <strong>marcar a visita não garante a visita. É preciso confirmar a presença até as {n.horaLimite} do dia.</strong> Quem não confirma e não cancela leva falta.</p>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M3 3v18h18" /><path d="M7 14l3-3 3 3 5-6" /></svg><span>1. Do cadastro à visita</span></summary>
        <div className="perfis-corpo">
          <p>São seis etapas. As três primeiras acontecem uma vez só; as três últimas se repetem a cada visita.</p>
          <ol className="regras-fluxo">
            <li><span className="regras-fluxo-num">1</span><div><strong>Cadastro</strong><p>Você preenche a sua ficha em Meu perfil: dados, documentos, veículo e tipos de comida.</p></div></li>
            <li><span className="regras-fluxo-num">2</span><div><strong>Aprovação</strong><p>A Administração confere e aprova. Antes disso o calendário fica fechado.</p></div></li>
            <li><span className="regras-fluxo-num">3</span><div><strong>Primeiro acesso liberado</strong><p>Com o cadastro aprovado, a tela de Agendamento abre para você.</p></div></li>
            <li><span className="regras-fluxo-num">4</span><div><strong>Agendamento</strong><p>Você escolhe uma data com vaga, dentro de {n.antecedencia} dias.</p></div></li>
            <li><span className="regras-fluxo-num">5</span><div><strong>Confirmação</strong><p>Da véspera até as {n.horaLimite} do dia, você confirma que vem — ou cancela.</p></div></li>
            <li><span className="regras-fluxo-num">6</span><div><strong>Visita e histórico</strong><p>Você atende das {n.horario} e a visita fica registrada no seu histórico.</p></div></li>
          </ol>
          <PorQue>cada etapa existe para resolver um problema real. Sem cadastro aprovado, a portaria não sabe quem está entrando. Sem agendamento, chegariam cinco Food Trucks numa noite e nenhum na outra. Sem confirmação, ninguém saberia quem realmente vem, e a vaga de quem desistiu ficaria vazia.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg><span>2. Cadastro aprovado</span></summary>
        <div className="perfis-corpo">
          <p>Enquanto a Administração não aprova a sua ficha, você entra no portal, vê as telas, mas não consegue marcar. A tela de Agendamento avisa em qual situação você está:</p>
          <ul className="regras-lista">
            <li><strong>Em análise:</strong> a ficha foi enviada e está na fila da Administração. Não há nada a fazer além de aguardar.</li>
            <li><strong>Correção solicitada:</strong> falta ou está errado algum dado. A mensagem diz o quê. Corrija em Meu perfil e o cadastro volta para análise.</li>
            <li><strong>Aprovado:</strong> o calendário abre.</li>
          </ul>
          <p>Dentro da ficha você declara de <strong>um a dois tipos principais</strong> — o que o seu Food Truck é, não tudo o que ele vende. Um truck de churros que também vende refrigerante é um truck de churros.</p>
          <PorQue>o condomínio é residencial e responde por quem entra. Documento, veículo e responsável conferidos antes evitam problema na portaria no dia da visita. E o tipo principal é o que permite a regra de variedade do item 4 funcionar: sem ele, o sistema não teria como saber que dois trucks diferentes vendem a mesma coisa.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 10h18M8 2v4M16 2v4" /></svg><span>3. As vagas do dia</span></summary>
        <div className="perfis-corpo">
          <p>Cada dia tem um número fixo de vagas, divididas por categoria. Hoje são <strong>{n.capacidade} vagas por dia</strong>:</p>
          <ul className="regras-vagas">
            {vagas.map((v) => (
              <li key={v.rotulo} className={v.classe}>
                <span className="regras-vaga-qtd">{v.qtd}</span>
                <span className="regras-vaga-rotulo">{v.qtd === 1 ? 'vaga' : 'vagas'} de {v.rotulo.toLowerCase()}</span>
              </li>
            ))}
          </ul>
          <p>No calendário, cada dia mostra quantas vagas de cada categoria ainda estão abertas. Dia sem vaga nenhuma aparece fechado, mas ainda aceita entrada na fila de espera.</p>
          <PorQue>o Golden Park é um condomínio residencial, não uma praça de alimentação. O limite por dia evita que a área comum vire evento todas as noites. E a divisão em categorias é o que garante ao morador encontrar opções diferentes na mesma noite, em vez de três salgados concorrendo entre si — o que também seria ruim para vocês.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" /></svg><span>4. Um de cada tipo por dia</span></summary>
        <div className="perfis-corpo">
          <p>Além das vagas, existe uma segunda trava: <strong>no mesmo dia não entram dois Food Trucks do mesmo tipo principal</strong>. A regra olha o dia inteiro, não a vaga.</p>
          <p>Na prática: se já existe um truck de churros marcado para sexta, outro truck de churros não entra nessa sexta — nem mesmo numa vaga de categoria diferente. A tela avisa com o motivo, e não só com um "indisponível".</p>
          <PorQue>sem essa trava, uma noite poderia ter churros na vaga de doce e churros-e-pastéis na vaga de salgado. Para o morador que saiu de casa, são dois churros. A variedade é o que traz o morador até a praça; se ele encontra sempre a mesma coisa, deixa de vir, e aí todo mundo vende menos.</PorQue>
          <p className="regras-nota">Fornecedores especiais, que atendem em outro horário e em outro ponto, ficam fora dessa conta.</p>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg><span>5. Uma visita por semana</span></summary>
        <div className="perfis-corpo">
          <p>Cada Food Truck pode ter <strong>uma visita por semana</strong>. A semana do sistema vai de <strong>domingo a sábado</strong> — não são sete dias contados a partir da sua última visita.</p>
          <ul className="regras-semana" aria-label="Semana de domingo a sábado, com uma visita marcada na quarta-feira">
            {DIAS_SEMANA.map((d, i) => (
              <li key={d} className={i === 3 ? 'regras-semana-marcado' : undefined}>
                <span className="regras-semana-dia">{d}</span>
                <span className="regras-semana-marca">{i === 3 ? 'visita' : ''}</span>
              </li>
            ))}
          </ul>
          <p>Marcou na quarta? A semana inteira, de domingo a sábado, já está usada. A próxima abre no domingo seguinte.</p>
          <ul className="regras-lista">
            <li><strong>Cancelou:</strong> a visita deixa de contar e você pode marcar outra data na mesma semana.</li>
            <li><strong>Faltou:</strong> continua contando. A semana foi usada.</li>
          </ul>
          <PorQue>são mais de cem Food Trucks cadastrados para poucas vagas por dia. Sem o rodízio, os cinco mais rápidos no calendário ocupariam o mês inteiro e os outros nunca entrariam. O limite semanal é o que mantém a fila andando para todo mundo.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 10h18M8 2v4M16 2v4" /><path d="M9 16l2 2 4-4" /></svg><span>6. Janela de {n.antecedencia} dias</span></summary>
        <div className="perfis-corpo">
          <p>Você marca de hoje até <strong>{n.antecedencia} dias à frente</strong>. Datas passadas não abrem, e datas além desse prazo também não.</p>
          <p>Se o seu Food Truck tem <strong>agenda fixa</strong> (semanal ou quinzenal), as datas são lançadas pela Administração e não pelo portal. Para mudar alguma coisa, fale com a Administração.</p>
          <PorQue>{n.antecedencia} dias é tempo suficiente para você se organizar e curto o bastante para a agenda não ficar travada com meses de antecedência. Se o prazo fosse longo, quem marcasse em janeiro ocuparia o ano todo, e quem se cadastrasse depois não acharia uma data livre.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco regras-bloco-chave">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></svg><span>7. Confirmação de presença</span></summary>
        <div className="perfis-corpo">
          <p>Marcar a visita é só a primeira metade. A segunda é confirmar que você vem.</p>
          <ol className="regras-tempo">
            <li><span className="regras-tempo-hora">Véspera</span><p>A confirmação abre no portal, na tela de Agendamento.</p></li>
            <li><span className="regras-tempo-hora">{n.horaLembrete}</span><p>No dia da visita, você recebe um e-mail de lembrete com os botões de confirmar e de cancelar.</p></li>
            <li><span className="regras-tempo-hora">{n.horaLimite}</span><p className="regras-tempo-limite">Prazo final. Depois desta hora não dá mais para confirmar nem cancelar.</p></li>
            <li><span className="regras-tempo-hora">{n.horario}</span><p>Horário de atendimento aos moradores.</p></li>
          </ol>
          <p>A confirmação está sempre no portal. O e-mail é um lembrete a mais, não o único caminho — se ele não chegar, a sua obrigação de confirmar continua a mesma.</p>
          <PorQue>a Administração precisa saber na tarde do dia quem realmente vem, para avisar a portaria e os moradores. Sem confirmação, a única forma de descobrir seria esperar a noite chegar e ver quem apareceu.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg><span>8. Cancelar ou não confirmar</span></summary>
        <div className="perfis-corpo">
          <p>Esta é a distinção mais importante do sistema, e a que mais gera reclamação de quem não leu as regras.</p>
          <div className="regras-contraste">
            <div className="regras-contraste-bom">
              <h3>Você cancela até as {n.horaLimite}</h3>
              <ul>
                <li>Não gera falta</li>
                <li>Não conta no seu limite da semana</li>
                <li>Libera a vaga na hora</li>
                <li>O sistema chama quem está na fila de espera</li>
              </ul>
            </div>
            <div className="regras-contraste-ruim">
              <h3>Você não confirma nem cancela</h3>
              <ul>
                <li>Vira falta automática</li>
                <li>Conta no seu limite da semana</li>
                <li>Gera bloqueio de novos agendamentos</li>
                <li>A fila de espera não é chamada: a vaga fica vazia</li>
              </ul>
            </div>
          </div>
          <p className="regras-destaque">Não vai dar para ir? <strong>Cancele.</strong> Cancelar cedo não tem punição nenhuma. O silêncio, sim.</p>
          <PorQue>quem cancela devolve a vaga a tempo de outro Food Truck aproveitar e de o morador ter o que comer. Quem some deixa a noite vazia. As duas atitudes não podem ter a mesma consequência, senão ninguém se daria ao trabalho de avisar.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg><span>9. Faltas e bloqueios</span></summary>
        <div className="perfis-corpo">
          <p>Uma falta acontece de duas formas: você não confirmou nem cancelou até o prazo, ou você confirmou e não apareceu — nesse segundo caso a Administração registra a falta manualmente.</p>
          <p>As faltas são cumulativas e o bloqueio aumenta a cada uma:</p>
          <p className="regras-escada">{n.faltas}</p>
          <p>Durante o bloqueio você continua entrando no portal e vendo o seu histórico, mas não consegue marcar datas novas.</p>
          <PorQue>a primeira falta pode ser um imprevisto, e por isso o bloqueio inicial é curto. A repetição é outra coisa: significa vaga ocupada que ficou vazia, morador sem opção e outro Food Truck que poderia ter ido no seu lugar. A escada existe para separar o acidente do hábito.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg><span>10. Fila de espera</span></summary>
        <div className="perfis-corpo">
          <p>Quando o dia que você quer já está cheio, você pode entrar na <strong>fila de espera</strong> daquela data e categoria. A ordem é a de chegada.</p>
          <ol className="regras-lista regras-lista-num">
            <li>Alguém cancela a visita daquele dia.</li>
            <li>O sistema convoca automaticamente o primeiro da fila, por e-mail.</li>
            <li>Você tem <strong>{n.minutosFila} minutos</strong> para aceitar.</li>
            <li>Passou o prazo, a convocação expira e o próximo da fila é chamado.</li>
          </ol>
          <p>Você pode entrar na fila de um dia que já tem um Food Truck do seu tipo principal — aquele truck pode cancelar. O que o sistema não faz é convocar você enquanto o conflito existir: nesse caso a vaga passa para o próximo.</p>
          <PorQue>vaga devolvida perto da data só serve se alguém for avisado rápido. A convocação automática com prazo curto é o que transforma um cancelamento em visita de verdade, em vez de uma noite vazia.</PorQue>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco">
        <summary className="perfis-faixa"><svg {...ICONE}><path d="M12 17v4M8 21h8" /><rect x="2" y="3" width="20" height="14" rx="2" /></svg><span>11. As telas do portal</span></summary>
        <div className="perfis-corpo">
          <ul className="regras-lista">
            <li><strong>Controle:</strong> a sua visão geral — próxima visita, situação do cadastro e avisos.</li>
            <li><strong>Agendamento:</strong> o calendário, as vagas de cada dia, a confirmação de presença e o cancelamento.</li>
            <li><strong>Histórico de visitas:</strong> tudo o que já aconteceu, com a situação de cada visita.</li>
            <li><strong>Meu perfil:</strong> a sua ficha, os documentos, o veículo e os tipos de comida.</li>
            <li><strong>Regras de uso:</strong> esta página.</li>
          </ul>
          <p className="regras-nota">Em <strong>Avaliações</strong> você vê a sua nota de 1 a 5 estrelas, quantas avaliações recebeu e os comentários dos moradores. Quem avalia é o morador, depois que a visita acontece, e cada pessoa avalia uma vez por visita. Comentário ofensivo é escondido pela Administração; a nota continua contando.</p>
        </div>
      </details>

      <details className="perfis-bloco portal-bloco" id="faq">
        <summary className="perfis-faixa"><svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></svg><span>Perguntas frequentes</span></summary>
        <div className="perfis-corpo">
          <p>As dúvidas que mais chegam à Administração. Toque na pergunta para abrir a resposta.</p>
          <ul className="regras-faq">
            {faq.map((q) => (
              <li key={q.pergunta}>
                <details>
                  <summary>{q.pergunta}</summary>
                  <div className="regras-faq-resposta">{q.resposta.map((t, i) => <p key={i}>{t}</p>)}</div>
                </details>
              </li>
            ))}
          </ul>
          <p className="regras-nota">Não achou a sua dúvida aqui? Fale com a Administração. Se a pergunta se repetir, ela entra nesta lista.</p>
        </div>
      </details>
    </div>
  );
}
