'use server';
import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { agendarFoodTruck, minhasVisitas, CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { aceitarConvocacao, cancelarVisita, entrarNaFila, recusarConvocacao, type Envio } from '@/src/servicos/food_truck_automacao';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { desistirDaFila, minhasInscricoesFila } from '@/src/servicos/food_truck_fila';
import { lerFicha, salvarFicha, salvarHorarioFicha, removerDocumentoFicha, montarEndereco, validarComercial, type FichaFoodTruck } from '@/src/servicos/food_truck_ficha';
import { excluirEventoAgenda, AGENDA_ASSOCIACAO_ID } from '@/src/servicos/agenda_google';
import { publicarVisitaFoodTruck } from '@/src/servicos/publicacao_agenda/visita';
import { aceitarRegulamentoFoodTruck, registrarCienciaDoAgendamento } from '@/src/servicos/regulamentos';
import { ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { MODELOS_VEICULO } from './veiculos';

const CAMINHO = '/portal/food-truck';

/** Publica a visita na Agenda Oficial com o modelo padronizado do Food Truck (mesmo modelo em todos os fluxos). */
async function publicarVisita(ficha: FichaFoodTruck, data: string, usuarioId: string, organizacaoId: string): Promise<string> {
  return publicarVisitaFoodTruck(obterPool(), organizacaoId, { ficha, data, usuarioId });
}

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function salvarFichaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  const pool = obterPool();
  let atualizacao = false;
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    const arquivo = fd.get('documento');
    let documento: { nome: string; dados: Buffer } | undefined;
    if (arquivo instanceof File && arquivo.size > 0) {
      documento = { nome: arquivo.name, dados: Buffer.from(await arquivo.arrayBuffer()) };
    }
    atualizacao = Boolean(await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId));
    await salvarFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, {
      nome: String(fd.get('nome') ?? ''),
      tipoComida: String(fd.get('tipoComida') ?? ''),
      tiposAlimento: fd.getAll('tiposAlimento').map(String),
      tiposPrincipais: fd.getAll('tiposPrincipais').map(String),
      descricao: '',
      whatsapp: String(fd.get('whatsapp') ?? ''),
      cardapioUrl: String(fd.get('cardapioUrl') ?? ''),
      responsavelNome: String(fd.get('responsavelNome') ?? ''),
      cpf: String(fd.get('cpf') ?? ''),
      endereco: montarEndereco({
        rua: String(fd.get('rua') ?? ''),
        numero: String(fd.get('numero') ?? ''),
        bairro: String(fd.get('bairro') ?? ''),
        cidade: String(fd.get('cidade') ?? ''),
      }),
      placa: String(fd.get('placa') ?? ''),
      tipoVeiculo: String(fd.get('tipoVeiculo') ?? ''),
      ...veiculoDoFormulario(fd),
      corVeiculo: String(fd.get('corVeiculo') ?? ''),
      aceiteRegulamento: fd.get('aceiteRegulamento') === 'on',
      horario: fd.has('inicio') || fd.has('fim') ? { inicio: String(fd.get('inicio') ?? ''), fim: String(fd.get('fim') ?? '') } : undefined,
      removerDocumento: fd.get('removerDocumento') === 'on',
      removerCardapioPdf: fd.get('removerCardapioPdf') === 'on',
      cardapioPdf: await (async () => { const a = fd.get('cardapioPdf'); return a instanceof File && a.size > 0 ? { nome: a.name, dados: Buffer.from(await a.arrayBuffer()) } : undefined; })(),
      preservarEspecialidadeEntrega: true,
      preservarDescricaoEncomendas: true,
      somenteDocumentoPdf: true,
      comercial: validarComercial({
        instagram: String(fd.get('instagram') ?? ''),
        formasPagamento: fd.getAll('formasPagamento').map(String),
        whatsappDivulgacao: fd.get('whatsappDivulgacao') === 'on',
      }),
    }, documento);
    await tentarNotificacoesFoodTruck(pool, sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    redirect(`${CAMINHO}/ficha?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Não foi possível salvar a ficha.')}`);
  }
  // Primeiro envio: "Cadastro enviado". Alteração de uma ficha existente: "Cadastro atualizado".
  if (atualizacao) redirect(`${CAMINHO}/ficha?ok=${encodeURIComponent('Ficha atualizada, incluindo o horário de atendimento. O horário vale para novos agendamentos.')}`);
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Ficha salva. Agora escolha a data da visita.')}&enviado=1`);
}

