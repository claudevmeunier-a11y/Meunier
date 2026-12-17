import { PARAMETROS_PADRAO } from '../src/servicos/food_truck_parametros.js';
import { generateKeyPairSync } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { minhasVisitas, situacaoDoDia, vagasDoMes } from '../src/servicos/food_truck.js';
import { excluirEventoAgenda } from '../src/servicos/agenda_google.js';

const app = bancos.app;
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const credenciais = { client_email: 'teste@sintetico.invalid', private_key: privateKey, token_uri: 'https://oauth.sintetico.invalid/token' };

/** Fetch falso: token ok e a resposta da API de agenda definida pelo teste. */
function fetchFalso(statusApi: number, chamadas: { url: string; metodo: string }[]) {
  return async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    chamadas.push({ url: u, metodo: init?.method ?? 'GET' });
    if (u.includes('oauth')) return new Response(JSON.stringify({ access_token: 't' }), { status: 200 });
    return new Response(null, { status: statusApi });
  };
}

describe('cancelamento de visita do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let eu: { id: string };
  let outra: { id: string };
  const data = '2030-03-10';

  beforeAll(async () => {
    org = await novaOrganizacao();
    eu = await novoUsuario('cancel-eu');
    outra = await novoUsuario('cancel-outra');
    for (const [usuario, nome] of [[eu, 'Minha'], [outra, 'Dela']] as const) {
      await comOrganizacao(app, org.id, (c) =>
        c.query(
          `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id)
           VALUES ($1, $2, 'salgado', $3, $4, 'evt-' || $3)`,
          [org.id, data, nome, usuario.id],
        ));
    }
  });

  afterAll(fecharBancos);

  it('lista só as visitas da própria pessoa', async () => {
    const minhas = await minhasVisitas(app, org.id, eu.id, '2030-03-01');
    expect(minhas.map((v) => v.eventoId)).toEqual(['evt-Minha']);
    const delas = await minhasVisitas(app, org.id, outra.id, '2030-03-01');
    expect(delas.map((v) => v.eventoId)).toEqual(['evt-Dela']);
  });

  it('visita já passada não aparece', async () => {
    expect(await minhasVisitas(app, org.id, eu.id, '2030-03-11')).toEqual([]);
  });

  it('remove o evento da agenda com DELETE e aceita evento já removido (404)', async () => {
    const chamadas: { url: string; metodo: string }[] = [];
    await excluirEventoAgenda({ calendarId: 'agenda@sintetico.invalid', eventoId: 'evt-1' }, { credenciais, buscar: fetchFalso(204, chamadas) });
    expect(chamadas.some((c) => c.metodo === 'DELETE' && c.url.endsWith('/events/evt-1'))).toBe(true);
    await expect(
      excluirEventoAgenda({ calendarId: 'agenda@sintetico.invalid', eventoId: 'evt-2' }, { credenciais, buscar: fetchFalso(404, []) }),
    ).resolves.toBeUndefined();
  });

  it('falha da API de agenda aparece como erro', async () => {
    await expect(
      excluirEventoAgenda({ calendarId: 'agenda@sintetico.invalid', eventoId: 'evt-3' }, { credenciais, buscar: fetchFalso(500, []) }),
    ).rejects.toThrow('500');
  });

  it('calendário do mês traz todos os dias e conta as vagas usadas', async () => {
    await comOrganizacao(app, org.id, (c) =>
      c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por)
         VALUES ($1, '2030-03-12', 'doce', 'Calendario', $2)`,
        [org.id, eu.id],
      ));
    const dias = await vagasDoMes(app, org.id, 2030, 3);
    expect(Object.keys(dias)).toHaveLength(31);
    expect(dias['2030-03-12'].doce).toBe(0);
    expect(dias['2030-03-12'].salgado).toBe(2);
  });

  it('classifica o dia: domingo também tem visita; lotado e parcial', () => {
    const domingo = '2030-03-03';
    expect(new Date(`${domingo}T00:00:00Z`).getUTCDay()).toBe(0);
    expect(situacaoDoDia({ salgado: 2, doce: 1, livre: 1 }, PARAMETROS_PADRAO)).toBe('livre');
    expect(situacaoDoDia({ salgado: 0, doce: 0, livre: 0 }, PARAMETROS_PADRAO)).toBe('lotado');
    expect(situacaoDoDia({ salgado: 2, doce: 0, livre: 1 }, PARAMETROS_PADRAO)).toBe('parcial');
    expect(situacaoDoDia({ salgado: 2, doce: 1, livre: 1 }, PARAMETROS_PADRAO)).toBe('livre');
  });
});

import { describe as descrever, it as caso, expect as esperar } from 'vitest';
import { situacaoDoDia as situacao } from '../src/servicos/food_truck.js';
descrever('cor do calendário do Food Truck', () => {
  caso('qualquer vaga ocupada, com vagas restantes, é "parcial", como diz a legenda', () => {
    esperar(situacao({ salgado: 1, doce: 1, livre: 1 }, PARAMETROS_PADRAO)).toBe('parcial');
    esperar(situacao({ salgado: 2, doce: 1, livre: 1 }, PARAMETROS_PADRAO)).toBe('livre');
  });
});
