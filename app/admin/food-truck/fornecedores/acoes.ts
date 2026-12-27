'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { decidirCadastro, type Envio } from '@/src/servicos/food_truck_aprovacao';
import { cadastrarFornecedorAdmin, excluirFornecedorAdmin } from '@/src/servicos/food_truck_fornecedores';
import { editarFichaAdmin, montarEndereco, validarComercial } from '@/src/servicos/food_truck_ficha';
import { definirFotoFornecedorAdmin } from '@/src/servicos/food_truck_central';
import { definirModalidadeFornecedor } from '@/src/servicos/food_truck_modalidade';
import { anularPunicaoFoodTruck } from '@/src/servicos/food_truck_punicao';
import { definirEmailFornecedor, gerarLinkPrimeiroAcesso, textoPrimeiroAcesso } from '@/src/servicos/food_truck_primeiro_acesso';
import { urlPublica } from '@/src/site/url_publica';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const UUID = /^[0-9a-f-]{36}$/i;

/** O aviso por e-mail não impede a decisão: se o envio falhar, a decisão continua registrada. */
const enviarAviso: Envio = async (a) => {
  try { await enviarEmail(a); } catch { /* sem canal configurado */ }
};

export async function decidirCadastroAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const decisao = fd.get('decisao') === 'aprovar' ? 'aprovar' : 'correcao';
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await decidirCadastro(obterPool(), ctx, { usuarioId, decisao, motivo: String(fd.get('motivo') ?? ''), notificarPersistente: true }, enviarAviso);
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}#ficha-analise`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent(decisao === 'aprovar' ? 'Cadastro aprovado. Notificação registrada para o fornecedor.' : 'Correção solicitada. Notificação registrada para o fornecedor.')}#ficha-analise`);
}

export async function cadastrarFornecedorAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const campo = (n: string) => String(fd.get(n) ?? '');
  let id: string;
  try {
    id = await cadastrarFornecedorAdmin(obterPool(), ctx, {
      nome: campo('nome'), categoria: campo('categoria'), email: campo('email'),
      whatsapp: campo('whatsapp'), responsavel: campo('responsavel'), descricao: campo('descricao'),
    });
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, id);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`/admin/food-truck/fornecedores/novo?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin/food-truck/fornecedores');
  redirect(`/admin/food-truck/fornecedores/${id}?ok=${encodeURIComponent('Fornecedor cadastrado. Gere a senha temporária em "Acesso ao portal".')}`);
}

export async function excluirFornecedorAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await excluirFornecedorAdmin(obterPool(), ctx, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`/admin/food-truck/fornecedores/${UUID.test(usuarioId) ? usuarioId : ''}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin/food-truck/fornecedores');
  redirect(`/admin/food-truck/fornecedores?ok=${encodeURIComponent('Fornecedor excluído.')}`);
}

export async function editarFichaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const t = (n: string) => String(fd.get(n) ?? '');
  const caminho = `/admin/food-truck/fornecedores/${UUID.test(usuarioId) ? usuarioId : ''}`;
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await editarFichaAdmin(obterPool(), ctx, usuarioId, {
      nome: t('nome'), tipoComida: t('tipoComida'), descricao: t('descricao'), whatsapp: t('whatsapp'), cardapioUrl: t('cardapioUrl'),
      responsavelNome: t('responsavelNome'), endereco: enderecoDoFormulario(fd), placa: t('placa'),
      tipoVeiculo: t('tipoVeiculo'), marcaVeiculo: t('marcaVeiculo'), modeloVeiculo: t('modeloVeiculo'), corVeiculo: t('corVeiculo'),
      horaInicio: t('horaInicio'), horaFim: t('horaFim'), cpf: fd.has('cpf') ? t('cpf') : undefined,
      comercial: validarComercial({
        especialidade: t('especialidade'), instagram: t('instagram'), formasPagamento: fd.getAll('formasPagamento').map(String),
        aceitaEncomendas: t('aceitaEncomendas'), observacaoComercial: t('observacaoComercial'),
        whatsappDivulgacao: fd.get('whatsappDivulgacao') === 'on',
      }),
    });
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?editar=1&erro=${encodeURIComponent(erro.message)}#editar-ficha`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent('Ficha atualizada pela administração.')}`);
}

