'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { importarDrivvo } from '@/src/frota/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

export async function importarDrivvoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivos = fd.getAll('arquivos').filter((a): a is File => a instanceof File && a.size > 0);
  let destino: string;
  try {
    if (!arquivos.length) throw new ErroValidacao('Escolha ao menos um arquivo CSV do Drivvo.');
    const feitos = [];
    for (const arquivo of arquivos) {
      if (arquivo.size > 5 * 1024 * 1024) throw new ErroValidacao('Cada arquivo deve ter no máximo 5 MB.');
      feitos.push(await importarDrivvo(obterPool(), ctx, await arquivo.text(), String(fd.get('medidor') ?? 'km')));
    }
    const resumo = feitos.map((f) => `${f.nome}: ${f.total} registros`).join('; ');
    destino = `veiculo=${feitos[feitos.length - 1].id}&ok=${encodeURIComponent(resumo)}`;
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao || erro instanceof ErroValidacao)) throw erro;
    destino = `erro=${encodeURIComponent(erro.message)}`;
  }
  revalidatePath('/admin/frota');
  redirect(`/admin/frota?${destino}`);
}
