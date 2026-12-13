import { notFound } from 'next/navigation';
import { listarPublicados } from '@/src/comunicacao/servico';
import { ROTULOS_TIPO, contagemOcorrencias, contagemMensalOcorrencias, type TipoOcorrencia } from '@/src/ocorrencias/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Portal do morador · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();

  let comunicados;
  let contagem: Record<TipoOcorrencia, number>;
  let mensal;
  try {
    comunicados = await listarPublicados(obterPool(), sessao.ctx);
    contagem = await contagemOcorrencias(obterPool(), sessao.ctx);
    mensal = await contagemMensalOcorrencias(obterPool(), sessao.ctx);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) {
      return <p role="alert">Sua conta ainda não tem acesso ao portal. Fale com a administração.</p>;
    }
    throw erro;
  }

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Comunicados</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <section className="perfis-bloco portal-bloco" aria-labelledby="indices">
        <header className="perfis-faixa">
          <h2 id="indices">Serviços online · índices</h2>
        </header>
        <ul className="perfis-lista">
          {(Object.keys(ROTULOS_TIPO) as TipoOcorrencia[]).map((t) => (
            <li className="perfis-linha" key={t}>
              <div className="perfis-dados">
                <span className="perfis-nome">{ROTULOS_TIPO[t]}</span>
                <span className="perfis-data">{contagem[t]} registro(s)</span>
              </div>
            </li>
          ))}
        </ul>
        {(() => {
          const max = Math.max(...(Object.values(contagem)));
          const lider = (Object.keys(contagem) as TipoOcorrencia[]).find((t) => contagem[t] === max && max > 0);
          return <p className="perfis-corpo">{lider ? `Mais registrado: ${ROTULOS_TIPO[lider]} (${max}).` : 'Ainda não há registros.'}</p>;
        })()}
        <div className="perfis-corpo">
          <div className="grafico-legenda" aria-hidden="true">
            <span className="grafico-cor grafico-reclamacao">Reclamações</span>
            <span className="grafico-cor grafico-sugestao">Sugestões</span>
            <span className="grafico-cor grafico-elogio">Elogios</span>
            <span className="grafico-cor grafico-manutencao">Manutenção</span>
          </div>
          <div className="grafico-barras" role="img" aria-label="Registros por mês nos últimos 12 meses">
            {mensal.map((l) => {
              const maxMes = Math.max(1, ...mensal.flatMap((m) => [m.reclamacao, m.sugestao, m.elogio, m.manutencao]));
              const tipos: [TipoOcorrencia, string][] = [['reclamacao', 'grafico-reclamacao'], ['sugestao', 'grafico-sugestao'], ['elogio', 'grafico-elogio'], ['manutencao', 'grafico-manutencao']];
              return (
                <div className="grafico-coluna" key={l.mes}>
                  <div className="grafico-grupo">
                    {tipos.map(([t, cls]) => (
                      <span
                        key={t}
                        className={`grafico-barra ${cls}`}
                        style={{ height: `${Math.round((l[t] / maxMes) * 100)}%` }}
                        title={`${ROTULOS_TIPO[t]}: ${l[t]}`}
                      >
                        {l[t] > 0 ? l[t] : ''}
                      </span>
                    ))}
                  </div>
                  <span className="grafico-mes">{l.mes.split('-').reverse().join('/')}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="comunicados">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 4h16v12H5.2L4 17.2Z" /><path d="M8 9h8M8 12h5" /></svg>
          <h2 id="comunicados">Comunicados</h2>
        </header>
        {comunicados.length === 0 && <p className="perfis-corpo">Nenhum comunicado publicado no momento.</p>}
        <ul className="perfis-lista">
          {comunicados.map((c) => (
            <li className="perfis-linha" key={c.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{c.titulo}</span>
                <span className="perfis-papel" style={{ whiteSpace: 'pre-line' }}>{c.corpo}</span>
                {c.publicadoEm && <span className="perfis-data">Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
