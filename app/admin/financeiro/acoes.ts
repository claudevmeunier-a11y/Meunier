'use server';
import { redirect } from 'next/navigation';
import { linhasDoPdf } from '@/src/financeiro/extracao';
import { interpretarDemonstrativo } from '@/src/financeiro/importacao';
import { publicarDemonstrativo, registrarDemonstrativo } from '@/src/financeiro/servico';
import { obterPool } from '@/src/nucleo/pool';
import { tipoDocumentoReal } from '@/src/servicos/servico';
import { exigirAdministracao } from '@/src/site/sessao';

const LIMITE_BYTES = 20 * 1024 * 1024;

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/financeiro?${tipo}=${encodeURIComponent(msg)}`);
}

/** Lê o PDF do demonstrativo da administradora e guarda o mês como rascunho. */
export async function enviarDemonstrativoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar('erro', 'Escolha o PDF do demonstrativo.');
  if (arquivo.size > LIMITE_BYTES) voltar('erro', 'O arquivo passa de 20 MB.');
  const dados = Buffer.from(await arquivo.arrayBuffer());
  if (tipoDocumentoReal(dados) !== 'application/pdf') voltar('erro', 'Envie o demonstrativo em PDF.');
  let competencia: string;
  try {
    const lido = interpretarDemonstrativo(await linhasDoPdf(dados));
    competencia = lido.competencia;
    await registrarDemonstrativo(obterPool(), ctx, lido.competencia, lido.dados);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao ler o demonstrativo.');
  }
  voltar('ok', `Demonstrativo de ${competencia.split('-').reverse().join('/')} lido e guardado como rascunho. Confira os valores e publique.`);
}

/** Libera o mês para os moradores (Diretoria). */
export async function publicarDemonstrativoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const competencia = String(fd.get('competencia') ?? '');
  try {
    await publicarDemonstrativo(obterPool(), ctx, competencia);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao publicar o mês.');
  }
  voltar('ok', `${competencia.split('-').reverse().join('/')} publicado. Os moradores já veem este mês no portal.`);
}
