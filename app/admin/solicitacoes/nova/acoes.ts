'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { solicitarAutorizacaoMudanca, type CondicaoMudanca } from '@/src/servicos/servico';
import { enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { registrarSaidaPelaAdministracao } from '@/src/painel/saida';

/** Registra uma autorização de mudança em nome do solicitante. O solicitante confirma o e-mail e envia os documentos como no site. */
export async function novaSolicitacaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const t = (k: string) => String(fd.get(k) ?? '');
  let protocolo: string;
  try {
    protocolo = await solicitarAutorizacaoMudanca(obterPool(), ctx.organizacaoId, {
      nome: t('nome'), email: t('email'), telefone: t('telefone'), unidade: t('unidade'),
      dataPrevista: t('dataPrevista'), cpf: t('cpf'), condicao: t('condicao') as CondicaoMudanca,
    }, async (email, codigo) => {
      await enviarEmail({
        para: email,
        assunto: 'Código para confirmar seu pedido de mudança',
        texto: `A administração registrou um pedido de autorização de mudança em seu nome. Seu código é ${codigo}. Ele vale por 15 minutos. Use-o em Serviços online para confirmar o e-mail e enviar os documentos. Se você não reconhece este pedido, ignore este e-mail.`,
      });
    }, ctx.usuarioId);
  } catch (erro) {
    // Falha no envio do código desfaz o pedido inteiro (transação): nada fica registrado.
    const msg = erro instanceof ErroValidacao || erro instanceof ErroAutorizacao
      ? erro.message
      : 'Não foi possível enviar o código ao e-mail do solicitante. Nada foi registrado; confira o e-mail e tente novamente.';
    redirect(`/admin/solicitacoes/nova?erro=${encodeURIComponent(msg)}`);
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/solicitacoes?filtro=novas&q=${encodeURIComponent(protocolo)}&ok=${encodeURIComponent(`Solicitação ${protocolo} registrada. O código de confirmação foi enviado ao e-mail do solicitante.`)}`);
}

/** Comunicado de saída em nome da pessoa do vínculo escolhido. */
export async function novaSaidaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidade = String(fd.get('unidade') ?? '');
  let r: { id: string; protocolo: string };
  try {
    r = await registrarSaidaPelaAdministracao(obterPool(), ctx, { vinculoId: String(fd.get('vinculoId') ?? ''), dataSaida: String(fd.get('dataSaida') ?? '') });
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) redirect(`/admin/solicitacoes/nova?tipo=saida&unidade=${encodeURIComponent(unidade)}&erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/servicos/saida/${r.id}?ok=${encodeURIComponent(`Comunicado ${r.protocolo} registrado em nome do morador. Ele aguarda validação.`)}`);
}
