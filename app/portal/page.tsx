import { redirect } from 'next/navigation';
import { listarPublicados } from '@/src/comunicacao/servico';
import { minhasUnidades } from '@/src/cadastro/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Portal do morador · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal');

  let comunicados;
  let unidades;
  try {
    comunicados = await listarPublicados(obterPool(), sessao.ctx);
    unidades = await minhasUnidades(obterPool(), sessao.ctx);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) {
      return <p role="alert">Sua conta ainda não tem acesso ao portal. Fale com a administração.</p>;
    }
    throw erro;
  }

  return (
    <>
      <h1>Portal do morador</h1>
      <section aria-labelledby="comunicados">
        <h2 id="comunicados">Comunicados</h2>
        {comunicados.length === 0 && <p>Nenhum comunicado publicado no momento.</p>}
        {comunicados.map((c) => (
          <article className="cartao" key={c.id}>
            <h3>{c.titulo}</h3>
            <p style={{ whiteSpace: 'pre-line' }}>{c.corpo}</p>
            {c.publicadoEm && <p><small>Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</small></p>}
          </article>
        ))}
      </section>
      <section aria-labelledby="unidade">
        <h2 id="unidade">Minha unidade</h2>
        {unidades.length === 0 && <p>Nenhuma unidade vinculada à sua conta. Fale com a administração.</p>}
        {unidades.map((v) => (
          <article className="cartao" key={v.vinculoId}>
            <h3>{v.unidade.identificador}</h3>
            <p>
              {v.unidade.tipo}
              {v.unidade.agrupamento ? ` · ${v.unidade.agrupamento}` : ''}
              {v.unidade.numero ? ` · nº ${v.unidade.numero}` : ''}
            </p>
            <p><small>Vínculo: {v.tipo}</small></p>
          </article>
        ))}
        <p><small>Em breve: solicitação de atualização cadastral.</small></p>
      </section>
    </>
  );
}
