'use server';
import { redirect } from 'next/navigation';
import { confirmarContatoMudanca, decidirAutorizacaoMudanca, decidirComunicadoSaida } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { avisarSetor } from '@/src/seguranca/email';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/servicos?${tipo}=${encodeURIComponent(msg)}`);
}

async function decidir(fd: FormData, f: (ctx: { organizacaoId: string; usuarioId: string }) => Promise<void>, ok: string): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await f(ctx);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao decidir.');
  }
  voltar('ok', ok);
}

export async function decidirSaidaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id'));
  const decisao = fd.get('decisao') === 'validado' ? 'validado' : 'recusado';
  const motivo = String(fd.get('motivo') ?? '');
  return decidir(fd, (ctx) => decidirComunicadoSaida(obterPool(), ctx, id, decisao, motivo), 'Decisão registrada.');
}

export async function confirmarContatoAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id'));
  return decidir(
    fd,
    async (ctx) => {
      await confirmarContatoMudanca(obterPool(), ctx, id);
      await avisarSetor('MEUNIER_EMAIL_OBRAS', {
        assunto: 'Autorização de mudança pronta para aprovação digital',
        texto: `Há uma autorização de mudança aguardando aprovação do Setor de Obras. Acesse Serviços online no site para ver o pedido.`,
      });
    },
    'Contato confirmado. Os documentos já podem ser liberados.',
  );
}

export async function decidirMudancaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id'));
  const decisao = fd.get('decisao') === 'aprovada' ? 'aprovada' : 'recusada';
  const motivo = String(fd.get('motivo') ?? '');
  return decidir(fd, (ctx) => decidirAutorizacaoMudanca(obterPool(), ctx, id, decisao, motivo), 'Decisão registrada.');
}
