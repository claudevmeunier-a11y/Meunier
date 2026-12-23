'use server';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { criarVagaFixa, definirConfirmacaoEmailVagaFixa, encerrarVagaFixa } from '@/src/servicos/food_truck_vagas_fixas';
import { hojeSaoPaulo } from '@/src/painel/datas';
import type { CategoriaFoodTruck } from '@/src/servicos/food_truck';

const CAMINHO = '/admin/food-truck/vagas-fixas';

async function executar(acao: () => Promise<string>): Promise<never> {
  let aviso: string;
  try {
    aviso = await acao();
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent(aviso)}`);
}

export async function criarVagaFixaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(async () => {
    await criarVagaFixa(obterPool(), ctx, {
      usuarioId: String(fd.get('usuario') ?? ''),
      diaSemana: Number(fd.get('dia')),
      categoria: String(fd.get('categoria') ?? '') as CategoriaFoodTruck,
      frequenciaSemanas: Number(fd.get('frequencia') ?? 1),
      dataReferencia: String(fd.get('referencia') ?? ''),
      horaInicio: String(fd.get('inicio') ?? ''),
      horaFim: String(fd.get('fim') ?? ''),
      confirmacaoEmail: fd.get('confirmacao_email') === 'on',
    }, hojeSaoPaulo());
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail, String(fd.get('usuario') ?? ''));
    return 'Vaga fixa criada. O sistema gera apenas datas válidas e com capacidade.';
  });
}

export async function confirmacaoEmailVagaFixaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(async () => {
    const ativa = fd.get('ativa') === '1';
    await definirConfirmacaoEmailVagaFixa(obterPool(), ctx, String(fd.get('id') ?? ''), ativa, hojeSaoPaulo());
    return ativa ? 'Confirmação por e-mail ligada para esta vaga fixa.' : 'Confirmação por e-mail desligada para esta vaga fixa.';
  });
}

export async function encerrarVagaFixaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(async () => {
    await encerrarVagaFixa(obterPool(), ctx, String(fd.get('id') ?? ''));
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail);
    return 'Vaga fixa encerrada. As visitas já marcadas continuam na agenda.';
  });
}
