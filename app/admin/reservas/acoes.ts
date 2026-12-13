'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { criarEspaco, decidirReserva } from '@/src/reservas/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/reservas';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function criarEspacoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const num = (v: FormDataEntryValue | null) => (String(v ?? '').trim() === '' ? null : Number(v));
  try {
    await criarEspaco(obterPool(), ctx, {
      nome: String(fd.get('nome') ?? ''),
      descricao: String(fd.get('descricao') ?? ''),
      aprovacao: fd.get('aprovacao') === 'automatica' ? 'automatica' : 'aprovacao',
      capacidade: num(fd.get('capacidade')),
      duracaoMinutos: Number(fd.get('duracaoMinutos') ?? 60),
      mobiliado: fd.get('mobiliado') === 'sim',
      funcionamentoInicio: Number(fd.get('funcionamentoInicio') ?? 8),
      funcionamentoFim: Number(fd.get('funcionamentoFim') ?? 22),
    });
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
