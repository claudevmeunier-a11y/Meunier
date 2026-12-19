import { redirect } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { historicoDoResponsavel } from '@/src/cadastro/portal_unidade';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Histórico da unidade · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/unidade/historico');
  await exigirAcessoPortal(sessao);
  const pool = obterPool();
  const unidades = await minhasUnidades(pool, sessao.ctx).catch(() => []);
  const blocos: { identificador: string; avisos: Awaited<ReturnType<typeof historicoDoResponsavel>> }[] = [];
  for (const v of unidades) {
    try {
      blocos.push({ identificador: v.unidade.identificador, avisos: await historicoDoResponsavel(pool, sessao.ctx, v.unidade.id) });
    } catch (erro) {
      if (!(erro instanceof ErroAutorizacao)) throw erro;
    }
  }
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Histórico da unidade</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {blocos.length === 0 ? (
        <p role="status" className="perfis-aviso">Só o responsável da unidade vê o histórico.</p>
      ) : blocos.map((b) => (
        <section className="perfis-bloco portal-bloco" aria-label={`Histórico ${b.identificador}`} key={b.identificador}>
          <header className="perfis-faixa"><h2>{b.identificador}</h2></header>
          {b.avisos.length === 0 ? <p className="perfis-corpo">Ainda não há registros.</p> : (
            <ul className="perfis-lista">
              {b.avisos.map((a, i) => (
                <li className="perfis-linha" key={i}>
                  <div className="perfis-dados">
                    <span className="perfis-nome">{a.titulo}</span>
                    <span className="perfis-papel">{a.texto}</span>
                    <span className="perfis-data">{a.quando.toLocaleDateString('pt-BR')}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
