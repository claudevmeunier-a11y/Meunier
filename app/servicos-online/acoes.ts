'use server';
import { anexarDocumentoMudanca, confirmarEmailMudanca, solicitarAutorizacaoMudanca } from '@/src/servicos/servico';
import { avisarSetor, enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';

export type EstadoMudanca = { erro?: string; protocolo?: string; email?: string; confirmado?: boolean };

export async function confirmarCodigoAcao(_anterior: EstadoMudanca, fd: FormData): Promise<EstadoMudanca> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Serviço indisponível no momento.' };
  const protocolo = String(fd.get('protocolo') ?? '');
  const email = String(fd.get('email') ?? '');
  try {
    await confirmarEmailMudanca(obterPool(), organizacaoId, protocolo, email, String(fd.get('codigo') ?? ''));
    return { protocolo, email, confirmado: true };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível confirmar.', protocolo, email };
  }
}

export async function solicitarMudancaAcao(_anterior: EstadoMudanca, fd: FormData): Promise<EstadoMudanca> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Serviço indisponível no momento.' };
  try {
    const protocolo = await solicitarAutorizacaoMudanca(obterPool(), organizacaoId, {
      nome: String(fd.get('nome') ?? ''),
      email: String(fd.get('email') ?? ''),
      telefone: String(fd.get('telefone') ?? ''),
      unidade: String(fd.get('unidade') ?? ''),
      dataPrevista: String(fd.get('dataPrevista') ?? ''),
      cpf: String(fd.get('cpf') ?? ''),
      condicao: String(fd.get('condicao') ?? '') as 'proprietario' | 'inquilino' | 'morador',
    }, async (email, codigo) => {
      await enviarEmail({
        para: email,
        assunto: 'Código para confirmar seu pedido de mudança',
        texto: `Seu código é ${codigo}. Ele vale por 15 minutos. Se você não fez este pedido, ignore este e-mail.`,
      });
    });
    await avisarSetor('MEUNIER_EMAIL_ADMIN', {
      assunto: 'Novo pedido de autorização de mudança',
      texto: `Protocolo ${protocolo}. Há um novo pedido de autorização de mudança aguardando análise. ${
        process.env.MEUNIER_URL_PUBLICA
          ? `Acesse: ${process.env.MEUNIER_URL_PUBLICA.replace(/\/$/, '')}/admin/servicos`
          : 'Acesse Serviços online no painel administrativo.'
      }`,
    });
    return { protocolo, email: String(fd.get('email') ?? '') };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível enviar.' };
  }
}

export type EstadoDocumento = { erro?: string; ok?: string };

export async function anexarDocumentoAcao(_anterior: EstadoDocumento, fd: FormData): Promise<EstadoDocumento> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Serviço indisponível no momento.' };
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: 'Escolha um arquivo.' };
  try {
    await anexarDocumentoMudanca(obterPool(), organizacaoId, {
      protocolo: String(fd.get('protocolo') ?? ''),
      email: String(fd.get('email') ?? ''),
      tipo: String(fd.get('tipo') ?? ''),
      nome: arquivo.name,
      dados: Buffer.from(await arquivo.arrayBuffer()),
    });
    return { ok: 'Documento recebido. A administração vai analisar.' };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível anexar o documento.' };
  }
}
