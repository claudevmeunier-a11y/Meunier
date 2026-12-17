import { notFound } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { minhaFicha, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { listarDocumentosUnidade } from '@/src/cadastro/documentos_unidade';
import { CamposFicha } from '@/src/site/campos-ficha';
import { Icone } from '@/src/site/icones';
import { solicitarItemAcao, solicitarSaidaAcao } from '../acoes-ficha';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha unidade · Golden Park Ecolazer Residence' };

type Item = Awaited<ReturnType<typeof minhaFicha>>[number];

function SetaDireita() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  await exigirAcessoPortal(sessao);

  let unidades;
  const fichas: Record<string, Item[]> = {};
  const documentos: Record<string, Awaited<ReturnType<typeof listarDocumentosUnidade>>> = {};
  try {
    unidades = await minhasUnidades(obterPool(), sessao.ctx);
    for (const v of unidades) {
      fichas[v.unidade.id] = await minhaFicha(obterPool(), sessao.ctx, v.unidade.id);
      documentos[v.unidade.id] = await listarDocumentosUnidade(obterPool(), sessao.ctx, v.unidade.id);
    }
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) {
      return <p role="alert">Sua conta ainda não tem acesso ao portal. Fale com a administração.</p>;
    }
    throw erro;
  }

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

  function linhaItem(i: Item) {
    return (
      <li className="perfis-linha" key={i.id}>
        <span>
          {ROTULOS_CATEGORIA[i.categoria]}: {Object.values(i.dados).join(' · ')}
          {i.estado === 'pendente' ? ' (aguardando validação)' : ''}
          {i.saidaSolicitadaEm ? ' (saída solicitada)' : ''}
        </span>
        {i.estado === 'validado' && !i.saidaSolicitadaEm && (
          <form action={solicitarSaidaAcao}>
            <input type="hidden" name="itemId" value={i.id} />
            <button className="botao" type="submit">Pedir saída</button>
          </form>
        )}
      </li>
    );
  }

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Minha unidade</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {unidades.length === 0 && <p className="perfis-corpo">Nenhuma unidade vinculada à sua conta. Fale com a administração.</p>}

      {unidades.map((v) => {
        const itens = fichas[v.unidade.id] ?? [];
        const docsObras = (documentos[v.unidade.id] ?? []).filter((d) => d.setor === 'obras');
        const dependentes = itens.filter((i) => i.categoria === 'dependente');
        const veiculos = itens.filter((i) => i.categoria === 'veiculo');
        const pets = itens.filter((i) => i.categoria === 'pet');
        const outros = itens.filter((i) => !['dependente', 'veiculo', 'pet'].includes(i.categoria));
        return (
          <div key={v.vinculoId}>
            <section className="perfis-bloco portal-bloco" aria-labelledby="unidade">
              <header className="perfis-faixa">
                <svg {...ICONE}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>
                <h2 id="unidade">{v.unidade.identificador}</h2>
              </header>
              <div className="perfis-corpo">
                <span className="perfis-papel">
                  {v.unidade.tipo}
                  {v.unidade.agrupamento ? ` · ${v.unidade.agrupamento}` : ''}
                  {v.unidade.numero ? ` · nº ${v.unidade.numero}` : ''}
                </span>
                <span className="perfis-data"> · Vínculo: {v.tipo}</span>
              </div>
            </section>

            <nav aria-label="Seções da unidade">
              <h2 className="gp-rotulo-secao">Gestão residencial</h2>
              <ul className="gp-lista">
                <li><a className="gp-item" href="#dependentes"><span className="gp-item-caixa"><Icone chave="pessoas" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Dependentes</span><span className="gp-item-descricao">Pessoas da sua família cadastradas na unidade</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
                <li><a className="gp-item" href="#veiculos"><span className="gp-item-caixa"><Icone chave="pacote" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Veículos</span><span className="gp-item-descricao">Veículos vinculados à unidade</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
                <li><a className="gp-item" href="#pets"><span className="gp-item-caixa"><Icone chave="casa" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Pets</span><span className="gp-item-descricao">Animais de estimação cadastrados</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
              </ul>
              <h2 className="gp-rotulo-secao">Gestão administrativa</h2>
              <ul className="gp-lista">
                <li><a className="gp-item" href="#obras"><span className="gp-item-caixa"><Icone chave="doc" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Documentos de obras</span><span className="gp-item-descricao">Documentos do setor de obras da unidade</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
                <li><a className="gp-item" href="/portal/servicos"><span className="gp-item-caixa"><Icone chave="megafone" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Ocorrências</span><span className="gp-item-descricao">Reclamações, sugestões e pedidos de serviço</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
                <li><a className="gp-item" href="/portal/unidade/notificacoes"><span className="gp-item-caixa"><Icone chave="calendario" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Notificações</span><span className="gp-item-descricao">Avisos e atualizações da unidade</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
                <li><a className="gp-item" href="/portal/unidade/historico"><span className="gp-item-caixa"><Icone chave="grafico" /></span><span className="gp-item-texto"><span className="gp-item-titulo">Histórico</span><span className="gp-item-descricao">Registros e movimentações da unidade</span></span><span className="gp-item-seta"><SetaDireita /></span></a></li>
              </ul>
            </nav>

            <section className="perfis-bloco portal-bloco" id="dependentes" aria-labelledby="sec-dependentes">
              <header className="perfis-faixa"><h2 id="sec-dependentes">Dependentes</h2></header>
              {dependentes.length === 0 ? <p className="perfis-corpo">Nenhum dependente cadastrado.</p> : <ul className="perfis-lista">{dependentes.map(linhaItem)}</ul>}
            </section>

            <section className="perfis-bloco portal-bloco" id="veiculos" aria-labelledby="sec-veiculos">
              <header className="perfis-faixa"><h2 id="sec-veiculos">Veículos</h2></header>
              {veiculos.length === 0 ? <p className="perfis-corpo">Nenhum veículo cadastrado.</p> : <ul className="perfis-lista">{veiculos.map(linhaItem)}</ul>}
            </section>

            <section className="perfis-bloco portal-bloco" id="pets" aria-labelledby="sec-pets">
              <header className="perfis-faixa"><h2 id="sec-pets">Pets</h2></header>
              {pets.length === 0 ? <p className="perfis-corpo">Nenhum pet cadastrado.</p> : <ul className="perfis-lista">{pets.map(linhaItem)}</ul>}
            </section>

            <section className="perfis-bloco portal-bloco" id="obras" aria-labelledby="sec-obras">
              <header className="perfis-faixa"><h2 id="sec-obras">Documentos de obras</h2></header>
              {docsObras.length === 0 ? <p className="perfis-corpo">Nenhum documento de obras disponível.</p> : (
                <ul className="perfis-lista">
                  {docsObras.map((d) => (
                    <li className="perfis-linha" key={d.id}>
                      <span>{d.nome_arquivo}</span>
                      {ehPdf(d.nome_arquivo)
                        ? <BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{ url: `/admin/unidades/documentos/${d.id}?modo=visualizar`, urlDownload: `/admin/unidades/documentos/${d.id}`, nome: d.nome_arquivo, categoria: 'Documentos de obras', permitirImpressao: true }} />
                        : <a className="botao-discreto" href={`/admin/unidades/documentos/${d.id}`} target="_blank" rel="noopener">Abrir</a>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {outros.length > 0 && (
              <section className="perfis-bloco portal-bloco" aria-labelledby={`sec-outros-${v.unidade.id}`}>
                <header className="perfis-faixa"><h2 id={`sec-outros-${v.unidade.id}`}>Outros cadastros</h2></header>
                <ul className="perfis-lista">{outros.map(linhaItem)}</ul>
              </section>
            )}

            <details className="perfis-bloco portal-bloco">
              <summary>Incluir pessoa, pet ou veículo</summary>
              <form action={solicitarItemAcao} className="perfis-form">
                <input type="hidden" name="unidadeId" value={v.unidade.id} />
                <CamposFicha />
                <button className="perfis-cadastrar" type="submit">Enviar para validação</button>
              </form>
            </details>
          </div>
        );
      })}
    </div>
  );
}
