'use server';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { moderarAvaliacao } from '@/src/servicos/avaliacoes-agenda';
import { revalidatePath } from 'next/cache';
export async function moderarAcao(fd:FormData){
 const {ctx}=await exigirAdministracao();
 await moderarAvaliacao(obterPool(),ctx,String(fd.get('id')||''),fd.get('ocultar')==='true');
 revalidatePath('/admin/agenda/avaliacoes');revalidatePath('/portal/eventos');
}
