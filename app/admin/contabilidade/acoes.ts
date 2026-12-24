'use server';
import { redirect } from 'next/navigation';
import { importarDemonstrativo, instalarPlanoContabil } from '@/src/contabilidade/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string, mes?: string): never {
  const destino = mes ? `/admin/contabilidade?mes=${mes}&` : '/admin/contabilidade?';
  redirect(`${destino}${tipo}=${encodeURIComponent(msg)}`);
}

/** Instala o plano de contas na organização. Exige contabilidade.lancar, conferido no serviço. */
export async function instalarPlanoAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  let contas: number;
  try {
    contas = await instalarPlanoContabil(obterPool(), ctx);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao instalar o plano de contas.');
  }
  voltar('ok', `Plano de contas instalado: ${contas} contas.`);
}

/** Escritura uma competência a partir do demonstrativo já publicado. */
export async function importarDemonstrativoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const competencia = String(fd.get('competencia') ?? '');
  if (!/^\d{4}-\d{2}$/.test(competencia)) voltar('erro', 'Escolha a competência.');
  let resultado: Awaited<ReturnType<typeof importarDemonstrativo>>;
  try {
    resultado = await importarDemonstrativo(obterPool(), ctx, competencia);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao escriturar a competência.', competencia);
  }
  if (resultado.jaImportada) voltar('ok', `${competencia} já estava escriturada.`, competencia);
  const pendencia = resultado.semDestino.length > 0 ? ` ${resultado.semDestino.length} conta(s) sem destino foram para "A classificar".` : '';
  voltar('ok', `${competencia} escriturada: ${resultado.lancamentos} lançamento(s).${pendencia}`, competencia);
}
