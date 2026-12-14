import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, vagasDoMes, LIMITE_DIARIO, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { CalendarioVagas } from '../calendario-vagas';
import { agendarAcao } from '../acoes';
import { ICONE, ROTULO } from '../componentes';

const CATEGORIAS: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];
const NOME_GRUPO: Record<CategoriaFoodTruck, string> = { salgado: 'Salgados', doce: 'Doce', livre: 'Livre' };

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agendar visita · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; data?: string }> }) {
  const { ok, erro, mes: mesParam, data: dataParam } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  if (!ficha) {
    return (
      <div className="perfis-tela portal-tela ft-campos">
        <h1 className="ft-titulo-compacto">Agendar visita</h1>
        <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
        <p><a className="botao" href="/portal/food-truck/ficha">Preencher cadastro</a></p>
      </div>
    );
  }

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesPedido = /^\d{4}-\d{2}$/.test(mesParam ?? '') ? mesParam!.split('-').map(Number) : null;
  const ano = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[0] : anoAtual;
  const mes = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[1] : mesAtual;
  const vagasMes = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const agenda = await agendaDoMes(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, ano, mes);
  const tipo = ficha.tipoComida;
  const dataSelecionada = dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam) && dataParam >= hoje ? dataParam : null;
  const trucksDoDia = dataSelecionada ? agenda.filter((a) => a.data === dataSelecionada) : [];
  const vagasDoDiaSel = dataSelecionada ? vagasMes[dataSelecionada] : undefined;
  const titulo = dataSelecionada
    ? new Date(`${dataSelecionada}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    : null;

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <h1 className="ft-titulo-compacto">Agendar visita</h1>
      <p className="ft-orientacao">Selecione uma data para consultar a disponibilidade.</p>
      <p className="ft-categoria"><svg {...ICONE}><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></svg><span>Categoria cadastrada: <strong>{ROTULO[tipo]}</strong></span></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-food">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
          <h2 id="agenda-food">Agenda de vagas</h2>
        </header>
        <div className="perfis-corpo">
          <CalendarioVagas ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho="/portal/food-truck/agendar" diaSelecionado={dataSelecionada} />
        </div>
      </section>

      {dataSelecionada && (
        <section className="ft-dia" aria-labelledby="dia-food">
          <header className="ft-dia-faixa">
            <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
            <h2 id="dia-food">{titulo}</h2>
            <span>18h às 22h</span>
          </header>
          <div className="ft-dia-corpo">
            <div className="ft-dia-resumo">
              <span>Disponibilidade diária</span>
              <strong>{CATEGORIAS.reduce((t, c) => t + (vagasDoDiaSel?.[c] ?? 0), 0)} de {CATEGORIAS.reduce((t, c) => t + LIMITE_DIARIO[c], 0)} vagas livres</strong>
            </div>
            <div className="ft-barra" role="img" aria-label="Vagas livres e ocupadas por categoria">
              {CATEGORIAS.flatMap((c) =>
                Array.from({ length: LIMITE_DIARIO[c] }, (_, i) => (
                  <span key={`${c}-${i}`} className={i < (vagasDoDiaSel?.[c] ?? 0) ? 'ft-segmento ft-segmento-livre' : 'ft-segmento ft-segmento-ocupado'} />
                )),
              )}
            </div>
            <div className="ft-grupos-barra">
              {CATEGORIAS.map((c) => (
                <span key={c}><strong>{NOME_GRUPO[c]}</strong> {vagasDoDiaSel?.[c] ?? 0} de {LIMITE_DIARIO[c]} livres</span>
              ))}
            </div>
            <ul className="ft-vagas">
              {CATEGORIAS.map((c) => {
                const ocupadas = trucksDoDia.filter((t) => t.categoria === c);
                const livres = (vagasDoDiaSel?.[c] ?? 0);
                return (
                  <li key={c} className="ft-vagas-grupo">
                    <div className="ft-vagas-cabecalho"><strong>{NOME_GRUPO[c]}</strong><span>{livres === 0 ? 'Sem vagas' : `${livres} ${livres === 1 ? 'vaga disponível' : 'vagas disponíveis'}`}</span></div>
                    {ocupadas.map((t, i) => (
                      <div className="ft-vaga" key={`${c}-o-${i}`}>
                        <span className="ft-vaga-nome">{t.nome}{t.minha ? ' · Minha visita' : ''}</span>
                        <span className="ft-vaga-situacao">Agendado</span>
                      </div>
                    ))}
                    {Array.from({ length: livres }, (_, i) => (
                      <div className="ft-vaga ft-vaga-livre" key={`${c}-l-${i}`}>
                        <span className="ft-vaga-nome">Vaga disponível</span>
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
            {trucksDoDia.length === 0 && <p className="perfis-vazio">Nenhum food truck agendado neste dia.</p>}
            <form action={agendarAcao}>
              <input type="hidden" name="data" value={dataSelecionada} />
              <button className="ft-agendar-minha" type="submit">Agendar minha visita</button>
            </form>
          </div>
        </section>
      )}

      {!dataSelecionada && (
        <p><small>Toque em um dia do calendário para ver os agendamentos e marcar sua visita.</small></p>
      )}
    </div>
  );
}
