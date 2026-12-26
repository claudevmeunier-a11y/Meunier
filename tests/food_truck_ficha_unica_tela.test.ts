import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const ler = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
describe('ficha única do fornecedor', () => {
  it('mantém os horários no mesmo formulário que os demais dados', () => {
    const ficha = ler('app/portal/food-truck/ficha/page.tsx');
    const form = ler('app/portal/food-truck/componentes.tsx');
    expect(ficha).not.toContain('salvarHorarioAcao');
    expect(ficha).not.toContain('Salvar horário');
    expect(form).toContain('action={salvarFichaAcao}');
    expect(form).toContain('name="inicio"');
    expect(form).toContain('name="fim"');
    expect(form).toContain('defaultValue={horario.inicio}');
    expect(form).toContain('defaultValue={horario.fim}');
  });
  it('não exibe regulamento no menu e mantém o aceite no agendamento', () => {
    expect(ler('src/site/layout-portal.tsx')).not.toContain("id: 'ft-regulamento'");
    const agendar = ler('app/portal/food-truck/agendar/page.tsx');
    expect(agendar).toContain('<CienteRegras />');
    const ciente = ler('app/portal/food-truck/ciente-regras.tsx');
    expect(ciente).toContain('name="cienteRegras" required');
    expect(ciente).toContain('href="/portal/food-truck/regras"');
  });
  it('exige concordância em toda confirmação: agendar, vaga da fila e link do e-mail', () => {
    expect(ler('app/portal/food-truck/agendar/page.tsx').match(/<CienteRegras \/>/g)).toHaveLength(2);
    expect(ler('app/visita-food-truck/[token]/page.tsx')).toContain('{confirmar && <CienteRegras />}');
    expect(ler('app/portal/food-truck/acoes.ts').match(/fd\.get\('cienteRegras'\) !== 'on'/g)).toHaveLength(2);
    expect(ler('app/visita-food-truck/[token]/acoes.ts')).toContain("fd.get('cienteRegras') !== 'on'");
  });
});
