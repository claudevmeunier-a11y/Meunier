'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { capturarNotas } from '@/src/fiscal/captura';

const aviso = (chave: 'ok' | 'erro', texto: string) =>
  redirect(`/admin/notas-fiscais?${chave}=${encodeURIComponent(texto)}`);

export async function buscarNotasAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  let mensagem: string;
  try {
    const r = await capturarNotas(obterPool(), ctx, { comRepasse: true });
    const partes = [`${r.mensagensVistas} mensagens conferidas`];
    if (r.documentosNovos) partes.push(`${r.documentosNovos} documentos novos`);
    if (r.documentosRelidos) partes.push(`${r.documentosRelidos} já guardados`);
    if (r.comPendencia) partes.push(`${r.comPendencia} a conferir`);
    if (r.falhas.length) partes.push(`${r.falhas.length} não deu para ler`);
    mensagem = `${partes.join(', ')}.`;
    if (r.documentosNovos === 0 && r.mensagensVistas === 0) {
      mensagem = 'Nenhuma mensagem com anexo nas pastas de notas e boletos.';
    }
  } catch (e) {
    console.error('Captura de notas não concluída', e);
    const detalhe = e instanceof Error && /Credenciais do Zoho/.test(e.message)
      ? 'A ligação com o e-mail ainda não foi configurada.'
      : 'Não foi possível ler a caixa agora.';
    aviso('erro', `${detalhe} Nada foi alterado.`);
    return;
  }
  revalidatePath('/admin/notas-fiscais');
  aviso('ok', mensagem);
}
