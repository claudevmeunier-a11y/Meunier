import { notFound } from 'next/navigation';
import { ROTULOS_CATEGORIA, ROTULOS_TIPO, contagemDetalhadaOcorrencias, contagemOcorrencias, contagemMensalOcorrencias, type TipoOcorrencia } from '@/src/ocorrencias/servico';
import { PainelOcorrencias } from '../painel-ocorrencias';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Informações · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('portal.acessar')) notFound();

  try {
    const contagem = await contagemOcorrencias(pool, sessao.ctx);
    const mensal = await contagemMensalOcorrencias(pool, sessao.ctx);
    const detalhada = await contagemDetalhadaOcorrencias(pool, sessao.ctx);
    const max = Math.max(...Object.values(contagem));
    const lider = (Object.keys(contagem) as TipoOcorrencia[]).find((t) => contagem[t] === max && max > 0);
    return (
      <div className="perfis-tela portal-tela">
        <div className="perfis-titulo">
          <h1>Informações</h1>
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
          <p className="perfis-corpo">{lider ? `Mais registrado: ${ROTULOS_TIPO[lider]} (${max}).` : 'Ainda não há registros.'}</p>
          <div className="perfis-corpo">
            <PainelOcorrencias
              linhas={detalhada}
              meses={mensal.map((m) => m.mes)}
              rotulosTipo={ROTULOS_TIPO}
              rotulosCategoria={ROTULOS_CATEGORIA}
            />
          </div>
        </section>
      </div>
    );
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) notFound();
    throw erro;
  }
}
