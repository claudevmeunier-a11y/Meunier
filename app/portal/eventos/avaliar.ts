'use server';
import { sessaoBase } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { avaliarAgenda } from '@/src/servicos/avaliacoes-agenda';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { dataValida } from '@/src/painel/datas';
import { redirect } from 'next/navigation';
export async function avaliarAcao(fd:FormData){
 const s=await sessaoBase();if(!s)redirect('/entrar/morador');
 const q=new URLSearchParams({data:dataValida(String(fd.get('data')||''))||'',modo:'mes'});
 try{
 if(fd.get('ciente')!=='on')throw new ErroValidacao('Confirme a identificação exibida.');
 await avaliarAgenda(obterPool(),s.ctx,String(fd.get('origem')||''),String(fd.get('id')||''),Number(fd.get('nota')),String(fd.get('comentario')||''),String(fd.get('unidade')||''));
 q.set('ok','Avaliação registrada.');
 }catch(e){if(e instanceof ErroValidacao||e instanceof ErroAutorizacao)q.set('erro',e.message);else throw e;}
 redirect('/portal/eventos?'+q);
}
