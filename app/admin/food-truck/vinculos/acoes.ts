'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { vincularPedidoAFicha } from '@/src/servicos/food_truck_vinculo_cadastro';
import { enviarEmail } from '@/src/seguranca/email';
import { urlPublica } from '@/src/site/url_publica';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const UUID = /^[0-9a-f-]{36}$/i;
const CAMINHO = '/admin/food-truck/vinculos';

function textoPrimeiroAcesso(nome: string, link: string): string {
  return [
    `Olá! Localizamos o cadastro de ${nome} no Food Truck do Golden Park.`,
    '',
    'Seu e-mail agora está ligado a esse cadastro, com todo o histórico de visitas que você já tem conosco.',
    '',
    `Para criar sua senha de acesso, use o endereço abaixo. Ele vale por 72 horas e só pode ser usado uma vez:`,
    link,
    '',
    'Depois de entrar, confira sua ficha e as Regras de uso. Qualquer dúvida, é só responder esta mensagem.',
    '',
    'Associação Golden Park',
  ].join('\n');
}

/**
 * A Administração confirma que o pedido novo é de um fornecedor que já tem ficha.
 * O e-mail passa para a ficha existente e o fornecedor recebe o link de primeiro acesso.
 */
export async function vincularAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const novoUsuarioId = String(fd.get('novoUsuarioId') ?? '');
  const fichaUsuarioId = String(fd.get('fichaUsuarioId') ?? '');
  let nome: string;
  try {
    if (!UUID.test(novoUsuarioId) || !UUID.test(fichaUsuarioId)) throw new ErroValidacao('Escolha o pedido e a ficha.');
    const r = await vincularPedidoAFicha(obterPool(), ctx, { novoUsuarioId, fichaUsuarioId });
    nome = r.nome;
    // O aviso não desfaz o vínculo: se o envio falhar, a Administração reenvia pelo "Esqueci minha senha".
    try {
      await enviarEmail({
        para: r.email,
        assunto: 'Seu acesso ao Food Truck · Golden Park',
        texto: textoPrimeiroAcesso(r.nome, `${urlPublica()}/entrar/redefinir?token=${r.link}`),
      });
    } catch { /* sem canal configurado */ }
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath(CAMINHO);
  revalidatePath('/admin/food-truck/fornecedores');
  redirect(`${CAMINHO}?ok=${encodeURIComponent(`E-mail vinculado à ficha de ${nome}. O fornecedor recebeu o link para criar a senha.`)}`);
}
