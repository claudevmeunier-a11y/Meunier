import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const portal = (file: string) => readFileSync(new URL(`../app/portal/food-truck/${file}`, import.meta.url), 'utf8');

describe('Portal do fornecedor: confirmação exclusivamente por e-mail', () => {
  it('mantém o cancelamento e a situação da visita, sem oferecer confirmação no painel ou no calendário', () => {
    const inicio = portal('page.tsx');
    const linha = portal('agendamento-cancelavel.tsx');
    const agenda = portal('agendar/page.tsx');
    expect(inicio).not.toContain('confirmarVisitaAcao');
    expect(linha).not.toContain('confirmarAcao');
    expect(linha).toContain('Aguardando confirmação');
    expect(linha).toContain('Confirmar cancelamento');
    expect(agenda).not.toContain('confirmarVisitaAcao');
    expect(agenda).not.toContain('>Confirmar presença<');
    expect(agenda).toContain('Aguardando confirmação por e-mail');
    expect(agenda).toContain('Cancelar visita');
    expect(agenda).toContain('Agendar visita');
  });

  it('não expõe uma ação de servidor que confirme presença diretamente pelo portal', () => {
    expect(portal('acoes.ts')).not.toMatch(/\bconfirmarVisita(?:Acao)?\b/);
    const email = readFileSync(new URL('../app/visita-food-truck/[token]/acoes.ts', import.meta.url), 'utf8');
    expect(email).toContain('executarAcaoDoLink');
  });
});
