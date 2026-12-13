import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos } from './apoio.js';
import { funcionalidadesDaConta } from '../src/identidade/funcionalidades.js';

const app = bancos.app;

describe('catálogo de funcionalidades', () => {
  afterAll(fecharBancos);

  it('conta sem permissões vê só as áreas abertas do portal', async () => {
    const hrefs = (await funcionalidadesDaConta(app, new Set())).map((f) => f.href);
    expect(hrefs).toEqual(['/portal/unidade', '/portal/agenda', '/portal/encomendas', '/portal/reservas', '/portal/saida']);
  });

  it('cada permissão libera só a sua área', async () => {
    const comFoodTruck = (await funcionalidadesDaConta(app, new Set(['food_truck.agendar']))).map((f) => f.href);
    expect(comFoodTruck).toContain('/portal/food-truck');
    const comContratos = (await funcionalidadesDaConta(app, new Set(['contratos.ver']))).map((f) => f.href);
    expect(comContratos).toContain('/admin/contratos');
    expect(comContratos).not.toContain('/admin/projetos');
  });

  it('cartões de serviços online aparecem só para quem tem a permissão', async () => {
    const morador = (await funcionalidadesDaConta(app, new Set(['portal.acessar']))).map((f) => f.href);
    expect(morador).toContain('/portal/servicos');
    expect(morador).not.toContain('/admin/ocorrencias');
    const analista = (await funcionalidadesDaConta(app, new Set(['ocorrencias.administrar']))).map((f) => f.href);
    expect(analista).toContain('/admin/ocorrencias');
  });
});
