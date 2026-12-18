import { describe, expect, it } from 'vitest';
import { listarEventosDetalhados } from '../src/servicos/agenda_google';

describe('agenda da administração: cor do Google', () => {
  it('traz o colorId de cada evento (null quando usa a cor da agenda)', async () => {
    const buscar = (async () => new Response(JSON.stringify({ items: [
      { id: 'a', summary: 'Com cor', colorId: '6', start: { dateTime: '2026-12-10T18:00:00-03:00' }, end: { dateTime: '2026-12-10T22:00:00-03:00' } },
      { id: 'b', summary: 'Sem cor', start: { date: '2026-12-11' } },
    ] }), { status: 200 })) as unknown as typeof fetch;
    const r = await listarEventosDetalhados({ calendarId: 'x', de: '2026-12-01', ate: '2026-12-31' }, { buscar, token: 't' });
    expect(r.map((e) => [e.id, e.colorId, e.horaInicio])).toEqual([['a', '6', '18:00'], ['b', null, null]]);
  });
});
