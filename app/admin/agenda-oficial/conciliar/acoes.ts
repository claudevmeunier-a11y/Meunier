'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {exigirAdministracao} from '@/src/site/sessao';
import {obterPool} from '@/src/nucleo/pool';
import {conciliarReservas} from '@/src/servicos/conciliar_agenda_google';
import {ErroValidacao} from '@/src/nucleo/erros';

export async function conciliarAcao(fd:FormData){
 const {ctx}=await exigirAdministracao();
 const de=String(fd.get('de')??''),ate=String(fd.get('ate')??'');
 const caminho='/admin/agenda-oficial/conciliar?de='+encodeURIComponent(de)+'&ate='+encodeURIComponent(ate);
 const escolhas=fd.getAll('evento').map(v=>({eventoId:String(v),fornecedorId:String(fd.get('fornecedor:'+String(v))??''),categoria:String(fd.get('categoria:'+String(v))??'')}));
 let n:number;
 try{n=await conciliarReservas(obterPool(),ctx,escolhas);}
 catch(e){console.error('Conciliação da agenda oficial não concluída',e);redirect(caminho+'&erro='+encodeURIComponent(e instanceof ErroValidacao?e.message:'Não foi possível concluir a conciliação. Nenhuma reserva parcial foi gravada.'));}
 revalidatePath('/admin/agenda');revalidatePath('/admin/food-truck');revalidatePath('/portal/food-truck/agendar');
 redirect(caminho+'&ok='+encodeURIComponent(n+' reservas incorporadas.'));
}
