'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { decidirCadastro, type Envio } from '@/src/servicos/food_truck_aprovacao';
import { enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const UUID = /^[0-9a-f-]{36}$/i;

/** O aviso por e-mail não impede a decisão: se o envio falhar, a decisão continua registrada. */
const enviarAviso: Envio = async (a) => {
  try { await enviarEmail(a); } catch { /* sem canal configurado */ }
};

export async function decidirCadastroAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const usuarioId = String(fd.get('usuarioId') ?? '');
  const decisao = fd.get('decisao') === 'aprovar' ? 'aprovar' : 'correcao';
  const caminho = UUID.test(usuarioId) ? `/admin/food-truck/fornecedores/${usuarioId}` : '/admin/food-truck/fornecedores';
  try {
    if (!UUID.test(usuarioId)) throw new ErroValidacao('Fornecedor inválido.');
    await decidirCadastro(obterPool(), ctx, { usuarioId, decisao, motivo: String(fd.get('motivo') ?? '') }, enviarAviso);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${caminho}?erro=${encodeURIComponent(erro.message)}#ficha-analise`);
    throw erro;
  }
  revalidatePath(caminho);
  redirect(`${caminho}?ok=${encodeURIComponent(decisao === 'aprovar' ? 'Cadastro aprovado. O fornecedor foi avisado.' : 'Correção solicitada. O fornecedor foi avisado.')}#ficha-analise`);
}
