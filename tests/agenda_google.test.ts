import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { criarEventoDiaInteiro, lerCredenciais, montarJwt } from '../src/servicos/agenda_google.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const credenciais = { client_email: 'agenda@exemplo.iam.gserviceaccount.com', private_key: pem, token_uri: 'https://oauth.exemplo/token' };

function buscarFalso(respostas: Array<{ ok: boolean; status?: number; body: unknown }>) {
  const chamadas: Array<{ url: string; init?: RequestInit }> = [];
  const f = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url: String(url), init });
    const r = respostas.shift()!;
    return { ok: r.ok, status: r.status ?? 200, json: async () => r.body } as Response;
  }) as typeof fetch;
  return { f, chamadas };
}

describe('agenda do Google', () => {
  it('lê as credenciais do JSON e recusa JSON incompleto', () => {
    expect(lerCredenciais(JSON.stringify(credenciais)).client_email).toBe(credenciais.client_email);
    expect(() => lerCredenciais('{"client_email":"x"}')).toThrow('incompletas');
    expect(() => lerCredenciais(undefined)).toThrow('não configurada');
  });

  it('o JWT é assinado com a chave da conta de serviço', () => {
    const jwt = montarJwt(credenciais, 1_700_000_000);
    const [h, c, a] = jwt.split('.');
    const corpo = JSON.parse(Buffer.from(c, 'base64url').toString());
    expect(corpo.iss).toBe(credenciais.client_email);
    expect(corpo.scope).toContain('calendar.events');
    const ok = createVerify('RSA-SHA256').update(`${h}.${c}`).verify(privateKey, Buffer.from(a, 'base64url'));
    expect(ok).toBe(true);
  });

  it('cria evento de dia inteiro com token e fim no dia seguinte', async () => {
    const { f, chamadas } = buscarFalso([{ ok: true, body: { access_token: 'tok' } }, { ok: true, body: { id: 'evt123' } }]);
    const id = await criarEventoDiaInteiro(
      { calendarId: 'agenda@group.calendar.google.com', titulo: 'Food Truck', data: '2030-03-31' },
      { credenciais, buscar: f },
    );
    expect(id).toBe('evt123');
    const corpo = JSON.parse(String(chamadas[1].init!.body));
    expect(corpo.start.date).toBe('2030-03-31');
    expect(corpo.end.date).toBe('2030-04-01');
    expect((chamadas[1].init!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('falha de autenticação ou da API vira erro', async () => {
    const { f } = buscarFalso([{ ok: false, status: 401, body: {} }]);
    await expect(
      criarEventoDiaInteiro({ calendarId: 'x', titulo: 't', data: '2030-03-31' }, { credenciais, buscar: f }),
    ).rejects.toThrow('autenticar');
  });
});