export async function removerDocumentoFichaAcao(): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  try {
    await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    await removerDocumentoFicha(obterPool(), sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
    await tentarNotificacoesFoodTruck(obterPool(), sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível excluir o documento.');
  }
  voltar('ok', 'Documento excluído da ficha. Anexe outro para salvar.');
}

/** Aceite da versão atual do regulamento, depois que a Administração troca o PDF. */
export async function aceitarRegulamentoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  try {
    if (fd.get('aceite') !== 'on') throw new ErroValidacao('Marque que leu e concorda com as Regras de uso.');
    await aceitarRegulamentoFoodTruck(obterPool(), sessao.ctx, String(fd.get('versao') ?? ''));
    await tentarNotificacoesFoodTruck(obterPool(), sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível registrar o aceite.');
  }
  voltar('ok', 'Aceite das Regras de uso registrado.');
}

export async function agendarAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  const pool = obterPool();
  let agendaPendente = false;
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
    if (!ficha) throw new ErroValidacao('Preencha a ficha do Food Truck antes de escolher a data.');
    if (fd.get('cienteRegras') !== 'on') throw new ErroValidacao('Marque que leu e concorda com as Regras de uso.');
    await agendarFoodTruck(pool, sessao.ctx.organizacaoId, {
      data: String(fd.get('data') ?? ''),
      categoria: ficha.tipoComida as CategoriaFoodTruck,
      nome: ficha.nome,
      agendadoPor: sessao.ctx.usuarioId,
      criarEvento: ({ data }) => publicarVisita(ficha, data, sessao.ctx.usuarioId, sessao.ctx.organizacaoId).catch((e: unknown) => { agendaPendente = true; throw e; }),
    });
    // A ciência das regras é confirmada a cada agendamento; fica gravada na ficha.
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => registrarCienciaDoAgendamento(c, sessao.ctx.organizacaoId, sessao.ctx.usuarioId));
    await tentarNotificacoesFoodTruck(pool, sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível agendar.');
  }
  voltar('ok', agendaPendente ? 'Visita agendada. Ela aparecerá na agenda da associação mais tarde.' : 'Visita agendada. Ela já aparece na agenda da associação.');
}

/** A pessoa cancela somente a própria visita. A vaga é liberada e o evento sai da agenda. */
export async function cancelarVisitaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  const pool = obterPool();
  const { organizacaoId, usuarioId } = sessao.ctx;
  const id = String(fd.get('id') ?? '');
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  let aviso: string | null = null;
  try {
    await comOrganizacao(pool, organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    const visita = (await minhasVisitas(pool, organizacaoId, usuarioId, hoje)).find((v) => v.id === id);
    if (!visita) throw new ErroValidacao('Esta visita não pode ser cancelada');
    // O banco confere de novo que a visita é da própria pessoa antes de liberar a vaga.
    // O aviso da fila de espera ainda não tem canal de envio; por enquanto não é enviado.
    await cancelarVisita(pool, organizacaoId, id, usuarioId, new Date(), enviarAviso);
    await tentarNotificacoesFoodTruck(pool, organizacaoId, enviarEmail, usuarioId);
    if (visita.eventoId) {
      try {
        await excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId: visita.eventoId });
      } catch {
        aviso = 'Visita cancelada, mas o evento na agenda precisa ser removido pela administração.';
      }
    }
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao cancelar a visita.');
  }
  if (aviso) voltar('erro', aviso);
  voltar('ok', 'Visita cancelada.');
}

/** Marca e modelo: da lista quando escolhidos ali; digitados quando "outra" ou "outro". */
function veiculoDoFormulario(fd: FormData): { marcaVeiculo: string; modeloVeiculo: string } {
  const marca = String(fd.get('marca') ?? '');
  const modelo = String(fd.get('modelo') ?? '');
  const marcaDaLista = marca !== 'outra' && marca in MODELOS_VEICULO;
  const modeloDaLista = marcaDaLista && modelo !== 'outro' && MODELOS_VEICULO[marca].includes(modelo);
  if (marcaDaLista && modeloDaLista) return { marcaVeiculo: marca, modeloVeiculo: modelo };
  return {
    marcaVeiculo: marca === 'outra' ? String(fd.get('marcaOutra') ?? '') : marca,
    modeloVeiculo: String(fd.get('modeloOutro') ?? ''),
  };
}

/** Envia um aviso por e-mail. Falha de envio não desfaz a ação já salva. */
const enviarAviso: Envio = async (aviso) => {
  try {
    await enviarEmail({ para: aviso.para, assunto: aviso.assunto, texto: aviso.texto, html: aviso.html });
  } catch {
    // o aviso não é reenviado automaticamente
  }
};

