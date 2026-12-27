import Link from 'next/link';
import { notFound } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { fichaFornecedorAdmin } from '@/src/servicos/food_truck_fornecedores';
import { parametrosFoodTruck } from '@/src/servicos/food_truck_parametros';
import { cancelaVisitasMarcadas, mesesDeBloqueio } from '@/src/servicos/food_truck_faltas';
import { FORMAS_PAGAMENTO, TIPOS_VEICULO, rotulosTiposAlimento, partesEndereco } from '@/src/servicos/food_truck_ficha';
import { CampoCep } from '@/src/site/campo-cep';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';
import { ICONES_DOC } from '@/src/site/icones_documento';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { ROTULO_SITUACAO_CADASTRO } from '@/src/servicos/food_truck_aprovacao';
import { MODALIDADES_FOOD_TRUCK, lerModalidadeFornecedor } from '@/src/servicos/food_truck_modalidade';
import { anularPunicaoAcao, enviarPrimeiroAcessoAcao, definirModalidadeAcao, decidirCadastroAcao, editarFichaAdminAcao, excluirFornecedorAcao, removerFotoFornecedorAcao, salvarFotoFornecedorAcao, salvarEmailFornecedorAcao } from '../acoes';
import { EditorFotoPerfil } from '@/src/site/editor-foto-perfil';
import { fornecedoresComFoto } from '@/src/servicos/food_truck_central';
import { pessoaParaEdicao } from '@/src/identidade/gestao_usuarios';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { FormularioSenha } from '@/app/admin/usuarios/[participacao]/formulario-senha';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { CATEGORIA_FT, OPERACIONAL_FT, SITUACAO_VISITA_FT, dataBrFt, dataHoraBrFt, telefoneFt } from '@/src/site/admin/rotulos_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ficha do fornecedor · Food Truck · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;
const SITUACAO_FILA: Record<string, string> = { aguardando: 'Aguardando vaga', convocada: 'Convocada · aguardando confirmação' };

