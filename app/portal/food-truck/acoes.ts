'use server';
import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { agendarFoodTruck, CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { criarEventoDiaInteiro, AGENDA_ASSOCIACAO_ID } from '@/src/servicos/agenda_google';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/portal/food-truck?${tipo}=${encodeURIComponent(msg)}`);
}

export async function agendarAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck');
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
    await agendarFoodTruck(pool, sessao.ctx.organizacaoId, {
      data: String(fd.get('data') ?? ''),
      categoria: String(fd.get('categoria') ?? '') as CategoriaFoodTruck,
      nome: String(fd.get('nome') ?? ''),
      agendadoPor: sessao.ctx.usuarioId,
      criarEvento: ({ titulo, data }) => criarEventoDiaInteiro({ calendarId: AGENDA_ASSOCIACAO_ID, titulo, data }),
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível agendar.');
  }
  voltar('ok', 'Visita agendada. Ela já aparece na agenda da associação.');
}