export async function fotoFornecedorAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const caminho = `/admin/food-truck/fornecedores/${UUID.test(usuarioId) ? usuarioId : ''}`;
  const remover = fd.get('remover') === '1';
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    const arquivo = fd.get('foto');
    const dados = remover ? null : arquivo instanceof File && arquivo.size > 0 ? Buffer.from(await arquivo.arrayBuffer()) : Buffer.alloc(0);
    await definirFotoFornecedorAdmin(obterPool(), ctx, usuarioId, dados);
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent(remover ? 'Foto removida.' : 'Foto do fornecedor atualizada.')}`);
}

/** Usado pelo editor de foto (recorte) na ficha: o id do fornecedor vem ligado à ação. */
export async function salvarFotoFornecedorAcao(usuarioId: string, fd: FormData): Promise<void> {
  const nova = new FormData();
  nova.set('usuarioId', usuarioId);
  const foto = fd.get('foto');
  if (foto) nova.set('foto', foto);
  await fotoFornecedorAcao(nova);
}

export async function removerFotoFornecedorAcao(usuarioId: string): Promise<void> {
  const nova = new FormData();
  nova.set('usuarioId', usuarioId);
  nova.set('remover', '1');
  await fotoFornecedorAcao(nova);
}

/** Endereço montado a partir de CEP/rua/número/bairro/cidade (mesmo formato da ficha do fornecedor). */
function enderecoDoFormulario(fd: FormData): string | undefined {
  if (!fd.has('enderecoPartes')) return undefined;
  const partes = { rua: String(fd.get('rua') ?? ''), numero: String(fd.get('numero') ?? ''), bairro: String(fd.get('bairro') ?? ''), cidade: String(fd.get('cidade') ?? '') };
  if (!Object.values(partes).some((v) => v.trim())) return '';
  if (!partes.rua.trim() || !partes.numero.trim() || !partes.bairro.trim() || !partes.cidade.trim()) throw new ErroValidacao('Endereço: informe rua, número, bairro e cidade.');
  return montarEndereco(partes);
}

export async function definirModalidadeAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await definirModalidadeFornecedor(obterPool(), ctx, usuarioId, String(fd.get('modalidade') ?? ''));
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}#modalidade`);
    throw erro;
  }
  revalidatePath(caminho);
  revalidatePath('/admin/food-truck/vagas-fixas');
  redirect(`${caminho}?ok=${encodeURIComponent('Modalidade atualizada. Nenhuma visita foi criada ou cancelada.')}#modalidade`);
}

/**
 * Anula a punição de falta de um fornecedor. A regra continua automática para todos;
 * esta é a exceção caso a caso, com motivo registrado em auditoria.
 */
export async function anularPunicaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  let nome: string;
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    ({ nome } = await anularPunicaoFoodTruck(obterPool(), ctx, { usuarioId, motivo: String(fd.get('motivo') ?? '') }));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}#ficha-restricoes`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent(`Punição anulada para ${nome}. O bloqueio foi removido e a falta deixa de contar para a próxima.`)}#ficha-restricoes`);
}

/** Altera apenas o e-mail de acesso, pela própria ficha, sem emitir convite ou senha nova. */
export async function salvarEmailFornecedorAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await definirEmailFornecedor(obterPool(), ctx, usuarioId, String(fd.get('email') ?? ''));
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, usuarioId);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?editarEmail=1&erro=${encodeURIComponent(erro.message)}#editar-email`);
    throw erro;
  }
  revalidatePath(caminho);
  revalidatePath('/admin/food-truck/fornecedores');
  redirect(`${caminho}?ok=${encodeURIComponent('E-mail de acesso atualizado. O fornecedor deve usar o novo endereço para entrar com a senha atual.')}#editar-email`);
}

/** Registra o e-mail que o fornecedor informou e, em seguida, manda o link de primeiro acesso. */
export async function enviarPrimeiroAcessoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const email = String(fd.get('email') ?? '').trim();
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  let destino: string;
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    if (email) await definirEmailFornecedor(obterPool(), ctx, usuarioId, email);
    const r = await gerarLinkPrimeiroAcesso(obterPool(), ctx, usuarioId);
    destino = r.email;
    await enviarEmail({
      para: r.email,
      assunto: 'Seu acesso ao Food Truck · Golden Park',
      texto: textoPrimeiroAcesso(r.nome, `${urlPublica()}/entrar/redefinir?token=${r.token}`),
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}#ficha-acesso`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent(`Link de primeiro acesso enviado para ${destino}. Vale 72 horas e só pode ser usado uma vez.`)}#ficha-acesso`);
}
