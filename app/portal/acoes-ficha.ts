'use server';
import { redirect } from 'next/navigation';
import { solicitarItemFicha, solicitarSaidaItemFicha } from '@/src/cadastro/ficha';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { TIPOS_PORTAL, lerPessoaFicha } from '@/src/site/tipos-pessoa';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/portal/unidade?${tipo}=${encodeURIComponent(msg)}`);
}

export async function solicitarItemAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/unidade');
  const unidadeId = String(fd.get('unidadeId'));
  let msg = 'Pedido enviado. A administração vai validar.';
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    const { categoria, dados } = lerPessoaFicha(fd, TIPOS_PORTAL);
    await solicitarItemFicha(obterPool(), sessao.ctx, unidadeId, categoria, dados);
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao enviar.';
  }
  voltar(tipo, msg);
}

export async function solicitarSaidaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/unidade');
  let msg = 'Pedido de saída enviado. A administração vai validar.';
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    await solicitarSaidaItemFicha(obterPool(), sessao.ctx, String(fd.get('itemId')));
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao enviar.';
  }
  voltar(tipo, msg);
}