/** Volta para a agenda, na data escolhida, com a mensagem de resultado. */
function voltarAgenda(data: string, tipo: 'ok' | 'erro', msg: string): never {
  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : '';
  redirect(`${CAMINHO}/agendar?data=${dataOk}&${tipo}=${encodeURIComponent(msg)}`);
}

/** Entra na fila de espera da categoria cadastrada, na data escolhida. */
export async function entrarFilaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/agendar`);
  const pool = obterPool();
  const data = String(fd.get('data') ?? '');
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
    if (!ficha) throw new ErroValidacao('Preencha a ficha do Food Truck antes de entrar na fila.');
    const inscricao = await entrarNaFila(pool, sessao.ctx.organizacaoId, {
      usuarioId: sessao.ctx.usuarioId,
      data,
      categoria: ficha.tipoComida as CategoriaFoodTruck,
    });
    voltarAgenda(data, 'ok', `Você entrou na fila de espera. Posição: ${inscricao.posicao}. Protocolo: ${inscricao.protocolo}.`);
  } catch (erro) {
    if (erro instanceof Error && 'digest' in erro) throw erro;
    voltarAgenda(data, 'erro', erro instanceof Error ? erro.message : 'Não foi possível entrar na fila.');
  }
}

/** Sai da fila de espera. Só a própria pessoa, e só enquanto aguarda. */
export async function sairDaFilaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/agendar`);
  const pool = obterPool();
  const data = String(fd.get('data') ?? '');
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    await desistirDaFila(pool, sessao.ctx.organizacaoId, String(fd.get('fila') ?? ''), sessao.ctx.usuarioId);
    voltarAgenda(data, 'ok', 'Você saiu da fila de espera.');
  } catch (erro) {
    if (erro instanceof Error && 'digest' in erro) throw erro;
    voltarAgenda(data, 'erro', erro instanceof Error ? erro.message : 'Não foi possível sair da fila.');
  }
}

/** A pessoa convocada confirma a vaga reservada: cria a visita com agenda. */
export async function confirmarVagaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/agendar`);
  const pool = obterPool();
  const data = String(fd.get('data') ?? '');
  let agendaPendente = false;
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
    if (!ficha) throw new ErroValidacao('Preencha a ficha do Food Truck antes de confirmar a vaga.');
    if (fd.get('cienteRegras') !== 'on') throw new ErroValidacao('Marque que leu e concorda com as Regras de uso.');
    const r = await aceitarConvocacao(pool, sessao.ctx.organizacaoId, String(fd.get('fila') ?? ''), sessao.ctx.usuarioId, new Date(), {
      nome: ficha.nome,
      criarEvento: ({ data: dataEvento }) => publicarVisita(ficha, dataEvento, sessao.ctx.usuarioId, sessao.ctx.organizacaoId).catch((e: unknown) => { agendaPendente = true; throw e; }),
    });
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => registrarCienciaDoAgendamento(c, sessao.ctx.organizacaoId, sessao.ctx.usuarioId));
    await tentarNotificacoesFoodTruck(pool, sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
    voltarAgenda(r.data, 'ok', agendaPendente ? 'Visita confirmada. Ela aparecerá na agenda da associação mais tarde.' : 'Visita confirmada. Ela já aparece na agenda da associação.');
  } catch (erro) {
    if (erro instanceof Error && 'digest' in erro) throw erro;
    voltarAgenda(data, 'erro', erro instanceof Error ? erro.message : 'Não foi possível confirmar a vaga.');
  }
}

/** A pessoa convocada recusa a vaga. A vaga passa para o próximo da fila. */
export async function recusarVagaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/agendar`);
  const pool = obterPool();
  const data = String(fd.get('data') ?? '');
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    await recusarConvocacao(pool, sessao.ctx.organizacaoId, String(fd.get('fila') ?? ''), sessao.ctx.usuarioId, new Date(), enviarAviso);
    voltarAgenda(data, 'ok', 'Você recusou a vaga.');
  } catch (erro) {
    if (erro instanceof Error && 'digest' in erro) throw erro;
    voltarAgenda(data, 'erro', erro instanceof Error ? erro.message : 'Não foi possível recusar a vaga.');
  }
}

/** O fornecedor define o próprio horário de atendimento (dentro da faixa da Parametrização). */
export async function salvarHorarioAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/ficha');
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    await salvarHorarioFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, String(fd.get('inicio') ?? ''), String(fd.get('fim') ?? ''));
    await tentarNotificacoesFoodTruck(pool, sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    redirect(`/portal/food-truck/ficha?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Não foi possível salvar o horário.')}`);
  }
  redirect(`/portal/food-truck/ficha?ok=${encodeURIComponent('Horário salvo. Ele vale para as próximas visitas que você agendar.')}`);
}
