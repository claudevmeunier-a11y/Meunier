'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { decidirComunicadoSaida } from '@/src/servicos/servico';
import { definirResponsavelSaida, registrarObservacaoSaida } from '@/src/painel/saida';
import type { Contexto } from '@/src/autorizacao/permissoes';

async function executar(id: string, f: (ctx: Contexto) => Promise<void>, ok: string): Promise<never> {
  const { ctx } = await exigirAdministracao();
  const caminho = `/admin/servicos/saida/${encodeURIComponent(id)}`;
  try {
    await f(ctx);
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin', 'layout');
  redirect(`${caminho}?ok=${encodeURIComponent(ok)}`);
}

export async function responsavelSaidaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  const modo = fd.get('modo') === 'atribuir' ? 'atribuir' : 'assumir';
  await executar(id, (ctx) => definirResponsavelSaida(obterPool(), ctx, id, modo, String(fd.get('usuarioId') ?? '')), modo === 'assumir' ? 'Você assumiu o atendimento.' : 'Responsável atribuído.');
}

export async function observacaoSaidaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executar(id, (ctx) => registrarObservacaoSaida(obterPool(), ctx, id, { interna: String(fd.get('interna') ?? ''), publica: String(fd.get('publica') ?? '') }), 'Observação registrada.');
}

/** Mesma regra de Serviços online: validar encerra o vínculo de ocupação na data de saída. */
export async function decidirSaidaDetalheAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  const decisao = fd.get('decisao') === 'validado' ? 'validado' : 'recusado';
  await executar(id, (ctx) => decidirComunicadoSaida(obterPool(), ctx, id, decisao, String(fd.get('motivo') ?? '')), decisao === 'validado' ? 'Saída validada.' : 'Comunicado recusado.');
}
