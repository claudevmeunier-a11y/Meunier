'use server';
import { redirect } from 'next/navigation';
import { decidirItemFicha, incluirItemFicha } from '@/src/cadastro/ficha';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { lerCamposFicha } from '@/src/site/campos-ficha';

function voltar(unidadeId: string, tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/unidades/${unidadeId}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function incluirFichaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidadeId = String(fd.get('unidadeId'));
  const { categoria, dados } = lerCamposFicha(fd);
  let msg = 'Item incluído. Outra pessoa da administração precisa validar.';
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    await incluirItemFicha(obterPool(), ctx, unidadeId, categoria, dados);
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao incluir.';
  }
  voltar(unidadeId, tipo, msg);
}

export async function decidirFichaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidadeId = String(fd.get('unidadeId'));
  let msg = 'Decisão registrada.';
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    await decidirItemFicha(obterPool(), ctx, String(fd.get('itemId')), fd.get('acao') === 'encerrar' ? 'encerrar' : 'incluir');
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao decidir.';
  }
  voltar(unidadeId, tipo, msg);
}
