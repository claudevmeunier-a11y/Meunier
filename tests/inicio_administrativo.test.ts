import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarCompromisso, cancelarCompromisso } from '../src/painel/agenda.js';
import { agendaDoCentro } from '../src/painel/mapa_gestao.js';
import { modulosDoInicio } from '../src/painel/inicio_administrativo.js';

afterAll(fecharBancos);

describe('Início administrativo operacional', () => {
  it('mostra apenas módulos liberados e com permissão, sem links circulares', () => {
    const m = modulosDoInicio(new Set(['gestao.mapa', 'agenda.ver', 'food_truck.gerenciar', 'frota.ver', 'financeiro.ver']));
    expect(m.ativos.map((x) => x.href)).toEqual(['/admin/frota', '/admin/agenda', '/admin/food-truck']);
    expect(m.previstos.find((x) => x.id === 'financeiro')).toBeTruthy();
    expect(m.previstos.every((x) => !('href' in x))).toBe(true);
  });
  it('não exibe frota, agenda ou Central sem as permissões efetivas de destino', () => {
    expect(modulosDoInicio(new Set(['gestao.mapa', 'food_truck.documentos'])).ativos).toEqual([]);
    expect(modulosDoInicio(new Set(['gestao.mapa', 'agenda.ver'])).ativos.map((x) => x.href)).toEqual(['/admin/agenda']);
  });
  it('agenda do piloto reúne os dois dias, sem cancelar ou perder amanhã mesmo com hoje cheio', async () => {
    const org = await novaOrganizacao();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const hoje = '2026-12-31';
    for (let i = 0; i < 5; i++) await criarCompromisso(bancos.app, ctx, { titulo: `Sintético ${i}`, tipo: 'outro', data: hoje });
    await criarCompromisso(bancos.app, ctx, { titulo: 'Amanhã sintético', tipo: 'outro', data: '2027-01-01' });
    await criarCompromisso(bancos.app, ctx, { titulo: 'Futuro sintético', tipo: 'outro', data: '2027-01-02' });
    const cancelado = await criarCompromisso(bancos.app, ctx, { titulo: 'Cancelado sintético', tipo: 'outro', data: hoje });
    await cancelarCompromisso(bancos.app, ctx, cancelado, 'Motivo de teste');
    const p = new Set(['agenda.ver']);
    const r = await agendaDoCentro(bancos.app, ctx, hoje, p, true);
    expect(r.proximos).toHaveLength(6);
    expect(r.proximos.filter((x) => x.quando === 'amanhã').map((x) => x.titulo)).toEqual(['Amanhã sintético']);
    expect(r.proximos.some((x) => x.titulo.includes('Cancelado') || x.titulo.includes('Futuro'))).toBe(false);
    expect((await agendaDoCentro(bancos.app, ctx, hoje, p)).proximos).toHaveLength(4);
    expect((await agendaDoCentro(bancos.app, ctx, hoje, new Set(), true)).proximos).toEqual([]);
  });
});
