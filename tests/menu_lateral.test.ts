import { describe, expect, it } from 'vitest';
import { itensDoMenu } from '../src/site/areas.js';

const caminhos = (p: Set<string>) => itensDoMenu(p).map((i) => i.href);

describe('menu lateral das áreas logadas', () => {
  it('conta sem permissões vê só o início; áreas do morador exigem o portal', () => {
    expect(caminhos(new Set())).toEqual(['/portal']);
    expect(caminhos(new Set(['portal.acessar', 'reservas.solicitar']))).toEqual(['/portal', '/portal/unidade', '/portal/saida', '/portal/encomendas', '/portal/reservas']);
  });

  it('perfil Food Truck não vê as áreas do morador nem a agenda da associação', () => {
    expect(caminhos(new Set(['food_truck.agendar']))).toEqual(['/portal', '/portal/food-truck']);
  });

  it('mostra cada área só com a permissão correspondente', () => {
    const visto = caminhos(new Set(['food_truck.agendar', 'posse.verificar']));
    expect(visto).toContain('/portal/food-truck');
    expect(visto).toContain('/admin/posse');
    expect(caminhos(new Set(['agenda.ver']))).toContain('/portal/eventos');
    expect(caminhos(new Set())).not.toContain('/portal/eventos');
    expect(visto).not.toContain('/admin/usuarios');
  });

  it('a administradora (só posse.verificar) não vê perfis nem conteúdo', () => {
    const visto = caminhos(new Set(['posse.verificar']));
    expect(visto).not.toContain('/admin/usuarios');
    expect(visto).not.toContain('/admin/configuracoes/conteudo');
    expect(visto).not.toContain('/admin/servicos');
  });

  it('todo item de administração exige uma permissão', () => {
    const semPermissao = itensDoMenu(new Set()).filter((i) => i.grupo === 'Administração');
    expect(semPermissao).toHaveLength(0);
  });

  it('Configurações é o último item da administração', () => {
    const admin = itensDoMenu(new Set(['usuarios.gerenciar', 'usuarios.ver', 'posse.verificar'])).filter((i) => i.grupo === 'Administração');
    expect(admin[admin.length - 1]?.href).toBe('/admin/configuracoes');
  });
});
