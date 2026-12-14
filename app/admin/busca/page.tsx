import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';
import { buscarAdministracao, type ResultadoBusca } from '@/src/painel/busca';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Busca · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const termo = ((await searchParams).q ?? '').trim().slice(0, 60);
  const resultados = termo.length >= 2 ? await buscarAdministracao(obterPool(), ctx, termo) : [];
  const grupos = new Map<string, ResultadoBusca[]>();
  for (const r of resultados) grupos.set(r.grupo, [...(grupos.get(r.grupo) ?? []), r]);
  return (
    <LayoutAdmin ctx={ctx}>
      <h1 className="painel-titulo">Busca</h1>
      {termo.length < 2 && <p className="perfis-aviso" role="status">Digite pelo menos dois caracteres no campo de busca.</p>}
      {termo.length >= 2 && resultados.length === 0 && <p className="perfis-vazio">Nenhum resultado para “{termo}”.</p>}
      {[...grupos].map(([grupo, itens]) => (
        <section key={grupo} className="perfis-bloco">
          <header className="perfis-faixa"><span>{grupo}</span></header>
          <ul className="gp-lista">
            {itens.map((r) => (
              <li key={r.titulo}>
                <Link href={r.href} className="gp-item">
                  <span className="gp-item-texto"><span className="gp-item-titulo">{r.titulo}</span><span className="gp-item-descricao">{r.detalhe}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </LayoutAdmin>
  );
}
