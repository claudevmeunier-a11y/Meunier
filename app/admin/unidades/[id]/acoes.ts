'use server';
import { redirect } from 'next/navigation';
import { decidirItemFicha, incluirItemFicha, outrasUnidadesDoCpf } from '@/src/cadastro/ficha';
import { atualizarUnidade } from '@/src/cadastro/historico_unidade';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { TIPOS_ADMIN, lerPessoaFicha } from '@/src/site/tipos-pessoa';

function voltar(unidadeId: string, tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/unidades/${unidadeId}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function incluirFichaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidadeId = String(fd.get('unidadeId'));
  let msg = 'Pessoa incluída. Outra pessoa da administração precisa validar.';
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    const { categoria, dados } = lerPessoaFicha(fd, [...TIPOS_ADMIN, 'inquilino']);
    await incluirItemFicha(obterPool(), ctx, unidadeId, categoria, dados);
    if (categoria === 'morador') {
      const cpf = String(fd.get('cpf') ?? '').replace(/\D/g, '');
      const outras = await outrasUnidadesDoCpf(obterPool(), ctx, cpf, unidadeId);
      if (outras.length) msg += ` Aviso: este CPF já é morador em outra unidade (${outras.join(', ')}).`;
    }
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

export async function atualizarUnidadeAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidadeId = String(fd.get('unidadeId'));
  const destino = `/admin/unidades/${unidadeId}`;
  let mensagem: string;
  try {
    const mudancas = await atualizarUnidade(obterPool(), ctx, unidadeId, {
      numero: fd.get('numero'),
      logradouro: fd.get('logradouro'),
      cep: fd.get('cep'),
      empreendimento: fd.get('empreendimento'),
      situacao: fd.get('situacao'),
    });
    mensagem = `ok=${encodeURIComponent(mudancas.length ? 'Dados atualizados e registrados no histórico.' : 'Nenhuma alteração.')}`;
  } catch (erro) {
    mensagem = `erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao atualizar.')}`;
  }
  redirect(`${destino}?${mensagem}`);
}
