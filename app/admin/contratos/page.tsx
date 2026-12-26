import { listarContratosVigentes } from '@/src/contratos/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { cadastrarAcao } from './acoes';

import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ICONES_DOC } from '@/src/site/icones_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Contratos · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('contratos.ver')) return <p role="alert">Sua conta não tem permissão para contratos.</p>;
  const { ok, erro } = await searchParams;
  const contratos = await listarContratosVigentes(pool, ctx);
  const podeGerenciar = permissoes.has('contratos.gerenciar');

  return (
    <div className="perfis-tela">
    <div className="perfis-titulo">
        <h1>Contratos</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {podeGerenciar && (
        <section className="perfis-bloco" aria-label="Cadastrar contrato">
          <header className="perfis-faixa"><span>Cadastrar contrato</span></header>
          <form action={cadastrarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <label>Parte (fornecedor ou prestador)<input name="parte" required maxLength={200} /></label>
            <label>Objeto<input name="objeto" required maxLength={500} /></label>
            <label>Setor responsável<input name="setor" required maxLength={100} /></label>
            <label>Início<input type="date" name="inicio" required /></label>
            <label>Vencimento (em branco, o sistema lê do PDF)<input type="date" name="vencimento" /></label>
            <label>Contrato digitalizado (PDF)<input type="file" name="arquivo" accept="application/pdf,.pdf" required /></label>
            <button type="submit">Cadastrar</button>
          </form>
        </section>
      )}

      <section className="perfis-bloco" aria-label="Contratos vigentes">
        <header className="perfis-faixa"><span>Contratos vigentes, por vencimento</span></header>
        {contratos.length === 0 ? (
          <p className="perfis-vazio">Nenhum contrato vigente cadastrado.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Vencimento</th>
                <th scope="col">Parte</th>
                <th scope="col">Objeto</th>
                <th scope="col">Setor</th>
                <th scope="col">Alerta</th>
                <th scope="col">Arquivo</th>
              </tr>
            </thead>
            <tbody>
              {contratos.map((k) => (
                <tr key={k.id}>
                  <td>{k.vencimento.split('-').reverse().join('/')} ({k.diasParaVencer} dias)</td>
                  <td>{k.parte}</td>
                  <td>{k.objeto}</td>
                  <td>{k.setor}</td>
                  <td>{k.alerta ? `Vence em até ${k.alerta} dias` : '—'}</td>
                  <td><div className="doc-acoes">
                    <BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{ url: `/admin/contratos/${k.id}/arquivo?modo=visualizar`, urlDownload: `/admin/contratos/${k.id}/arquivo`, nome: `Contrato · ${k.parte}`, categoria: k.setor, situacao: `Vence em ${k.vencimento.split('-').reverse().join('/')}`, permitirImpressao: true }} />
                    <a className="doc-acao" href={`/admin/contratos/${k.id}/arquivo`}>{ICONES_DOC.baixar}Baixar</a>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
