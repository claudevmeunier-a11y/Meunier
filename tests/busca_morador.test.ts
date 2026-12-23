import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { buscarNoPortal } from '../src/painel/busca_morador.js';

describe('busca do portal do morador', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  beforeAll(async () => { org = await novaOrganizacao(); });
  afterAll(fecharBancos);
  it('acha áreas liberadas e perguntas frequentes, e não consulta o que a conta não pode ver', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const areas = [{ titulo: 'Reservas', href: '/portal/reservas' }, { titulo: 'Encomendas', href: '/portal/encomendas' }];
    const comPortal = await buscarNoPortal(bancos.app, ctx, new Set(['portal.acessar']), areas, 'boleto', '2030-01-01');
    expect(comPortal.some((r) => r.grupo === 'Perguntas frequentes')).toBe(true);
    const area = await buscarNoPortal(bancos.app, ctx, new Set(), areas, 'reserv', '2030-01-01');
    expect(area).toEqual([{ grupo: 'Áreas do portal', titulo: 'Reservas', detalhe: 'Abrir área', href: '/portal/reservas' }]);
    expect(await buscarNoPortal(bancos.app, ctx, new Set(), areas, 'x', '2030-01-01')).toEqual([]);
  });
});
