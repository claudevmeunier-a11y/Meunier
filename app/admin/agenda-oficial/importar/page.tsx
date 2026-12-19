import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { prepararImportacao, listarArquivoGoogle, validarPeriodoImportacao } from '@/src/servicos/importacao_agenda_google';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { importarArquivoAcao } from './acoes';

export const dynamic='force-dynamic';
export const metadata={title:'Importar histórico · Agenda Oficial'};
const DATA=(x:string)=>x.split('-').reverse().join('/');
export default async function Pagina({searchParams}:{searchParams:Promise<{de?:string;ate?:string;previa?:string;ok?:string;erro?:string}>}){
  const {ctx}=await exigirAdministracao();
  const pool=obterPool();
  const p=await comOrganizacao(pool,ctx.organizacaoId,c=>permissoesEfetivas(c,ctx));
  if(!p.has('sistema.configurar')) return <p role="alert">Somente o Gestor do Sistema pode importar e consultar o arquivo.</p>;
  const b=await searchParams;
  const hoje=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
  const de=b.de??'2000-01-01',ate=b.ate??(Number(hoje.slice(0,4))+2)+'-12-31';
  let previa:Awaited<ReturnType<typeof prepararImportacao>>|null=null;
  let arquivo:Awaited<ReturnType<typeof listarArquivoGoogle>>=[];
  let erroLocal:string|null=null;
  try {
    validarPeriodoImportacao(de,ate);
    arquivo=await listarArquivoGoogle(pool,ctx,de,ate);
    if(b.previa==='1') previa=await prepararImportacao(pool,ctx,de,ate);
  }catch(e){console.error('Prévia da importação da agenda',e);erroLocal='Não foi possível consultar o arquivo ou o Google Agenda. Verifique o período e a configuração da integração.';}
  const linhas=previa??arquivo;
  return <>
    <p><Link href="/admin/agenda-oficial">‹ Agenda Oficial</Link></p>
    <h1 className="painel-titulo">Importar histórico do Google Agenda</h1>
    <p className="painel-data">Preserve os registros antigos e futuros da agenda oficial.</p>
    <p><Link className="botao botao-secundario-contorno" href="/admin/agenda-oficial/conciliar">Conciliar reservas futuras</Link></p>
    {b.ok&&<p className="perfis-aviso" role="status">{b.ok}</p>}
    {(b.erro||erroLocal)&&<p className="perfis-aviso perfis-aviso-erro" role="alert">{b.erro??erroLocal}</p>}
    <section className="painel-cartao">
      <header className="painel-faixa"><h2>Período da importação</h2></header>
      <div className="cores-agenda">
        <p>O arquivo preserva os dados do Google, inclusive ocorrências recorrentes, sem duplicar o mesmo identificador. Não gera faltas, presenças, notificações ou reservas automaticamente. A vinculação de vagas futuras é uma etapa separada de conciliação.</p>
        <form method="get" className="lista-busca">
          <label>De <input type="date" name="de" defaultValue={de} required /></label>
          <label>Até <input type="date" name="ate" defaultValue={ate} required /></label>
          <button type="submit" name="previa" value="1" className="botao">Consultar prévia</button>
          <button type="submit" className="botao botao-secundario-contorno">Consultar arquivo</button>
        </form>
        {previa&&<><p><strong>{previa.length}</strong> ocorrências · {previa.filter(x=>x.data<hoje).length} anteriores · {previa.filter(x=>x.data>=hoje).length} atuais e futuras · {previa.filter(x=>x.arquivado).length} já arquivadas.</p>
          <p>{previa.filter(x=>x.data>=hoje&&x.agenda==='food_truck'&&!x.vinculado).length} ocorrências futuras de Food Truck ainda precisam de conciliação com as reservas; {previa.filter(x=>x.agenda==='food_truck'&&(!x.categoria||!x.fornecedor_id)).length} sem vínculo ou categoria inequívocos.</p>
          {previa.length>0&&<form action={importarArquivoAcao} className="cores-agenda-rodape">
            <input type="hidden" name="de" value={de}/><input type="hidden" name="ate" value={ate}/><input type="hidden" name="total" value={previa.length}/>
            <BotaoConfirmar className="botao" mensagem={'Arquivar '+previa.length+' ocorrências, sem alterar a agenda original ou disparar notificações?'}>Importar para o histórico</BotaoConfirmar>
          </form>}
        </>}
        {!previa&&<p>{arquivo.length} registros arquivados neste período.</p>}
      </div>
    </section>
    {linhas.length>0&&<section className="painel-cartao"><header className="painel-faixa"><h2>{previa?'Prévia':'Histórico arquivado'}</h2></header>
    <div className="ft-tabela-rolagem"><table className="painel-tabela"><thead><tr><th>Data</th><th>Horário</th><th>Evento original</th><th>Agenda</th><th>Categoria</th><th>Fornecedor</th></tr></thead><tbody>
      {linhas.map(x=><tr key={x.evento_id}><td>{DATA(x.data)}</td><td>{x.hora_inicio??'Dia todo'}</td><td>{x.titulo}</td><td>{x.agenda==='food_truck'?'Food Truck':x.agenda==='restaurante'?'Restaurante':x.agenda==='associacao'?'Associação':'Revisar'}</td><td>{x.categoria??'—'}</td><td>{x.agenda==='food_truck'?(x.fornecedor_id?'Vínculo sugerido':'Revisar'):'—'}</td></tr>)}
    </tbody></table></div></section>}
  </>;
}
