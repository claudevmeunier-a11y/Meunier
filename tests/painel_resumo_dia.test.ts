import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { resumoDoDia, saudacao } from '../src/painel/resumo_dia.js';

afterAll(fecharBancos);

describe('resumo do dia do painel', () => {
  it('saúda conforme a hora de São Paulo', () => {
    expect(saudacao(new Date('2026-12-17T13:00:00Z'))).toBe('Bom dia');
    expect(saudacao(new Date('2026-12-17T15:00:00Z'))).toBe('Boa tarde');
    expect(saudacao(new Date('2026-12-17T21:00:00Z'))).toBe('Boa noite');
    expect(saudacao(new Date('2026-12-17T03:30:00Z'))).toBe('Boa noite');
  });

  it('conta só o que está pendente ou é de hoje, na própria organização, e esconde de quem não tem permissão', async () => {
    const hoje = '2032-03-10';
    async function org() {
      const o = await novaOrganizacao();
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'reservas'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'reservas', true);
      return o;
    }
    const o = await org();
    const outra = await org();
    const ctx = { organizacaoId: o.id, usuarioId: o.admin.id };
    await comOrganizacao(bancos.app, o.id, async (c) => {
      const e = (await c.query(`INSERT INTO reservas.espacos (organizacao_id, nome) VALUES ($1, 'Quadra sintética') RETURNING id`, [o.id])).rows[0].id;
      const reserva = (data: string, hora: number, estado: string) => c.query(
        `INSERT INTO reservas.reservas (organizacao_id, espaco_id, usuario_id, data, hora, estado) VALUES ($1,$2,$3,$4,$5,$6)`, [o.id, e, o.admin.id, data, hora, estado]);
      await reserva(hoje, 9, 'pendente');
      await reserva('2032-03-12', 9, 'pendente');
      await reserva('2032-03-01', 9, 'pendente'); // já passou
      await reserva(hoje, 10, 'aprovada');
      await reserva(hoje, 11, 'cancelada');
      for (const [i, estado] of ['recebido', 'em_analise', 'respondido'].entries()) {
        await c.query(
          `INSERT INTO servicos.ocorrencias (organizacao_id, protocolo, tipo, categoria, titulo, descricao, estado, respondido_em, criado_por)
           VALUES ($1, $2, 'sugestao', 'outros', 'Teste', 'Sintético', $3, $4, $5)`,
          [o.id, `OC-20320310-AAAAA${i}`, estado, estado === 'respondido' ? new Date() : null, o.admin.id]);
      }
      for (const [data, estado] of [[hoje, 'agendada'], [hoje, 'cancelada'], ['2032-03-11', 'agendada']]) {
        await c.query(`INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado) VALUES ($1,$2,'salgado','Truck',$3,$4)`, [o.id, data, o.admin.id, estado]);
      }
    });
    expect(await resumoDoDia(bancos.app, ctx, hoje)).toEqual({ reservasPendentes: 2, reservasHoje: 1, ocorrenciasAbertas: 2, visitasFoodTruckHoje: 1 });
    expect(await resumoDoDia(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, hoje))
      .toEqual({ reservasPendentes: 0, reservasHoje: 0, ocorrenciasAbertas: 0, visitasFoodTruckHoje: 0 });
    const m = await novoUsuario('morador-resumo');
    await adicionarParticipante(bancos.app, ctx, { email: m.email, papeis: ['morador'] });
    expect(await resumoDoDia(bancos.app, { organizacaoId: o.id, usuarioId: m.id }, hoje))
      .toEqual({ reservasPendentes: null, reservasHoje: null, ocorrenciasAbertas: null, visitasFoodTruckHoje: null });
  });
});
