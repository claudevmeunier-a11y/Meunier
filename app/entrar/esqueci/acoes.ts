'use server';
import { solicitarRedefinicao } from '@/src/identidade/redefinicao';
import { enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';
import { urlPublica as urlDoSite } from '@/src/site/url_publica';

export type EstadoEsqueci = { enviado?: boolean; erro?: string };

/** Sempre responde "enviado", para não revelar quais e-mails existem. */
export async function esqueciAcao(_anterior: EstadoEsqueci, dados: FormData): Promise<EstadoEsqueci> {
  const email = String(dados.get('email') ?? '');
  const urlPublica = urlDoSite();
  try {
    await solicitarRedefinicao(
      obterPool(),
      email,
      ({ para, link }) =>
        enviarEmail({
          para,
          assunto: 'Redefinição de senha · Golden Park',
          texto: `Recebemos um pedido para redefinir sua senha. Use o link abaixo em até 1 hora:\n\n${link}\n\nSe não foi você, ignore esta mensagem.`,
        }),
      urlPublica,
    );
  } catch {
    return { erro: 'Não foi possível enviar o e-mail agora. Tente novamente mais tarde ou procure a administração.' };
  }
  return { enviado: true };
}
