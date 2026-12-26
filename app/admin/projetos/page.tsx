import { listarProjetos, TIPOS_PROJETO } from '@/src/projetos/servico';
import { vigiarSetorObras } from '@/src/projetos/vigia';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { cadastrarAcao, confirmarExclusaoAcao, pedirExclusaoAcao } from './acoes';

import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ICONES_DOC } from '@/src/site/icones_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Setor de Obras · Administração' };

const ROTULO_TIPO: Record<string, string> = {
  arquitetonico: 'Arquitetônico', estrutural: 'Estrutural', eletrico: 'Elétrico', hidraulico: 'Hidráulico', outro: 'Outro',
};

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('projetos.ver')) return <p role="alert">Sua conta não tem permissão para os projetos.</p>;
  const { ok, erro } = await searchParams;
  const projetos = await listarProjetos(pool, ctx);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const alertas = await vigiarSetorObras(pool, ctx, hoje);

  return (
    <div className="perfis-tela">
    <div className="perfis-titulo">
        <h1>Setor de Obras</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {[
        { titulo: 'Fiscalização de obras', itens: alertas.filter((a) => !a.tipo.startsWith('mudanca_')), links: permissoes.has('obras.processos') ? [{ href: '/admin/projetos/agenda', rotulo: 'Agenda de vistorias' }, { href: '/admin/projetos/fiscalizacao', rotulo: 'Fiscalização de obras' }, { href: '/admin/projetos/processos', rotulo: 'Processos de obra' }] : [] },
        { titulo: 'Autorização de mudança', itens: alertas.filter((a) => a.tipo.startsWith('mudanca_')), links: permissoes.has('mudancas.obras') ? [{ href: '/admin/servicos#mudancas', rotulo: 'Ver todas as autorizações' }] : [] },
      ].map((frente) => (
        <section key={frente.titulo} className="perfis-bloco" aria-label={frente.titulo}>
          <header className="perfis-faixa"><span>{frente.titulo} ({frente.itens.length})</span></header>
          <div className="perfis-conteudo">
            {frente.itens.length === 0 ? <p>Nada pede atenção.</p> : (
              <ul>
                {frente.itens.map((a, i) => <li key={i}>{a.href ? <a href={a.href}>{a.texto}</a> : a.texto}</li>)}
              </ul>
            )}
            {frente.links.map((l) => <p key={l.href}><a className="botao" href={l.href}>{l.rotulo}</a></p>)}
          </div>
        </section>
      ))}

      {permissoes.has('projetos.enviar') && (
        <section className="perfis-bloco" aria-label="Cadastrar projeto">
          <header className="perfis-faixa"><span>Cadastrar projeto</span></header>
          <form action={cadastrarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <label>Nome do projeto<input name="nome" required maxLength={200} /></label>
            <label>Tipo
              <select name="tipo" defaultValue="estrutural">
                {TIPOS_PROJETO.map((t) => <option key={t} value={t}>{ROTULO_TIPO[t]}</option>)}
              </select>
            </label>
            <label>Data<input type="date" name="data" required /></label>
            <label>Responsável<input name="responsavel" required maxLength={200} /></label>
            <label>Arquivo (PDF)<input type="file" name="arquivo" accept="application/pdf,.pdf" required /></label>
            <button type="submit">Cadastrar</button>
          </form>
        </section>
      )}

      <section className="perfis-bloco" aria-label="Projetos cadastrados">
        <header className="perfis-faixa"><span>Projetos cadastrados</span></header>
        {projetos.length === 0 ? (
          <p className="perfis-vazio">Nenhum projeto cadastrado.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Tipo</th>
                <th scope="col">Data</th>
                <th scope="col">Responsável</th>
                <th scope="col">Situação</th>
                <th scope="col">Arquivo</th>
                <th scope="col">Exclusão</th>
              </tr>
            </thead>
            <tbody>
              {projetos.map((p) => (
                <tr key={p.id}>
                  <td>{p.nome}</td>
                  <td>{ROTULO_TIPO[p.tipo]}</td>
                  <td>{p.data.split('-').reverse().join('/')}</td>
                  <td>{p.responsavel}</td>
                  <td>{p.estado === 'exclusao_pedida' ? `Exclusão pedida: ${p.motivoExclusao}` : 'Ativo'}</td>
                  <td><div className="doc-acoes">
                    <BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{ url: `/admin/projetos/${p.id}/arquivo?modo=visualizar`, urlDownload: `/admin/projetos/${p.id}/arquivo`, nome: p.nome, categoria: ROTULO_TIPO[p.tipo], situacao: p.estado === 'exclusao_pedida' ? 'Exclusão pedida' : 'Ativo', permitirImpressao: true }} />
                    <a className="doc-acao" href={`/admin/projetos/${p.id}/arquivo`}>{ICONES_DOC.baixar}Baixar</a>
                  </div></td>
                  <td>
                    {p.estado === 'ativo' && permissoes.has('projetos.pedir_exclusao') && (
                      <form action={pedirExclusaoAcao}>
                        <input type="hidden" name="id" value={p.id} />
                        <label>Motivo<input name="motivo" required maxLength={500} /></label>
                        <button type="submit">Pedir exclusão</button>
                      </form>
                    )}
                    {p.estado === 'exclusao_pedida' && permissoes.has('projetos.excluir') && (
                      <form action={confirmarExclusaoAcao}>
                        <input type="hidden" name="id" value={p.id} />
                        <button type="submit">Confirmar exclusão</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
