import { describe, it, expect } from 'vitest';
import { classificarImportado, converterEvento, lerAgendaParaImportar, validarPeriodoImportacao } from '../src/servicos/importacao_agenda_google';

describe('arquivo da Agenda Oficial',()=>{
  it('preserva os horários originais e converte o dia em São Paulo',()=>{
    const e=converterEvento({id:'a',summary:'🍔 Brabo',start:{dateTime:'2026-12-20T01:00:00Z'},end:{dateTime:'2026-12-20T04:00:00Z'},description:'histórico',colorId:'5'},[]);
    expect(e).toMatchObject({data:'2026-12-19',hora_inicio:'22:00',hora_fim:null,inicio_original:'2026-12-20T01:00:00Z',fim_original:'2026-12-20T04:00:00Z',descricao:'histórico',categoria:'salgado'});
  });
  it('preserva data de dia inteiro e id da ocorrência recorrente',()=>{
    expect(converterEvento({id:'b_20241201',recurringEventId:'b',summary:'Festa',start:{date:'2024-12-01'},end:{date:'2024-12-03'}},[])).toMatchObject({data:'2024-12-01',hora_inicio:null,fim_original:'2024-12-03',recorrencia_id:'b'});
  });
  it('não vincula fornecedores ambíguos e não inventa categoria em conflito',()=>{
    const f=[{id:'1',nome:'Padaria',categoria:'salgado' as const},{id:'2',nome:'Padaria',categoria:'salgado' as const}];
    expect(classificarImportado({id:'a',summary:'🍔 Padaria'},f).fornecedor_id).toBeNull();
    expect(classificarImportado({id:'a',summary:'🍩 Padaria',colorId:'5'},[]).categoria).toBeNull();
    expect(classificarImportado({id:'a',summary:'🍔 Padaria'},f.slice(0,1)).fornecedor_id).toBe('1');
  });
  it('mantém compromissos privados em revisão e ignora cancelados da lista ativa',()=>{
    expect(classificarImportado({id:'a',summary:'Reunião',visibility:'private'},[]).agenda).toBe('revisar');
    expect(converterEvento({id:'a',status:'cancelled',start:{date:'2024-01-01'}},[])).toBeNull();
  });
  it('pagina, deduplica e inclui o último dia do intervalo',async()=>{
    const urls:string[]=[];
    const buscar=async(input:RequestInfo|URL)=>{const u=new URL(String(input));urls.push(String(u));return new Response(JSON.stringify(u.searchParams.has('pageToken')?{items:[{id:'1',start:{date:'2024-06-09'}},{id:'2',start:{date:'2026-12-19'}}]}:{nextPageToken:'p',items:[{id:'1',start:{date:'2024-06-09'}}]}));};
    const eventos=await lerAgendaParaImportar('2000-01-01','2026-12-19',[],buscar as typeof fetch,'token-teste');
    expect(eventos.map(x=>x.evento_id)).toEqual(['1','2']);
    expect(new URL(urls[0]).searchParams.get('timeMax')).toBe('2026-12-20T00:00:00-03:00');
    expect(()=>validarPeriodoImportacao('2026-12-19','2024-01-01')).toThrow();
  });
});
