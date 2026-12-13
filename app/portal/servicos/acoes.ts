'use server';
import { redirect } from 'next/navigation';
import { registrarOcorrencia } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

const CAMINHO = '/portal/servicos';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function registrarAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}`);
  const arquivo = fd.get('anexo');
  let protocolo = '';
  try {
    const temAnexo = arquivo instanceof File && arquivo.size > 0;
    const r = await registrarOcorrencia(obterPool(), sessao.ctx, {
      tipo: String(fd.get('tipo') ?? ''),
      categoria: String(fd.get('categoria') ?? ''),
      titulo: String(fd.get('titulo') ?? ''),
      descricao: String(fd.get('descricao') ?? ''),
      anexo: temAnexo ? { nome: (arquivo as File).name, dados: Buffer.from(await (arquivo as File).arrayBuffer()) } : undefined,
    });
    protocolo = r.protocolo;
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível registrar o pedido.');
  }
  voltar('ok', `Pedido registrado. Protocolo: ${protocolo}`);
}
