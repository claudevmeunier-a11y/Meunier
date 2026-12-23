'use server';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { trocarSenha } from '@/src/identidade/servico';
import { salvarApelido } from '@/src/identidade/nomes';
import { removerFotoPerfil, salvarFotoPerfil } from '@/src/identidade/foto_perfil';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutenticacao, ErroValidacao } from '@/src/nucleo/erros';
import { NOME_COOKIE, sessaoBase } from '@/src/site/sessao';

const CAMINHO = '/meu-perfil';
/** Telas de ficha de cadastro que podem receber de volta o resultado da foto (lista fechada). */
const DESTINOS_FOTO = ['/meu-perfil', '/portal/food-truck/ficha', '/portal/restaurante/ficha'];
const destinoFoto = (fd: FormData) => { const v = String(fd.get('voltar') ?? ''); return DESTINOS_FOTO.includes(v) ? v : CAMINHO; };

/** Liga ou desliga o aviso de aniversário enviado aos moradores da unidade. */
export async function salvarAvisoAniversarioAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const ligado = fd.get('avisos') === 'sim';
  await obterPool().query('UPDATE identidade.usuarios SET avisos_aniversario = $2 WHERE id = $1', [sessao.ctx.usuarioId, ligado]);
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Preferência salva.')}`);
}

/** Grava como a pessoa quer ser chamada. Vale para qualquer perfil. */
export async function salvarApelidoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  try {
    await salvarApelido(obterPool(), sessao.ctx.usuarioId, String(fd.get('apelido') ?? ''));
  } catch (erro) {
    if (erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Apelido salvo.')}`);
}

/** Troca a senha de quem está logado (qualquer perfil). Encerra as sessões e volta ao login. */
export async function trocarSenhaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const senhaAtual = String(fd.get('senhaAtual') ?? '');
  const novaSenha = String(fd.get('novaSenha') ?? '');
  const confirmacao = String(fd.get('confirmacao') ?? '');
  if (novaSenha.length < 8) redirect(`${CAMINHO}?erro=${encodeURIComponent('A senha deve ter pelo menos 8 caracteres.')}`);
  if (novaSenha !== confirmacao) redirect(`${CAMINHO}?erro=${encodeURIComponent('A confirmação não confere com a nova senha.')}`);
  try {
    await trocarSenha(obterPool(), sessao.ctx.usuarioId, { senhaAtual, novaSenha });
  } catch (erro) {
    if (erro instanceof ErroAutenticacao || erro instanceof ErroValidacao) {
      redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    }
    throw erro;
  }
  (await cookies()).delete(NOME_COOKIE);
  redirect('/entrar?senha=trocada');
}

/** Envia ou troca a foto do perfil. */
export async function salvarFotoPerfilAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const foto = fd.get('foto');
  try {
    if (!(foto instanceof File) || foto.size === 0) throw new ErroValidacao('Escolha a foto do perfil');
    await salvarFotoPerfil(obterPool(), sessao.ctx, Buffer.from(await foto.arrayBuffer()));
    await tentarNotificacoesFoodTruck(obterPool(), sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  } catch (erro) {
    if (erro instanceof ErroValidacao) redirect(`${destinoFoto(fd)}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  redirect(`${destinoFoto(fd)}?ok=${encodeURIComponent('Foto do perfil salva.')}`);
}

/** Remove a foto do perfil. */
export async function removerFotoPerfilAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  await removerFotoPerfil(obterPool(), sessao.ctx);
  await tentarNotificacoesFoodTruck(obterPool(), sessao.ctx.organizacaoId, enviarEmail, sessao.ctx.usuarioId);
  redirect(`${destinoFoto(fd)}?ok=${encodeURIComponent('Foto do perfil removida.')}`);
}
