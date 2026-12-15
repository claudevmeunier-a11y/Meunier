import Link from 'next/link';
import { notFound } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { fichaFornecedorAdmin } from '@/src/servicos/food_truck_fornecedores';
import { TIPOS_VEICULO } from '@/src/servicos/food_truck_ficha';
import { BotaoVisualizarDocumento, ehPdf } from '@/src/site/document-viewer';
import { ICONES_DOC } from '@/src/site/icones_documento';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { CATEGORIA_FT, OPERACIONAL_FT, SITUACAO_VISITA_FT, dataBrFt, dataHoraBrFt, telefoneFt } from '@/src/site/admin/rotulos_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ficha do fornecedor · Food Truck · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;
const SITUACAO_FILA: Record<string, string> = { aguardando: 'Aguardando vaga', convocada: 'Convocada · aguardando confirmação' };

export default async function Pagina({ params }: { params: Promise<{ usuarioId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const { usuarioId } = await params;
  if (!UUID.test(usuarioId)) notFound();
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const f = await fichaFornecedorAdmin(pool, ctx, usuarioId, hoje);
  if (!f) notFound();
  const podeDocumento = permissoes.has('food_truck.documentos');
  const urlDoc = `/admin/food-truck/documento/${f.usuarioId}`;
  const op = OPERACIONAL_FT[f.operacional];
  const veiculo = [f.veiculo.tipo ? TIPOS_VEICULO[f.veiculo.tipo as keyof typeof TIPOS_VEICULO] : null, f.veiculo.marca, f.veiculo.modelo].filter(Boolean).join(' · ');

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>{f.nome}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fornecedores" />
      <p><Link className="ft-voltar-texto" href="/admin/food-truck/fornecedores">‹ Todos os fornecedores</Link></p>

      <div className="ft-ficha-selos">
        <span className="status status-info">{CATEGORIA_FT[f.categoria]}</span>
        <span className={`status ${f.cadastroCompleto ? 'status-ok' : 'status-andamento'}`}>Cadastro {f.cadastroCompleto ? 'completo' : 'incompleto'}</span>
        <span className={`status ${op.classe}`}>{op.rotulo}{f.operacional === 'bloqueado' && f.bloqueadoAte ? ` até ${dataBrFt(f.bloqueadoAte)}` : ''}</span>
      </div>

      <section className="painel-cartao" aria-labelledby="ficha-dados">
        <header className="painel-faixa"><h2 id="ficha-dados">Cadastro</h2></header>
        <div className="ft-central-corpo">
          <dl className="ft-central-dados">
            <div><dt>Nome fantasia</dt><dd>{f.nome}</dd></div>
            <div><dt>Categoria</dt><dd>{CATEGORIA_FT[f.categoria]}</dd></div>
            <div><dt>Responsável</dt><dd>{f.responsavel ?? 'Não informado'}</dd></div>
            <div><dt>WhatsApp</dt><dd>{telefoneFt(f.whatsapp)}</dd></div>
            {podeDocumento && <div><dt>Endereço</dt><dd>{f.endereco ?? 'Não informado'}</dd></div>}
            <div><dt>Veículo</dt><dd>{veiculo || 'Não informado'}{f.placa ? ` · placa ${f.placa}` : ''}</dd></div>
            <div className="ft-dado-largo"><dt>Descrição</dt><dd>{f.descricao}</dd></div>
            {f.cardapioUrl && <div><dt>Cardápio</dt><dd><a href={f.cardapioUrl} target="_blank" rel="noopener noreferrer">Abrir cardápio</a></dd></div>}
            <div><dt>Regulamento</dt><dd>{f.regulamentoAceitoEm ? `Aceito em ${dataHoraBrFt(f.regulamentoAceitoEm)}` : 'Aceite não registrado'}</dd></div>
            <div><dt>Última atualização</dt><dd>{dataHoraBrFt(f.atualizadoEm)}</dd></div>
          </dl>
        </div>
      </section>

      <section className="painel-cartao" aria-labelledby="ficha-doc">
        <header className="painel-faixa"><h2 id="ficha-doc">Documentação</h2></header>
        <div className="ft-central-corpo">
          {!f.temDocumento && <p className="perfis-vazio">Documento de identificação ainda não enviado.</p>}
          {f.temDocumento && !podeDocumento && <p className="perfis-vazio">Documento enviado. Sua conta não tem permissão para consultá-lo.</p>}
          {f.temDocumento && podeDocumento && (
            <div className="doc-acoes">
              {ehPdf(f.documentoTipo) || ehPdf(f.documentoNome) ? (
                <BotaoVisualizarDocumento doc={{ url: `${urlDoc}?modo=visualizar`, urlDownload: urlDoc, nome: f.documentoNome ?? 'Documento do responsável', categoria: 'Documento de identificação', permitirImpressao: false }} />
              ) : (
                <a className="dv-abrir" href={`${urlDoc}?modo=visualizar`} target="_blank" rel="noopener noreferrer">{ICONES_DOC.olho}<span>Visualizar imagem</span></a>
              )}
              <a className="doc-acao" href={urlDoc}>{ICONES_DOC.baixar}Baixar</a>
              <span className="ft-doc-nome">{f.documentoNome}</span>
            </div>
          )}
        </div>
      </section>

      <section className="painel-cartao" aria-labelledby="ficha-restricoes">
        <header className="painel-faixa"><h2 id="ficha-restricoes">Faltas e restrições</h2></header>
        <div className="ft-central-corpo">
          <dl className="ft-central-dados">
            <div><dt>Faltas registradas</dt><dd>{f.faltasRegistradas}</dd></div>
            <div><dt>Falta aguardando a próxima</dt><dd>{f.faltasPendentes > 0 ? 'Sim (a próxima gera bloqueio)' : 'Não'}</dd></div>
            <div><dt>Bloqueios já aplicados</dt><dd>{f.bloqueiosAplicados}</dd></div>
            <div><dt>Bloqueio atual</dt><dd>{f.operacional === 'bloqueado' && f.bloqueadoAte ? `Até ${dataBrFt(f.bloqueadoAte)}` : 'Nenhum'}</dd></div>
          </dl>
        </div>
      </section>

      {f.filaAtiva.length > 0 && (
        <section className="painel-cartao" aria-labelledby="ficha-fila">
          <header className="painel-faixa"><h2 id="ficha-fila">Na fila de espera</h2></header>
          <div className="ft-central-corpo">
            <ul className="ft-central-lista">
              {f.filaAtiva.map((q, i) => (
                <li key={i}>
                  <a href={`/admin/food-truck?mes=${q.data.slice(0, 7)}&data=${q.data}#dia-ft`}><strong>{dataBrFt(q.data)}</strong></a>
                  <span>{CATEGORIA_FT[q.categoria]}{q.protocolo ? ` · ${q.protocolo}` : ''}</span>
                  <span className="ft-vaga-situacao">{SITUACAO_FILA[q.estado] ?? q.estado}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="painel-cartao" aria-labelledby="ficha-visitas">
        <header className="painel-faixa">
          <h2 id="ficha-visitas">Histórico de visitas</h2>
          <span className="painel-faixa-acao">{f.visitasRealizadas} realizadas</span>
        </header>
        {f.visitas.length === 0 ? <p className="perfis-vazio">Nenhuma visita agendada até agora.</p> : (
          <table className="painel-tabela">
            <thead><tr><th scope="col">Data</th><th scope="col">Categoria</th><th scope="col">Situação</th><th scope="col">Solicitada em</th></tr></thead>
            <tbody>
              {f.visitas.map((v) => (
                <tr key={v.id}>
                  <td data-rotulo="Data"><a href={`/admin/food-truck?mes=${v.data.slice(0, 7)}&data=${v.data}&visita=${v.id}#detalhe`}><strong>{dataBrFt(v.data)}</strong></a></td>
                  <td data-rotulo="Categoria">{CATEGORIA_FT[v.categoria]}</td>
                  <td data-rotulo="Situação">{SITUACAO_VISITA_FT[v.estado] ?? v.estado}</td>
                  <td data-rotulo="Solicitada em">{dataHoraBrFt(v.solicitadoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
