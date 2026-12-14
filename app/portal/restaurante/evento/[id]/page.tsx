import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { CATEGORIAS_RESTAURANTE, lerEventoRestaurante, textoDivulgacao, type EventoRestaurante } from '@/src/servicos/restaurante';
import { cancelarEventoAcao, duplicarEventoAcao, publicarEventoAcao } from '../../acoes';
import { MenuRestaurante } from '../../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evento · Restaurante · Golden Park Ecolazer Residence' };

const ROTULO_ESTADO: Record<EventoRestaurante['estado'], string> = { rascunho: 'Rascunho', publicado: 'Publicado', cancelado: 'Cancelado' };

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'restaurante.gerenciar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao módulo Restaurante.</p>;
    throw e;
  }
  const evento = await lerEventoRestaurante(pool, sessao.ctx.organizacaoId, id);
  if (!evento) notFound();
  const data = new Date(`${evento.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
  const divulgacao = textoDivulgacao({ ...evento, observacoes: null });

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>{evento.titulo}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <MenuRestaurante ativo="inicio" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco portal-bloco" aria-labelledby="situacao">
        <header className="perfis-faixa"><h2 id="situacao">Situação: {ROTULO_ESTADO[evento.estado]}</h2></header>
        <div className="perfis-corpo">
          <p><strong>{data}</strong> · {evento.horaInicio} às {evento.horaFim}</p>
          <p>{CATEGORIAS_RESTAURANTE[evento.categoria]}</p>
          <h3>Como aparece para os moradores</h3>
          <div className="ft-previa">
            <p className="ft-previa-titulo">{evento.titulo}</p>
            <p className="ft-previa-data">{data} · {evento.horaInicio} às {evento.horaFim}</p>
            <p className="ft-previa-texto">{divulgacao}</p>
          </div>
          <div className="ft-acoes-evento">
            {evento.estado === 'rascunho' && (
              <form action={publicarEventoAcao}>
                <input type="hidden" name="id" value={evento.id} />
                <button className="perfis-cadastrar" type="submit">Publicar na agenda</button>
              </form>
            )}
            <form action={duplicarEventoAcao}>
              <input type="hidden" name="id" value={evento.id} />
              <button className="ft-cancelar" type="submit">Duplicar como rascunho</button>
            </form>
            {evento.estado !== 'cancelado' && (
              <details className="ft-cancelar-caixa">
                <summary className="ft-cancelar">Cancelar evento</summary>
                <div className="ft-cancelar-confirma">
                  <p>{evento.estado === 'publicado' ? 'O evento será retirado da agenda dos moradores.' : 'O rascunho será cancelado.'}</p>
                  <form action={cancelarEventoAcao}>
                    <input type="hidden" name="id" value={evento.id} />
                    <button className="ft-cancelar ft-cancelar-sim" type="submit">Confirmar cancelamento</button>
                  </form>
                </div>
              </details>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
