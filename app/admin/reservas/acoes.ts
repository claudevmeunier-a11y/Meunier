'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { atualizarEspaco, criarEspaco, decidirReserva } from '@/src/reservas/servico';
import { salvarRegrasEspaco } from '@/src/reservas/regras';
import { salvarFotoEspaco } from '@/src/reservas/foto';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/reservas';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

const num = (v: FormDataEntryValue | null) => (String(v ?? '').trim() === '' ? null : Number(v));

function lerEspaco(fd: FormData) {
  return {
    nome: String(fd.get('nome') ?? ''),
    descricao: String(fd.get('descricao') ?? ''),
    aprovacao: (fd.get('aprovacao') === 'automatica' ? 'automatica' : 'aprovacao') as 'automatica' | 'aprovacao',
    capacidade: num(fd.get('capacidade')),
    duracaoMinutos: Number(fd.get('duracaoMinutos') ?? 60),
    mobiliado: fd.get('mobiliado') === 'sim',
    funcionamentoInicio: Number(fd.get('funcionamentoInicio') ?? 8),
    funcionamentoFim: Number(fd.get('funcionamentoFim') ?? 22),
    preco: num(fd.get('preco')),
  };
}

export async function criarEspacoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await criarEspaco(obterPool(), ctx, lerEspaco(fd));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Espaço cadastrado.');
}

export async function decidirReservaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await decidirReserva(obterPool(), ctx, String(fd.get('id') ?? ''), fd.get('decisao') === 'aprovar');
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', fd.get('decisao') === 'aprovar' ? 'Reserva aprovada.' : 'Reserva recusada.');
}

export async function atualizarEspacoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await atualizarEspaco(obterPool(), ctx, String(fd.get('id') ?? ''), lerEspaco(fd));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Espaço atualizado.');
}

export async function enviarRegrasAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  try {
    if (!(arquivo instanceof File) || arquivo.size === 0) throw new ErroValidacao('Escolha o arquivo PDF das regras de uso');
    const dados = Buffer.from(await arquivo.arrayBuffer());
    await salvarRegrasEspaco(obterPool(), ctx, String(fd.get('id') ?? ''), arquivo.name, dados);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Regras de uso anexadas.');
}

export async function enviarFotoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const foto = fd.get('foto');
  try {
    if (!(foto instanceof File) || foto.size === 0) throw new ErroValidacao('Escolha a foto da área');
    const dados = Buffer.from(await foto.arrayBuffer());
    await salvarFotoEspaco(obterPool(), ctx, String(fd.get('id') ?? ''), dados);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Foto anexada.');
}
