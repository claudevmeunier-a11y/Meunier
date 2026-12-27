import type { ChaveIcone } from '@/src/site/areas';
import { redirect } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { minhaFicha, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { veiculosDaMinhaUnidade } from '@/src/servicos/veiculos';
import { listarDocumentosUnidade } from '@/src/cadastro/documentos_unidade';
import { CamposFicha } from '@/src/site/campos-ficha';
import { TIPOS_PORTAL } from '@/src/site/tipos-pessoa';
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

/** Atalhos da unidade. Sem link = funcionalidade em desenvolvimento (aparece com a etiqueta, não como operacional). */
const ATALHOS_UNIDADE: { titulo: string; icone: ChaveIcone; href: string | null }[] = [
  { titulo: 'Documentos da unidade', icone: 'doc', href: '#obras' },
  { titulo: 'Boletos', icone: 'moeda', href: null },
  { titulo: 'Ocorrências e reclamações', icone: 'megafone', href: '/portal/servicos' },
  { titulo: 'Notificações e infrações', icone: 'escudo', href: '/portal/unidade/notificacoes' },
  { titulo: 'Dependentes', icone: 'pessoas', href: '#dependentes' },
  { titulo: 'Veículos', icone: 'caixa', href: '#veiculos' },
  { titulo: 'Encomendas', icone: 'pacote', href: null },
  { titulo: 'Reservas', icone: 'calendario', href: null },
  { titulo: 'Aviso de saída', icone: 'saida', href: '/portal/saida' },
  { titulo: 'Prestação de contas', icone: 'grafico', href: '/portal/financeiro' },
  { titulo: 'Histórico', icone: 'relogio', href: '/portal/unidade/historico' },
];

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/unidade');
  await exigirAcessoPortal(sessao);

  let unidades;
  const fichas: Record<string, Item[]> = {};
  const documentos: Record<string, Awaited<ReturnType<typeof listarDocumentosUnidade>>> = {};
  const veiculos: Record<string, Awaited<ReturnType<typeof veiculosDaMinhaUnidade>>> = {};
  try {
    unidades = await minhasUnidades(obterPool(), sessao.ctx);
    for (const v of unidades) {
      fichas[v.unidade.id] = await minhaFicha(obterPool(), sessao.ctx, v.unidade.id);
      veiculos[v.unidade.id] = await veiculosDaMinhaUnidade(obterPool(), sessao.ctx, v.unidade.id);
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
        // Os veículos vêm do cadastro da unidade (seção própria). Os itens antigos de veículo e pet da ficha continuam guardados, fora da tela.
        const daUnidade = veiculos[v.unidade.id] ?? [];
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

            <nav aria-label="Atalhos da unidade" className="inicio-grade unidade-atalhos">
              {ATALHOS_UNIDADE.map((a) => a.href ? (
                <a className="inicio-cartao" href={a.href} key={a.titulo}>
                  <span className="inicio-cartao-icone"><Icone chave={a.icone} /></span>
                  <span className="inicio-cartao-titulo">{a.titulo}</span>
                </a>
              ) : (
                <span className="inicio-cartao unidade-atalho-breve" key={a.titulo} aria-disabled="true">
                  <span className="inicio-cartao-icone"><Icone chave={a.icone} /></span>
                  <span className="inicio-cartao-titulo">{a.titulo}</span>
                  <span className="unidade-atalho-selo">Em desenvolvimento</span>
                </span>
              ))}
            </nav>

            <section className="perfis-bloco portal-bloco" id="dependentes" aria-labelledby="sec-dependentes">
              <header className="perfis-faixa"><h2 id="sec-dependentes">Dependentes</h2></header>
              {dependentes.length === 0 ? <p className="perfis-corpo">Nenhum dependente cadastrado.</p> : <ul className="perfis-lista">{dependentes.map(linhaItem)}</ul>}
            </section>

            <section className="perfis-bloco portal-bloco" id="veiculos" aria-labelledby="sec-veiculos">
              <header className="perfis-faixa"><h2 id="sec-veiculos">Veículos</h2></header>
              {daUnidade.length === 0 ? <p className="perfis-corpo">Nenhum veículo cadastrado nesta unidade.</p> : (
                <ul className="perfis-lista">
                  {daUnidade.map((c) => <li className="perfis-linha" key={c.id}><span>{c.placa} · {c.modelo} · {c.cor}</span></li>)}
                </ul>
              )}
            </section>

            <section className="perfis-bloco portal-bloco" id="obras" aria-labelledby="sec-obras">
              <header className="perfis-faixa"><h2 id="sec-obras">Documentos da unidade</h2></header>
              {docsObras.length === 0 ? <p className="perfis-corpo">Nenhum documento da unidade disponível.</p> : (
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
              <summary>Incluir pessoa</summary>
              <form action={solicitarItemAcao} className="perfis-form">
                <input type="hidden" name="unidadeId" value={v.unidade.id} />
                <CamposFicha tipos={TIPOS_PORTAL} />
                <button className="perfis-cadastrar" type="submit">Enviar para validação</button>
              </form>
            </details>
          </div>
        );
      })}
    </div>
  );
}
