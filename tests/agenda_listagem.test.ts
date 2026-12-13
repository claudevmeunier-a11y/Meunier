import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { listarProximosEventos } from '../src/servicos/agenda_google.js';

const chave = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey;
const credenciais = { client_email: 'x@teste.invalid', private_key: chave, token_uri: 'https://oauth.teste.invalid/token' };

/** Servidor simulado: primeira chamada devolve o token, a segunda devolve os eventos. */
function buscarSimulado(eventos: unknown[], capturar: { url?: string }) {
  return (async (url: string | URL) => {
    const texto = String(url);
    if (texto.startsWith('https://oauth.teste.invalid')) {
      return new Response(JSON.stringify({ access_token: 't' }), { status: 200 });
    }
    capturar.url = texto;
    return new Response(JSON.stringify({ items: eventos }), { status: 200 });
  }) as unknown as typeof fetch;
}

describe('listagem dos próximos eventos', () => {
  it('pede eventos em ordem de início dentro do período', async () => {
    const capturar: { url?: string } = {};
    await listarProximosEventos('agenda@teste', {
      credenciais, agora: new Date('2027-06-10T12:00:00Z'), dias: 30, limite: 5,
      buscar: buscarSimulado([], capturar),
    });
    const u = new URL(capturar.url!);
    expect(u.searchParams.get('orderBy')).toBe('startTime');
    expect(u.searchParams.get('singleEvents')).toBe('true');
    expect(u.searchParams.get('maxResults')).toBe('5');
    expect(u.searchParams.get('timeMin')).toBe('2027-06-10T12:00:00.000Z');
  });

  it('separa evento com horário de evento de dia inteiro', async () => {
    const capturar: { url?: string } = {};
    const itens = await listarProximosEventos('agenda@teste', {
      credenciais, buscar: buscarSimulado([
        { id: 'a', summary: ' 🍔 El pato ', start: { dateTime: '2027-06-15T18:00:00-03:00' } },
        { id: 'b', summary: 'Evento do dia', start: { date: '2027-06-16' } },
      ], capturar),
    });
    expect(itens[0]).toEqual({ id: 'a', titulo: '🍔 El pato', inicio: '2027-06-15T18:00:00-03:00', diaInteiro: false });
    expect(itens[1]?.diaInteiro).toBe(true);
  });
});
