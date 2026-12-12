'use server';
import { redirect } from 'next/navigation';
import { verificarPosse, type DecisaoPosse } from '@/src/servicos/posse';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { enviarEmail } from '@/src/seguranca/email';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/posse?${tipo}=${encodeURIComponent(msg)}`);
}

export async function verificarPosseAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const decisao: DecisaoPosse = fd.get('decisao') === 'reprovada' ? 'reprovada' : 'aceita';
  try {
    await verificarPosse(
      obterPool(),
      ctx,
      {
        autorizacaoId: String(fd.get('id')),
        decisao,
        motivo: String(fd.get('motivo') ?? ''),
        observacao: String(fd.get('observacao') ?? ''),
      },
      enviarEmail,
    );
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao registrar a verificação.');
  }
  voltar('ok', decisao === 'aceita' ? 'Posse verificada.' : 'Reprovação registrada e solicitante avisado por e-mail, se o envio estiver configurado.');
}
