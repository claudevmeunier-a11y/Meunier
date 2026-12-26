import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { adicionarParticipante } from '../src/identidade/participacoes';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { comOrganizacao } from '../src/nucleo/db';
import { vigiarSetorObras } from '../src/projetos/vigia';
import { carregarManual, painelFiscalizacao } from '../src/obras/fiscalizacao';
import { incluirNaAgenda, painelAgenda, proximaVisita, retirarDaAgenda, visitaComPendencia, visitaSemPendencia } from '../src/obras/agenda';
import { visitasDoCalendario } from '../src/obras/painel';

const app = bancos.app;

afterAll(fecharBancos);

describe('agenda de vistorias', () => {
  it('marca a próxima visita uma semana depois, pulando dia sem expediente', () => {
    expect(proximaVisita('2027-03-01')).toBe('2027-03-08');
    expect(proximaVisita('2026-12-25')).toBe('2027-01-04'); // 1º/1 é feriado, seguido de fim de semana
  });

  it('registra visita com e sem pendência, avisa a vencida e isola a organização', async () => {
    const preparar = async () => {
      const org = await novaOrganizacao();
      await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'documentos'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, org.id, 'documentos', true);
      const conta = async (papel: string) => {
        const u = await novoUsuario(`agenda-${papel}`);
        await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: [papel] });
        return { organizacaoId: org.id, usuarioId: u.id };
      };
      const unidadeId = await comOrganizacao(app, org.id, async (c) =>
        (await c.query("INSERT INTO cadastro.unidades (organizacao_id, tipo, identificador) VALUES ($1, 'lote', 'Q1-L1') RETURNING id", [org.id])).rows[0].id as string);
      return { conta, unidadeId };
    };
    const a = await preparar(), b = await preparar();
    const obras = await a.conta('obras'), morador = await a.conta('morador'), outra = await b.conta('obras');
    const { unidadeId } = a;

    await carregarManual(app, obras);
    await expect(painelAgenda(app, morador)).rejects.toThrow();
    await expect(visitaSemPendencia(app, obras, unidadeId, '2027-03-01')).rejects.toThrow('fora da agenda');
    await expect(incluirNaAgenda(app, outra, { unidadeId, tipo: 'obra', data: '2027-03-01' }, '2027-03-01')).rejects.toThrow('não encontrada');
    await incluirNaAgenda(app, obras, { unidadeId, tipo: 'reforma', data: '2027-03-01' }, '2027-03-01');
    expect((await painelAgenda(app, outra)).locais).toEqual([]);
    await expect(visitaSemPendencia(app, outra, unidadeId, '2027-03-01')).rejects.toThrow('fora da agenda');
    expect((await vigiarSetorObras(app, obras, '2027-03-02')).map((x) => x.tipo)).toEqual(['vistoria_vencida']);

    await visitaSemPendencia(app, obras, unidadeId, '2027-03-02');
    await expect(visitaSemPendencia(app, obras, unidadeId, '2027-03-02')).rejects.toThrow('já foi registrada');
    expect((await painelAgenda(app, obras)).locais[0]).toMatchObject({ proximaEm: '2027-03-09', ultimaEm: '2027-03-02', ultimoResultado: 'sem_pendencia' });

    const pendencia = { unidadeId, codigo: 'OB-01', descricao: 'Pendência sintética' };
    await expect(visitaComPendencia(app, obras, { ...pendencia, codigo: 'JU-01' }, '2027-03-09')).rejects.toThrow('obra');
    await expect(visitaComPendencia(app, obras, { ...pendencia, descricao: ' ' }, '2027-03-09')).rejects.toThrow('Descreva');
    await visitaComPendencia(app, obras, pendencia, '2027-03-09');
    expect((await painelAgenda(app, obras)).locais[0]).toMatchObject({ proximaEm: '2027-03-16', ultimoResultado: 'com_pendencia' });
    expect((await painelFiscalizacao(app, obras)).casos).toHaveLength(1);

    await retirarDaAgenda(app, obras, unidadeId);
    const fim = await painelAgenda(app, obras);
    expect(fim.locais).toEqual([]);
    expect(fim.unidades.map((u) => u.id)).toContain(unidadeId);
  });
});

describe('calendário do Setor de Obras', () => {
  it('junta as visitas por dia e mostra as vencidas primeiro', () => {
    const { linhas, vencidas } = visitasDoCalendario([{ proximaEm: '2027-03-01' }, { proximaEm: '2027-03-05' }, { proximaEm: '2027-03-05' }], '2027-03-02');
    expect(vencidas).toBe(1);
    expect(linhas.map((l) => `${l.quando}: ${l.titulo}`)).toEqual(['atraso: 1 vistoria vencida', 'sex 5: 2 vistorias']);
  });
});
