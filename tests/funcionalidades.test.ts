import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos } from './apoio.js';
import { funcionalidadesDaConta } from '../src/identidade/funcionalidades.js';
import { AREAS_LOGADAS } from '../src/site/areas.js';

const app = bancos.app;

describe('catálogo de funcionalidades', () => {
  afterAll(fecharBancos);

  it('conta sem permissões vê só as áreas abertas do portal', async () => {
    const hrefs = (await funcionalidadesDaConta(app, new Set())).map((f) => f.href);
    expect(hrefs).toEqual(['/portal/unidade', '/portal/agenda', '/portal/saida', '/portal/encomendas', '/portal/reservas']);
  });

  it('cada permissão libera só a sua área', async () => {
    const comFoodTruck = (await funcionalidadesDaConta(app, new Set(['food_truck.agendar']))).map((f) => f.href);
    expect(comFoodTruck).toContain('/portal/food-truck');
    const comContratos = (await funcionalidadesDaConta(app, new Set(['contratos.ver']))).map((f) => f.href);
    expect(comContratos).toContain('/admin/contratos');
    expect(comContratos).not.toContain('/admin/projetos');
  });

  it('o catálogo tem as mesmas áreas do menu lateral', async () => {
    const todas = await funcionalidadesDaConta(app, new Set(AREAS_LOGADAS.flatMap((a) => (a.permissao ? [a.permissao] : []))));
    const doCatalogo = todas.map((f) => f.href).sort();
    const doMenu = AREAS_LOGADAS.map((a) => a.href).filter((h) => h !== '/portal').sort();
    expect(doCatalogo).toEqual(doMenu);
  });
});
