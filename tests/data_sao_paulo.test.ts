import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos } from './apoio.js';
import { hojeEmSaoPaulo } from '../src/cadastro/aniversarios.js';

afterAll(fecharBancos);

describe('datas de calendário no fuso de São Paulo', () => {
  it('o início padrão do vínculo usa a data de Brasília, não a de UTC', async () => {
    const r = await bancos.dono.query(
      `SELECT column_default FROM information_schema.columns WHERE table_schema = 'cadastro' AND table_name = 'vinculos' AND column_name = 'inicio'`,
    );
    expect(r.rows[0].column_default).toContain('America/Sao_Paulo');
    const agora = (await bancos.dono.query(`SELECT to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD') AS d`)).rows[0].d;
    expect(agora).toBe(hojeEmSaoPaulo());
  });

  it('hojeEmSaoPaulo muda de dia à meia-noite de Brasília, não de UTC', () => {
    expect(hojeEmSaoPaulo(new Date('2026-12-15T01:30:00Z'))).toBe('2026-12-14'); // 22h30 em Brasília
    expect(hojeEmSaoPaulo(new Date('2026-12-15T03:30:00Z'))).toBe('2026-12-15');
  });
});
