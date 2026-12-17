'use server';
import { redirect } from 'next/navigation';
import { abrirOrdem, cancelarOrdem, concluirOrdem, iniciarOrdem, type FotoEnviada } from '@/src/ordens_servico/servico';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const BASE = '/admin/ordens-servico';
const campo = (fd: FormData, nome: string) => String(fd.get(nome) ?? '');

async function fotosDe(fd: FormData): Promise<FotoEnviada[]> {
  const arquivos = fd.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0);
  return Promise.all(arquivos.map(async (f) => ({ nome: f.name, dados: Buffer.from(await f.arrayBuffer()) })));
}

function mensagem(erro: unknown): string {
  if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) return erro.message;
  console.error('ordem de serviço', erro);
  return 'Não foi possível salvar. Tente de novo.';
}

export type EstadoFormulario = { erro: string } | null;

export async function abrirAcao(_anterior: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  const { ctx } = await exigirAdministracao();
  let nova: { id: string; numero: string };
  try {
    nova = await abrirOrdem(obterPool(), ctx, {
      setor: campo(fd, 'setor'), titulo: campo(fd, 'titulo'), descricao: campo(fd, 'descricao'), local: campo(fd, 'local'),
      prioridade: campo(fd, 'prioridade'), responsavel: campo(fd, 'responsavel'), prazo: campo(fd, 'prazo'),
      ocorrenciaSentinel: campo(fd, 'ocorrencia'), fotos: await fotosDe(fd),
    });
  } catch (erro) {
    return { erro: mensagem(erro) };
  }
  redirect(`${BASE}/${nova.id}?ok=${encodeURIComponent(`${nova.numero} aberta.`)}`);
}

async function mudar(id: string, ok: string, fazer: () => Promise<void>): Promise<EstadoFormulario> {
  try {
    await fazer();
  } catch (erro) {
    return { erro: mensagem(erro) };
  }
  redirect(`${BASE}/${encodeURIComponent(id)}?ok=${encodeURIComponent(ok)}`);
}

export async function iniciarAcao(_anterior: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  const { ctx } = await exigirAdministracao();
  const id = campo(fd, 'id');
  return mudar(id, 'Execução iniciada.', () => iniciarOrdem(obterPool(), ctx, id));
}

export async function concluirAcao(_anterior: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  const { ctx } = await exigirAdministracao();
  const id = campo(fd, 'id');
  return mudar(id, 'Ordem concluída.', async () =>
    concluirOrdem(obterPool(), ctx, id, { executadoPor: campo(fd, 'executado_por'), servicoRealizado: campo(fd, 'servico_realizado'), fotos: await fotosDe(fd) }));
}

export async function cancelarAcao(_anterior: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  const { ctx } = await exigirAdministracao();
  const id = campo(fd, 'id');
  return mudar(id, 'Ordem cancelada.', () => cancelarOrdem(obterPool(), ctx, id, campo(fd, 'motivo')));
}
