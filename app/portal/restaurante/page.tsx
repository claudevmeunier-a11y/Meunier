import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { Saudacao } from '@/src/site/saudacao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { CATEGORIAS_RESTAURANTE, listarEventosRestaurante, lerFichaRestaurante } from '@/src/servicos/restaurante';
import { MenuRestaurante } from './componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Restaurante · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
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
  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  const ficha = await lerFichaRestaurante(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const eventos = ficha ? (await listarEventosRestaurante(pool, sessao.ctx.organizacaoId)).filter((e) => e.estado !== 'cancelado' && e.data >= hoje) : [];

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Restaurante</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 0-3 2-3 5v4h3" /></svg>
      </div>
      <p className="ft-subtitulo">Gerencie seus eventos e divulgue a programação do restaurante.</p>
      <Saudacao nome={nome}>
        <p className="inicio-complemento">Organize seus eventos e acompanhe a programação.</p>
      </Saudacao>
      <MenuRestaurante ativo="inicio" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {!ficha ? (
        <section className="ft-pendente" aria-labelledby="ficha-pendente">
          <div className="ft-pendente-texto">
            <span className="ft-pendente-selo">Cadastro pendente</span>
            <h2 id="ficha-pendente">Finalize o cadastro do restaurante</h2>
            <p>Preencha os dados do restaurante para começar a cadastrar eventos.</p>
          </div>
          <a className="ft-pendente-botao" href="/portal/restaurante/ficha">
            <span>Preencher cadastro</span>
          </a>
        </section>
      ) : (
        <section className="ft-pendente" aria-labelledby="divulgar">
          <div className="ft-pendente-texto">
            <h2 id="divulgar">Divulgue seu próximo evento</h2>
            <p>Cadastre sua programação para os moradores do Golden Park.</p>
          </div>
          <a className="ft-pendente-botao" href="/portal/restaurante/novo">
            <span>Cadastrar evento</span>
          </a>
        </section>
      )}

      <section className="perfis-bloco portal-bloco" aria-labelledby="proximos">
        <header className="perfis-faixa">
          <h2 id="proximos">Próximos eventos</h2>
        </header>
        <div className="perfis-corpo">
          {eventos.length === 0 ? (
            <div className="ft-vazio-bloco">
              <p><strong>Nenhum evento programado.</strong></p>
              <p>Seus próximos eventos aparecerão aqui.</p>
            </div>
          ) : (
            <ul className="ft-ficha-linhas">
              {eventos.map((e) => (
                <li className="ft-ficha-linha" key={e.id}>
                  <span className="ft-ficha-rotulo">{new Date(`${e.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short' })} · {e.horaInicio} às {e.horaFim}</span>
                  <span className="ft-ficha-valor"><a href={`/portal/restaurante/evento/${e.id}`}>{e.titulo}</a> · {CATEGORIAS_RESTAURANTE[e.categoria]} · {e.estado === 'publicado' ? 'Publicado' : 'Rascunho'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
