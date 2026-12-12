'use server';
import { redirect } from 'next/navigation';
import { concluirCadastroCandidato, iniciarCadastroCandidato } from '@/src/identidade/cadastro_candidato';
import { ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { enviarEmail } from '@/src/seguranca/email';

export type EstadoCadastro = { erro?: string; aviso?: string; email?: string };

function organizacao(): string | null {
  return process.env.MEUNIER_ORG_ID ?? null;
}

/** Passo 1: envia o código por e-mail. A resposta é a mesma para qualquer e-mail (não revela contas existentes). */
export async function pedirCodigoAcao(_anterior: EstadoCadastro, dados: FormData): Promise<EstadoCadastro> {
  const orgId = organizacao();
  const email = String(dados.get('email') ?? '').trim().toLowerCase();
  if (!orgId) return { erro: 'Cadastro indisponível no momento.' };
  try {
    await iniciarCadastroCandidato(obterPool(), orgId, email, (codigo) =>
      enviarEmail({
        para: email,
        assunto: 'Código para criar sua conta',
        texto: `Seu código de confirmação é ${codigo}. Ele vale por 15 minutos.`,
      }),
    );
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível enviar o código.' };
  }
  return { email, aviso: 'Se o e-mail ainda não tiver conta, enviamos um código. Digite-o abaixo.' };
}

/** Passo 2: confere o código e cria a conta com senha. */
export async function concluirCadastroAcao(_anterior: EstadoCadastro, dados: FormData): Promise<EstadoCadastro> {
  const orgId = organizacao();
  if (!orgId) return { erro: 'Cadastro indisponível no momento.' };
  const email = String(dados.get('email') ?? '');
  try {
    await concluirCadastroCandidato(obterPool(), orgId, {
      email,
      codigo: String(dados.get('codigo') ?? ''),
      nome: String(dados.get('nome') ?? ''),
      senha: String(dados.get('senha') ?? ''),
    });
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message, email };
    throw erro;
  }
  redirect('/acompanhamento?cadastrado=1');
}