export default async function Pagina({ params, searchParams }: { params: Promise<{ usuarioId: string }>; searchParams: Promise<{ ok?: string; erro?: string; editar?: string; editarEmail?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const { usuarioId } = await params;
  const sp = await searchParams;
  const { ok, erro } = sp;
  if (!UUID.test(usuarioId)) notFound();
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const f = await fichaFornecedorAdmin(pool, ctx, usuarioId, hoje);
  if (!f) notFound();
  const modalidade = await lerModalidadeFornecedor(pool, ctx, usuarioId);
  const parametros = await parametrosFoodTruck(pool, ctx.organizacaoId);
  const podeDocumento = permissoes.has('food_truck.documentos');
  const temFoto = (await fornecedoresComFoto(pool, ctx, [usuarioId])).has(usuarioId);
  const urlDoc = `/admin/food-truck/documento/${f.usuarioId}`;
  const op = OPERACIONAL_FT[f.operacional];
  // Acesso (e-mail de login e senha temporária): mesmas regras de Perfis e acessos, validadas no servidor.
  const participacaoId = await comOrganizacao(pool, ctx.organizacaoId, async (c) =>
    ((await c.query('SELECT id FROM identidade.participacoes WHERE usuario_id = $1 AND excluido_em IS NULL', [usuarioId])).rows[0]?.id as string | undefined) ?? null);
  let acesso: Awaited<ReturnType<typeof pessoaParaEdicao>> = null;
  // Fichas vindas do grupo de WhatsApp ficaram com endereço provisório: sem e-mail verdadeiro, nenhum convite chega.
  if (participacaoId) {
    try { acesso = await pessoaParaEdicao(pool, ctx, participacaoId); } catch (e) { if (!(e instanceof ErroAutorizacao)) throw e; }
  }
  const semEmail = Boolean(acesso && (acesso.email.endsWith('.invalid') || acesso.email.startsWith('pendente.')));
  const emailProvisorio = !f.email || f.email.startsWith('pendente.') || f.email.endsWith('.invalid') || f.email.endsWith('@invalido.local');

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>{f.nome}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fornecedores" />
      <p><Link className="ft-voltar-texto" href="/admin/food-truck/fornecedores">‹ Todos os fornecedores</Link></p>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <div className="ft-ficha-identidade">
        <EditorFotoPerfil
          modoFoodTruck
          fotoUrl={temFoto ? `/admin/food-truck/foto/${usuarioId}?v=${Date.now()}` : null}
          iniciais={f.nome.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?'}
          voltar={`/admin/food-truck/fornecedores/${usuarioId}`}
          salvar={salvarFotoFornecedorAcao.bind(null, usuarioId)}
          remover={removerFotoFornecedorAcao.bind(null, usuarioId)}
        />
        <div className="ft-ficha-identidade-dados">
          <strong className="ft-ficha-identidade-nome">{f.nome}</strong>
          <span>{CATEGORIA_FT[f.categoria]}{f.responsavel ? ` · ${f.responsavel}` : ''}</span>
          <small>Para trocar, recortar ou remover a foto, toque no lápis. Fica na auditoria.</small>
        </div>
      </div>
      <div className="ft-ficha-selos">
        <span className={`status ${f.situacaoCadastro === 'aprovado' ? 'status-ok' : f.situacaoCadastro === 'correcao' ? 'status-pendencia' : 'status-andamento'}`}>{ROTULO_SITUACAO_CADASTRO[f.situacaoCadastro]}</span>
        <span className="status status-info">{CATEGORIA_FT[f.categoria]}</span>
        <span className={`status ${f.cadastroCompleto ? 'status-ok' : 'status-andamento'}`}>Cadastro {f.cadastroCompleto ? 'completo' : 'incompleto'}</span>
        {!f.ativo && <span className="status status-pendencia" title="Sem agendamento nos últimos 90 dias. Volta a ativo ao agendar.">Inativo</span>}
        <span className={`status ${op.classe}`}>{op.rotulo}{f.operacional === 'bloqueado' && f.bloqueadoAte ? ` até ${dataBrFt(f.bloqueadoAte)}` : ''}</span>
      </div>

      <section className="painel-cartao" id="ficha-analise" aria-labelledby="ficha-analise-t">
        <header className="painel-faixa"><h2 id="ficha-analise-t">Análise do cadastro</h2></header>
        <div className="ft-central-corpo">
          <dl className="ft-central-dados">
            <div><dt>Situação</dt><dd>{ROTULO_SITUACAO_CADASTRO[f.situacaoCadastro]}</dd></div>
            {f.analisadoEm && <div><dt>Última análise</dt><dd>{dataHoraBrFt(f.analisadoEm)}</dd></div>}
            {f.situacaoCadastro === 'correcao' && f.motivoCorrecao && <div className="ft-dado-largo"><dt>Correção solicitada</dt><dd>{f.motivoCorrecao}</dd></div>}
          </dl>
          {f.situacaoCadastro !== 'aprovado' && !f.cadastroCompleto && <p className="ft-param-nota">O cadastro está incompleto. Para aprovar, o fornecedor precisa enviar responsável, CPF, endereço, placa e documento.</p>}
          <div className="ft-central-acoes">
            {f.situacaoCadastro !== 'aprovado' && f.cadastroCompleto && (
              <form action={decidirCadastroAcao}>
                <input type="hidden" name="usuarioId" value={f.usuarioId} />
                <input type="hidden" name="decisao" value="aprovar" />
                <BotaoConfirmar className="botao" mensagem={`Aprovar o cadastro de ${f.nome}? O fornecedor poderá agendar visitas.`}>Aprovar cadastro</BotaoConfirmar>
              </form>
            )}
            <details className="ft-fila-cancelar ft-solicitar-correcao">
              <summary>Solicitar correções</summary>
              <form action={decidirCadastroAcao}>
                <input type="hidden" name="usuarioId" value={f.usuarioId} />
                <input type="hidden" name="decisao" value="correcao" />
                <label>O que precisa ser corrigido<textarea name="motivo" required minLength={10} maxLength={500} rows={3} /></label>
                <button className="botao botao-perigo" type="submit">Enviar solicitação</button>
              </form>
            </details>
          </div>
          {f.situacaoCadastro === 'aprovado' && <p className="ft-param-nota">Ao solicitar correções, o fornecedor deixa de poder agendar até enviar o cadastro corrigido e ele ser aprovado. Visitas já marcadas não são canceladas.</p>}
        </div>
      </section>

      <section className="painel-cartao" aria-labelledby="ficha-dados">
        <header className="painel-faixa"><h2 id="ficha-dados">Cadastro</h2></header>
        <div className="ft-central-corpo">
          <dl className="ft-central-dados">
            {/* Mesma ordem e mesmos títulos da ficha do fornecedor (portal); depois, os dados só da administração. */}
            <div><dt>Nome do Food Truck</dt><dd>{f.nome}</dd></div>
            <div className="ft-dado-largo"><dt>E-mail (login do fornecedor)</dt><dd>
              {!emailProvisorio && f.email ? <a href={`mailto:${f.email}`}>{f.email}</a> : 'Sem e-mail real informado'}
              <details className="ft-editar-admin" id="editar-email" open={Boolean(erro && sp.editarEmail)}>
                <summary>Editar e-mail</summary>
                <form action={salvarEmailFornecedorAcao} className="ft-editar-admin-form">
                  <input type="hidden" name="usuarioId" value={usuarioId} />
                  <label className="ft-editar-largo">Novo e-mail de acesso<input name="email" type="email" required maxLength={200} autoComplete="off" defaultValue={emailProvisorio ? '' : f.email ?? ''} placeholder="Informe o e-mail do fornecedor" /></label>
                  <p className="ft-editar-largo"><small>Confira o endereço informado pelo fornecedor. Ele será usado para entrar no portal com a senha atual. Se alterado, as sessões e links de redefinição anteriores serão encerrados.</small></p>
                  <BotaoConfirmar className="botao" mensagem="Confirma alterar o e-mail de acesso deste fornecedor?">Salvar e-mail</BotaoConfirmar>
                </form>
              </details>
            </dd></div>
            <div><dt>Categoria</dt><dd>{CATEGORIA_FT[f.categoria]}</dd></div>
            <div><dt>Número de telefone (WhatsApp)</dt><dd>{telefoneFt(f.whatsapp)}</dd></div>
            <div className="ft-dado-largo"><dt>Tipos de comida</dt><dd>{rotulosTiposAlimento(f.tiposAlimento)}</dd></div>
            <div><dt>Cardápio</dt><dd>{f.cardapioUrl || f.cardapioPdfUrl ? <>{f.cardapioUrl && <a href={f.cardapioUrl} target="_blank" rel="noopener noreferrer">Abrir link</a>}{f.cardapioUrl && f.cardapioPdfUrl && ' · '}{f.cardapioPdfUrl && <a href={f.cardapioPdfUrl} target="_blank" rel="noopener noreferrer">Abrir PDF</a>}</> : '—'}</dd></div>
            <div><dt>Responsável</dt><dd>{f.responsavel ?? '—'}</dd></div>
            {podeDocumento && <div className="ft-dado-largo"><dt>Endereço</dt><dd>{f.endereco ? f.endereco.split(' | ').join(', ') : '—'}</dd></div>}
            <div><dt>Tipo de veículo</dt><dd>{f.veiculo.tipo ? TIPOS_VEICULO[f.veiculo.tipo as keyof typeof TIPOS_VEICULO] ?? f.veiculo.tipo : '—'}</dd></div>
            <div><dt>Marca e modelo</dt><dd>{f.veiculo.marca && f.veiculo.modelo ? `${f.veiculo.marca} ${f.veiculo.modelo}` : '—'}</dd></div>
            <div><dt>Cor do veículo</dt><dd>{f.veiculo.cor || '—'}</dd></div>
            <div><dt>Placa do veículo</dt><dd>{f.placa || '—'}</dd></div>
            {podeDocumento && <div><dt>Documento</dt><dd>{f.documentoNome ? <a href="#ficha-documento">{f.documentoNome}</a> : 'não anexado'}</dd></div>}
            <div><dt>Início do atendimento</dt><dd>{f.horario?.inicio ?? `${String(parametros.horaInicio).padStart(2, '0')}:00`}</dd></div>
            <div><dt>Término do atendimento</dt><dd>{f.horario?.fim ?? `${String(parametros.horaFim).padStart(2, '0')}:00`}</dd></div>
            <div><dt>Instagram</dt><dd>{f.comercial.instagram ? <a href={`https://instagram.com/${f.comercial.instagram}`} target="_blank" rel="noopener noreferrer">@{f.comercial.instagram}</a> : '—'}</dd></div>
            <div><dt>Autoriza divulgar WhatsApp na agenda</dt><dd>{f.comercial.whatsappDivulgacao ? 'Sim' : 'Não'}</dd></div>
            <div className="ft-dado-largo"><dt>Formas de pagamento</dt><dd>{f.comercial.formasPagamento.length ? f.comercial.formasPagamento.map((k) => FORMAS_PAGAMENTO[k as keyof typeof FORMAS_PAGAMENTO] ?? k).join(', ') : '—'}</dd></div>
            <div className="ft-dado-largo ft-dado-separador"><dt>Dados da administração</dt><dd /></div>
            <div><dt>Modalidade de agendamento</dt><dd>{MODALIDADES_FOOD_TRUCK[modalidade]}</dd></div>
            <div className="ft-dado-largo"><dt>Descrição</dt><dd>{f.descricao}</dd></div>
            <div><dt>Aceita encomendas antecipadas</dt><dd>{simNaoTexto(f.comercial.aceitaEncomendas)}</dd></div>
            {f.comercial.observacaoComercial && <div className="ft-dado-largo"><dt>Observação sobre encomendas</dt><dd>{f.comercial.observacaoComercial}</dd></div>}
            <div><dt>Regulamento</dt><dd>{f.regulamentoAceitoEm ? `Aceito em ${dataHoraBrFt(f.regulamentoAceitoEm)}` : 'Aceite não registrado'}{f.regulamentoPendente ? ' · falta aceitar a versão atual' : ''}</dd></div>
            <div><dt>Última atualização</dt><dd>{dataHoraBrFt(f.atualizadoEm)}</dd></div>
          </dl>
          <details className="ft-editar-admin" id="modalidade">
            <summary>Editar modalidade de agendamento</summary>
            <form action={definirModalidadeAcao} className="ft-editar-admin-form">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <label>Modalidade<select name="modalidade" defaultValue={modalidade}>
                {Object.entries(MODALIDADES_FOOD_TRUCK).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
              </select></label>
              <p className="ft-param-nota">Salvar não cria nem cancela visitas. Regras fixas incompatíveis deixam de gerar novas datas; a administração define o agendamento em Vagas fixas.</p>
              <button className="botao" type="submit">Salvar modalidade</button>
            </form>
          </details>
          <details className="ft-editar-admin" id="editar-ficha" open={Boolean(erro && sp.editar)}>
            <summary>Editar ficha a pedido do fornecedor</summary>
            <form action={editarFichaAdminAcao} className="ft-editar-admin-form">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <label>Nome fantasia<input name="nome" required maxLength={200} defaultValue={f.nome} /></label>
              <label>Categoria
                <select name="tipoComida" defaultValue={f.categoria}>
                  <option value="salgado">Salgado</option><option value="doce">Doce</option><option value="livre">Diversos</option>
                </select>
              </label>
              <label>Responsável<input name="responsavelNome" maxLength={200} defaultValue={f.responsavel ?? ''} /></label>
              <label>WhatsApp (com DDD)<input name="whatsapp" type="tel" required maxLength={20} defaultValue={f.whatsapp} /></label>
              {podeDocumento && (() => {
                const end = partesEndereco(f.endereco ?? undefined);
                return (
                  <>
                    <input type="hidden" name="enderecoPartes" value="1" />
                    <label>CEP<CampoCep /></label>
                    <label className="ft-editar-largo-2">Rua<input name="rua" maxLength={150} defaultValue={end.rua} /></label>
                    <label>Número<input name="numero" maxLength={20} defaultValue={end.numero} /></label>
                    <label>Bairro<input name="bairro" maxLength={100} defaultValue={end.bairro} /></label>
                    <label className="ft-editar-largo-2">Cidade<input name="cidade" maxLength={100} defaultValue={end.cidade} /></label>
                  </>
                );
              })()}
              {podeDocumento && <label>CPF (deixe vazio para manter)<input name="cpf" inputMode="numeric" maxLength={14} autoComplete="off" /></label>}
              <label>Tipo de veículo
                <select name="tipoVeiculo" defaultValue={f.veiculo.tipo ?? ''}>
                  <option value="">Não informado</option>
                  {Object.entries(TIPOS_VEICULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>Marca<input name="marcaVeiculo" maxLength={60} defaultValue={f.veiculo.marca ?? ''} /></label>
              <label>Modelo<input name="modeloVeiculo" maxLength={60} defaultValue={f.veiculo.modelo ?? ''} /></label>
              <label>Cor<input name="corVeiculo" maxLength={30} defaultValue={f.veiculo.cor ?? ''} /></label>
              <label>Placa<input name="placa" maxLength={8} defaultValue={f.placa ?? ''} /></label>
              <label>Início do atendimento<input name="horaInicio" type="time" step={900} defaultValue={f.horario?.inicio ?? ''} /></label>
              <label>Término do atendimento<input name="horaFim" type="time" step={900} defaultValue={f.horario?.fim ?? ''} /></label>
              <label className="ft-editar-largo">Descrição<textarea name="descricao" required maxLength={500} rows={2} defaultValue={f.descricao} /></label>
              <label className="ft-editar-largo">Link do cardápio (https://)<input name="cardapioUrl" type="url" maxLength={500} defaultValue={f.cardapioUrl ?? ''} /></label>
              <fieldset className="ft-editar-largo ft-editar-admin-form ft-editar-grupo">
                <legend>Divulgação na Agenda Oficial</legend>
                <input type="hidden" name="especialidade" value={f.comercial.especialidade ?? ''} />
                <label>Instagram<input name="instagram" maxLength={60} placeholder="@meufoodtruck" defaultValue={f.comercial.instagram ? `@${f.comercial.instagram}` : ''} /></label>
                <label>Aceita encomendas antecipadas?
                  <select name="aceitaEncomendas" defaultValue={simNaoValor(f.comercial.aceitaEncomendas)}>
                    <option value="">Não divulgar</option><option value="sim">Sim</option><option value="nao">Não</option>
                  </select>
                </label>
                <div className="ft-editar-largo">Formas de pagamento
                  <div className="ft-divulgacao-opcoes">
                    {(Object.keys(FORMAS_PAGAMENTO) as Array<keyof typeof FORMAS_PAGAMENTO>).map((k) => (
                      <label key={k} className="ft-editar-check"><input type="checkbox" name="formasPagamento" value={k} defaultChecked={f.comercial.formasPagamento.includes(k)} /> {FORMAS_PAGAMENTO[k]}</label>
                    ))}
                  </div>
                </div>
                <label className="ft-editar-largo">Observação sobre encomendas<input name="observacaoComercial" maxLength={200} defaultValue={f.comercial.observacaoComercial ?? ''} /></label>
                <label className="ft-editar-largo ft-editar-check"><input type="checkbox" name="whatsappDivulgacao" defaultChecked={f.comercial.whatsappDivulgacao} /> Fornecedor autoriza divulgar o WhatsApp na Agenda Oficial</label>
              </fieldset>
              <p className="ft-editar-largo"><small>A alteração fica registrada na auditoria em nome da sua conta. Não muda a análise do cadastro nem o aceite das Regras de uso. O documento de identificação continua sendo enviado pelo fornecedor.</small></p>
              <button className="botao" type="submit">Salvar alterações</button>
            </form>
          </details>
        </div>
      </section>

      <section className="painel-cartao" id="ficha-documento" aria-labelledby="ficha-doc">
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
            <div><dt>Se houver nova falta</dt><dd>{`${mesesDeBloqueio(f.bloqueiosAplicados, parametros)} ${mesesDeBloqueio(f.bloqueiosAplicados, parametros) === 1 ? 'mês' : 'meses'} de bloqueio${cancelaVisitasMarcadas(f.bloqueiosAplicados, parametros) ? ', com cancelamento das visitas do período' : ', mantendo as visitas marcadas'}`}</dd></div>
            <div><dt>Bloqueios já aplicados</dt><dd>{f.bloqueiosAplicados}</dd></div>
            <div><dt>Bloqueio atual</dt><dd>{f.operacional === 'bloqueado' && f.bloqueadoAte ? `Até ${dataBrFt(f.bloqueadoAte)}` : 'Nenhum'}</dd></div>
          </dl>
          {(f.bloqueiosAplicados > 0 || (f.operacional === 'bloqueado' && f.bloqueadoAte)) && (
            <form action={anularPunicaoAcao} className="ft-editar-admin-form">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <p className="ft-param-nota">
                A falta continua no histórico, porque foi o que aconteceu. O que se anula é a pena: o bloqueio sai e esta
                falta deixa de contar para a severidade da próxima. Visitas que o bloqueio tenha cancelado não voltam
                sozinhas, porque a vaga pode já ter sido ocupada. Use para a emergência real; o motivo fica na auditoria.
              </p>
              <label>Motivo da anulação<textarea name="motivo" required minLength={10} maxLength={500} rows={3} /></label>
              <BotaoConfirmar className="botao botao-secundario"
                mensagem={`Anular a punição de ${f.nome}? O bloqueio será removido e a falta deixará de contar para a próxima. Esta ação fica registrada na auditoria.`}
              >Anular punição</BotaoConfirmar>
            </form>
          )}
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

      {acesso && (
        <section className="painel-cartao" aria-labelledby="ficha-acesso">
          <header className="painel-faixa"><h2 id="ficha-acesso">Acesso ao portal</h2></header>
          <div className="perfis-corpo">
            <p className="ft-param-nota">O endereço de login pode ser alterado na seção Cadastro, em <a href="#editar-email">Editar e-mail</a>.</p>

            <h3 className="ft-acesso-sub">Link de primeiro acesso</h3>
            <form action={enviarPrimeiroAcessoAcao} className="ft-editar-admin-form">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <p className="ft-param-nota">
                O fornecedor recebe um link para criar a própria senha, válido por 72 horas e de uso único. Nenhuma senha
                vai por e-mail. Depois de entrar, ele completa a ficha e aceita as Regras de uso; a aprovação continua sendo sua.
                {semEmail && ' Como ele ainda está sem e-mail, informe abaixo o endereço que ele passou.'}
              </p>
              <label>E-mail informado pelo fornecedor{semEmail ? '' : ' (deixe em branco para usar o atual)'}
                <input name="email" type="email" maxLength={200} autoComplete="off" required={semEmail}
                  placeholder={semEmail ? 'exemplo@provedor.com' : acesso.email} />
              </label>
              <button className="botao" type="submit">Enviar link de primeiro acesso</button>
            </form>

            <h3 className="ft-acesso-sub">Senha temporária</h3>
            <p className="ft-param-nota">Alternativa para quem não tem e-mail em uso: a senha aparece uma vez e é você quem a repassa.</p>
            <FormularioSenha participacao={acesso.participacaoId} nome={acesso.nome} />
          </div>
        </section>
      )}
      {f.visitas.length === 0 && (
        <section className="painel-cartao" aria-labelledby="ficha-excluir">
          <header className="painel-faixa"><h2 id="ficha-excluir">Excluir fornecedor</h2></header>
          <div className="perfis-corpo">
            <p><small>Disponível só para fornecedor sem histórico. A ficha é apagada e o acesso ao portal deixa de valer.</small></p>
            <form action={excluirFornecedorAcao} id="form-excluir-fornecedor">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <BotaoConfirmar className="botao botao-perigo" mensagem={`Excluir ${f.nome}? Esta ação não pode ser desfeita.`}>Excluir fornecedor</BotaoConfirmar>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}

function simNaoTexto(v: boolean | null): string { return v === true ? 'Sim' : v === false ? 'Não' : 'Não informado'; }
function simNaoValor(v: boolean | null): string { return v === true ? 'sim' : v === false ? 'nao' : ''; }
