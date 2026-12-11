'use server';
import { redirect } from 'next/navigation';
import { criarUnidade, encerrarVinculo, vincularPessoa } from '@/src/cadastro/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/unidades?${tipo}=${encodeURIComponent(msg)}`);
}

const campo = (fd: FormData, nome: string) => String(fd.get(nome) ?? '');

export async function criarUnidadeAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await criarUnidade(obterPool(), ctx, {
      identificador: campo(fd, 'identificador'),
      tipo: 'casa',
      agrupamento: campo(fd, 'agrupamento'),
      numero: campo(fd, 'numero'),
      logradouro: campo(fd, 'logradouro'),
      complemento: campo(fd, 'complemento'),
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao cadastrar.');
  }
  voltar('ok', 'Unidade cadastrada.');
}

const UUID = /^[0-9a-f-]{36}$/i;

export async function abrirUnidadeAcao(fd: FormData): Promise<void> {
  await exigirAdministracao();
  const id = campo(fd, 'unidadeId');
  if (!UUID.test(id)) voltar('erro', 'Escolha uma unidade válida.');
  redirect(`/admin/unidades/${id}`);
}

export async function vincularAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await vincularPessoa(obterPool(), ctx, { unidadeId: campo(fd, 'unidadeId'), email: campo(fd, 'email'), tipo: campo(fd, 'tipo') });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao vincular.');
  }
  voltar('ok', 'Vínculo criado.');
}

export async function encerrarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await encerrarVinculo(obterPool(), ctx, campo(fd, 'vinculoId'));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao encerrar.');
  }
  voltar('ok', 'Vínculo encerrado. O histórico foi mantido.');
}
