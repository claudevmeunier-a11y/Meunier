import { redirect } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { detalheProcessoObra, ETAPAS_OBRA, listarProcessosObra, TIPOS_DOCUMENTO_OBRA } from '@/src/obras/processos';
import { ProcessoObraDetalhe } from '@/src/site/processo-obra';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { abrirAcao, anexarAcao, responderAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha obra · Golden Park Ecolazer Residence' };

const ACEITOS = 'application/pdf,image/jpeg,image/png,image/webp';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ processo?: string; ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/obras');
  await exigirAcessoPortal(sessao);
  const { processo, ok, erro } = await searchParams;
  const pool = obterPool();
  let lista;
  try {
    lista = await listarProcessosObra(pool, sessao.ctx, 'morador');
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não abre processos de obra.</p>;
    throw e;
  }
  const aberto = processo ? await detalheProcessoObra(pool, sessao.ctx, processo, 'morador') : null;
  const unidades = await minhasUnidades(pool, sessao.ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Minha obra</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {aberto ? (
        <>
          <p><a href="/portal/obras">‹ Voltar</a></p>
          <ProcessoObraDetalhe processo={aberto} baseDocumento="/portal/obras/documento" acoes={aberto.etapa === 'pendencia' ? ['responder'] : []} agir={responderAcao} />
          {aberto.etapa !== 'recusado' && aberto.etapa !== 'concluido' && (
            <section className="perfis-bloco" aria-label="Anexar documento">
              <header className="perfis-faixa"><span>Anexar documento</span></header>
              <form action={anexarAcao} encType="multipart/form-data" className="perfis-conteudo">
                <input type="hidden" name="id" value={aberto.id} />
                <label>Tipo
                  <select name="tipo" defaultValue="outro">{Object.entries(TIPOS_DOCUMENTO_OBRA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select>
                </label>
                <label>Arquivo (PDF ou foto, até 10 MB)<input type="file" name="arquivo" accept={ACEITOS} required /></label>
                <button type="submit" className="botao">Anexar</button>
              </form>
            </section>
          )}
        </>
      ) : (
        <>
          {unidades.length === 0 ? (
            <p role="status" className="perfis-aviso">Sua conta ainda não está ligada a uma casa. Procure a administração.</p>
          ) : (
            <section className="perfis-bloco" aria-label="Enviar projeto">
              <header className="perfis-faixa"><span>Enviar projeto</span></header>
              <form action={abrirAcao} encType="multipart/form-data" className="perfis-conteudo">
                <label>Casa
                  <select name="unidadeId">{unidades.map((u) => <option key={u.vinculoId} value={u.unidade.id}>{u.unidade.identificador}</option>)}</select>
                </label>
                <label>Nome da obra<input name="titulo" required maxLength={200} /></label>
                <label>O que será feito<textarea name="descricao" required maxLength={3000} rows={4} /></label>
                <label>Projeto (PDF ou foto, até 10 MB)<input type="file" name="projeto" accept={ACEITOS} required /></label>
                <label>ART ou RRT (se já tiver)<input type="file" name="art" accept={ACEITOS} /></label>
                <button type="submit" className="botao">Enviar para aprovação</button>
              </form>
            </section>
          )}
          <section className="perfis-bloco" aria-label="Meus processos">
            <header className="perfis-faixa"><span>Meus processos</span></header>
            {lista.length === 0 && <p className="perfis-vazio">Você ainda não enviou projetos.</p>}
            <ul className="perfis-lista">
              {lista.map((p) => (
                <li className="perfis-linha" key={p.id}>
                  <div className="perfis-dados">
                    <span className="perfis-nome"><a href={`/portal/obras?processo=${p.id}`}>{p.titulo}</a></span>
                    <span className="perfis-papel">{ETAPAS_OBRA[p.etapa]}</span>
                    <span className="perfis-data">{p.protocolo} · {p.unidade} · {p.criadoEm}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
