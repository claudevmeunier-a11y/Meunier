import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { CATEGORIAS_RESTAURANTE, listarEventosRestaurante } from '@/src/servicos/restaurante';
import { MenuRestaurante } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Histórico · Restaurante · Golden Park Ecolazer Residence' };

const ROTULO_ESTADO = { rascunho: 'Rascunho', publicado: 'Publicado', cancelado: 'Cancelado' } as const;

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'restaurante.gerenciar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao módulo Restaurante.</p>;
    throw e;
  }
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const eventos = (await listarEventosRestaurante(pool, sessao.ctx.organizacaoId)).slice().sort((a, b) => (a.data < b.data ? 1 : -1));

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Histórico</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <MenuRestaurante ativo="historico" />
      <section className="perfis-bloco portal-bloco" aria-labelledby="historico-eventos">
        <header className="perfis-faixa"><h2 id="historico-eventos">Todos os eventos</h2></header>
        <div className="perfis-corpo">
          {eventos.length === 0 && <p className="perfis-vazio">Nenhum evento cadastrado.</p>}
          <ul className="ft-ficha-linhas">
            {eventos.map((e) => {
              const realizado = e.estado === 'publicado' && e.data < hoje;
              return (
                <li className="ft-ficha-linha" key={e.id}>
                  <span className="ft-ficha-rotulo">
                    <a href={`/portal/restaurante/evento/${e.id}`}>{new Date(`${e.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short' })} · {e.horaInicio}</a>
                  </span>
                  <span className="ft-ficha-valor">{e.titulo} · {CATEGORIAS_RESTAURANTE[e.categoria]} · {realizado ? 'Realizado' : ROTULO_ESTADO[e.estado]}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
