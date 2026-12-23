import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { atalhosDaConta } from '@/src/site/atalhos_portal';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { buscarNoPortal, type ResultadoMorador } from '@/src/painel/busca_morador';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Busca · Portal do morador · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sessao = await sessaoBase();
  const q = (await searchParams).q;
  const termo = (Array.isArray(q) ? q[0] : q ?? '').slice(0, 120);
  if (!sessao) redirect(`/entrar?destino=${encodeURIComponent(`/portal/busca?q=${termo}`)}`);
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  const areas = (await atalhosDaConta(pool, permissoes)).filter((a) => a.grupo === 'Portal');
  const resultados = await buscarNoPortal(pool, sessao.ctx, permissoes, [...areas, { titulo: 'Aviso de saída', href: '/portal/saida' }].filter((a) => a.href !== '/portal/saida' || permissoes.has('portal.acessar')), termo, hojeSaoPaulo());
  const grupos = ['Áreas do portal', 'Perguntas frequentes', 'Comunicados', 'Agenda'] as const;
  const por = (g: ResultadoMorador['grupo']) => resultados.filter((r) => r.grupo === g);
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Busca</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {termo.trim().length < 2 ? <p className="perfis-vazio">Digite pelo menos 2 letras na busca do cabeçalho.</p> : (
        <>
          <p className="painel-data">{resultados.length ? `${resultados.length} resultado(s) para “${termo}”` : `Nada encontrado para “${termo}”. Tente outra palavra ou veja as perguntas frequentes.`}</p>
          {grupos.map((g) => por(g).length > 0 && (
            <section key={g} className="painel-cartao" aria-label={g}>
              <header className="painel-faixa"><h2>{g}</h2></header>
              <ul className="busca-portal-lista">
                {por(g).map((r, i) => <li key={i}><a href={r.href}><strong>{r.titulo}</strong>{r.detalhe && <small>{r.detalhe}</small>}</a></li>)}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
