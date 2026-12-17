import { notFound } from 'next/navigation';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { BuscaFaq } from '@/src/site/busca-faq';
import { FAQ, buscarFaq, type Pergunta } from '@/src/site/faq';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Perguntas frequentes · Golden Park Ecolazer Residence' };

function Item({ p, aberta }: { p: Pergunta; aberta?: boolean }) {
  return (
    <details className="faq-item" open={aberta}>
      <summary>{p.pergunta}</summary>
      <div className="faq-resposta">
        {p.resposta.map((t) => <p key={t}>{t}</p>)}
        {p.passos && <ul>{p.passos.map((t) => <li key={t}>{t}</li>)}</ul>}
        {p.final && <p>{p.final}</p>}
      </div>
    </details>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('portal.acessar')) notFound();

  const { q } = await searchParams;
  const termo = (typeof q === 'string' ? q : '').trim().slice(0, 120);
  const achadas = termo ? buscarFaq(termo) : [];

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Perguntas frequentes</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p>Muitas situações do dia a dia você resolve rápido, sem precisar esperar. Toque na pergunta para ver a resposta.</p>
      <BuscaFaq termo={termo} />
      {termo && (
        <section className="perfis-bloco portal-bloco" aria-labelledby="faq-resultado">
          <header className="perfis-faixa"><h2 id="faq-resultado">Respostas para “{termo}”</h2></header>
          {achadas.length > 0
            ? achadas.map((p, i) => <Item p={p} aberta={i === 0} key={p.id} />)
            : <p className="perfis-corpo" role="status">Não encontramos essa dúvida. Tente outras palavras, veja os assuntos abaixo ou fale com a administração.</p>}
        </section>
      )}
      {FAQ.map((g) => (
        <section className="perfis-bloco portal-bloco" aria-labelledby={`faq-${g.id}`} key={g.id}>
          <header className="perfis-faixa"><h2 id={`faq-${g.id}`}>{g.titulo}</h2></header>
          {g.perguntas.map((p) => (
            <Item p={p} key={p.id} />
          ))}
        </section>
      ))}
      <p>Não encontrou a resposta? Fale com a administração da associação.</p>
    </div>
  );
}
