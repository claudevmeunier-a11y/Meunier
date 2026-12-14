'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { registrarObservacao, resolverPendencia, solicitarComplementacao } from '@/src/painel/processo';
import type { Contexto } from '@/src/autorizacao/permissoes';

async function executar(id: string, f: (ctx: Contexto) => Promise<void>, ok: string): Promise<never> {
  const { ctx } = await exigirAdministracao();
  const caminho = `/admin/servicos/mudanca/${encodeURIComponent(id)}`;
  try {
    await f(ctx);
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin/painel');
  redirect(`${caminho}?ok=${encodeURIComponent(ok)}`);
}

export async function observacaoAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executar(id, (ctx) => registrarObservacao(obterPool(), ctx, id, { interna: String(fd.get('interna') ?? ''), publica: String(fd.get('publica') ?? '') }), 'Observação registrada.');
}

export async function complementacaoAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executar(id, (ctx) => solicitarComplementacao(obterPool(), ctx, id, String(fd.get('descricao') ?? '')), 'Complementação solicitada ao morador.');
}

export async function resolverPendenciaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executar(id, (ctx) => resolverPendencia(obterPool(), ctx, id, String(fd.get('pendenciaId') ?? '')), 'Complementação marcada como resolvida.');
}
