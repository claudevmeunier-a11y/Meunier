import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import type { EventoArquivo } from '../src/servicos/importacao_agenda_google';

vi.mock('../src/nucleo/db', () => ({
  comOrganizacao: async (pool: pg.Pool, _org: string, fn: (c: pg.Pool) => Promise<unknown>) => fn(pool),
}));
import { sincronizarAgendaGoogle } from '../src/servicos/sincronizacao_agenda_google';

const evento: EventoArquivo = {
  evento_id:'ativo',data:'2027-01-01',titulo:'Food Truck',inicio_original:'2027-01-01',
  fim_original:null,hora_inicio:null,hora_fim:null,descricao:null,local:null,color_id:null,
  origem:null,recorrencia_id:null,agenda:'food_truck',categoria:'salgado',fornecedor_id:null,
};
function mock(ausentes: string[], ativosAntes = 6) {
  const query = vi.fn(async (sql: string, _params?: unknown[]) => {
    if (sql.includes('SELECT 1 FROM')) return { rowCount:1,rows:[{}] };
    if (sql.includes('SELECT usuario_id')) return {rows:[]};
    if (sql.includes('SELECT DISTINCT a.evento_id')) return {rows:ausentes.map(evento_id=>({evento_id}))};
    if (sql.includes('SELECT count(*)::int AS n')) return {rows:[{n:ativosAntes}]};
    if (sql.includes('SELECT importado_por')) return {rowCount:1,rows:[{importado_por:'u'}]};
    return {rowCount:1,rows:[]};
  });
  return {pool:{query} as unknown as pg.Pool,query};
}
describe('Reconciliação diária da agenda', () => {
  it('só cancela eventos verificados, preserva categoria e audita a execução', async () => {
    const m = mock(['cancelado','movido']);
    await sincronizarAgendaGoogle(m.pool,'org','2026-12-21','2028-12-31',
      async()=>[evento],async id=>id==='cancelado');
    const cancelamento=m.query.mock.calls.find(([sql])=>sql.includes("SET estado='cancelada'"));
    expect(cancelamento?.[1]?.[3]).toEqual(['cancelado']);
    expect(m.query.mock.calls.some(([sql])=>sql.includes('fornecedor_id=a.agendado_por'))).toBe(true);
    expect(m.query.mock.calls.some(([sql])=>sql.includes("'agenda_google_sincronizada'"))).toBe(true);
  });
  it('não grava dados se a listagem estiver vazia em período previamente ocupado', async () => {
    const m=mock([]);
    await expect(sincronizarAgendaGoogle(m.pool,'org','2026-12-21','2028-12-31',async()=>[])).rejects.toThrow();
    expect(m.query.mock.calls.some(([sql])=>sql.includes('INSERT INTO servicos.agenda_google_arquivo'))).toBe(false);
  });
  it('interrompe a sincronização em caso de muitas visitas ausentes', async () => {
    const m=mock(Array.from({length:51},(_,i)=>String(i)));
    await expect(sincronizarAgendaGoogle(m.pool,'org','2026-12-21','2028-12-31',async()=>[evento],async()=>true)).rejects.toThrow();
    expect(m.query.mock.calls.some(([sql])=>sql.includes('INSERT INTO servicos.agenda_google_arquivo'))).toBe(false);
  });
});
