'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelarInscricaoAdmin, encerrarFilaAdmin } from '@/src/servicos/food_truck_automacao';
import { salvarConfigFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import type { CategoriaFoodTruck } from '@/src/servicos/food_truck';

const CAMINHO = '/admin/food-truck/fila';

const CAMINHO_PARAMETROS = '/admin/food-truck/parametrizacao';

function voltar(tipo: 'ok' | 'erro', msg: string, caminho = CAMINHO): never {
  redirect(`${caminho}?${tipo}=${encodeURIComponent(msg)}`);
}

async function executar(acao: () => Promise<string>, caminho = CAMINHO): Promise<never> {
  let aviso: string;
  try {
    aviso = await acao();
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message, caminho);
    throw erro;
  }
  revalidatePath(caminho);
  voltar('ok', aviso, caminho);
}

export async function salvarConfigFilaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const maximo = String(fd.get('maxPorFila') ?? '').trim();
  const horario = String(fd.get('horarioLimite') ?? '').trim();
  await executar(async () => {
    await salvarConfigFilaAdmin(obterPool(), ctx, {
      ativa: fd.get('ativa') === 'on',
      maxPorFila: maximo === '' ? null : Number(maximo),
      prazoMinutos: Number(fd.get('prazoMinutos')),
      antecedenciaHoras: Number(fd.get('antecedenciaHoras')),
      horarioLimite: horario === '' ? null : horario,
      canalEmail: fd.get('canalEmail') === 'on',
    });
    return 'Parâmetros da fila salvos.';
  }, CAMINHO_PARAMETROS);
}

export async function encerrarFilaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(async () => {
    const quantidade = await encerrarFilaAdmin(obterPool(), ctx, {
      data: String(fd.get('data') ?? ''),
      categoria: String(fd.get('categoria') ?? '') as CategoriaFoodTruck,
      justificativa: String(fd.get('justificativa') ?? ''),
    });
    return `Fila encerrada. ${quantidade} ${quantidade === 1 ? 'inscrição encerrada' : 'inscrições encerradas'}.`;
  });
}

export async function cancelarInscricaoFilaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(async () => {
    await cancelarInscricaoAdmin(obterPool(), ctx, { filaId: String(fd.get('id') ?? ''), justificativa: String(fd.get('justificativa') ?? '') }, async () => {});
    return 'Inscrição cancelada pela administração.';
  });
}
