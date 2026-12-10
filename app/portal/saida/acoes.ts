'use server';
import { redirect } from 'next/navigation';
import { registrarComunicadoSaida } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export async function registrarSaidaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/saida');
  let msg: string;
  let tipo = 'ok';
  try {
    const protocolo = await registrarComunicadoSaida(obterPool(), sessao.ctx, {
      vinculoId: String(fd.get('vinculoId') ?? ''),
      dataSaida: String(fd.get('dataSaida') ?? ''),
    });
    msg = `Comunicado registrado. Protocolo ${protocolo}.`;
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao registrar.';
  }
  redirect(`/portal/saida?${tipo}=${encodeURIComponent(msg)}`);
}
