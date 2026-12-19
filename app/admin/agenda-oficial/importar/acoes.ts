'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { arquivarAgenda } from '@/src/servicos/importacao_agenda_google';

export async function importarArquivoAcao(fd:FormData):Promise<void>{
  const {ctx}=await exigirAdministracao();
  const de=String(fd.get('de')??''), ate=String(fd.get('ate')??'');
  const total=Number(fd.get('total'));
  let mensagem:string;
  try {
    const r=await arquivarAgenda(obterPool(),ctx,de,ate,total);
    mensagem=r.novos+' novos registros arquivados; '+(r.total-r.novos)+' já existentes.';
  } catch (e) {
    console.error('Importação da agenda oficial não concluída', e);
    redirect('/admin/agenda-oficial/importar?erro='+encodeURIComponent('Não foi possível importar. Confira o período, as permissões e a configuração da integração; nenhum lote parcial é gravado.'));
  }
  revalidatePath('/admin/agenda-oficial/importar');
  redirect('/admin/agenda-oficial/importar?de='+encodeURIComponent(de)+'&ate='+encodeURIComponent(ate)+'&ok='+encodeURIComponent(mensagem));
}
