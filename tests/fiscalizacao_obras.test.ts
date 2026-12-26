import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { adicionarParticipante } from '../src/identidade/participacoes';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { comOrganizacao } from '../src/nucleo/db';
import { vigiarSetorObras } from '../src/projetos/vigia';
import { horarioDeMudanca, somarDiasUteis } from '../src/obras/calendario';
import {
  agirNaFiscalizacao, baixarAnexoFiscalizacao, carregarManual, detalheFiscalizacao, painelFiscalizacao, registrarOrientacao,
} from '../src/obras/fiscalizacao';

const app = bancos.app;

afterAll(fecharBancos);

describe('calendário de Mirassol', () => {
  it('pula fins de semana, feriados, Carnaval e datas móveis', () => {
    expect(somarDiasUteis('2026-12-24', 3)).toBe('2026-12-30'); // Natal e fim de semana
    expect(somarDiasUteis('2027-02-05', 1)).toBe('2027-02-10'); // Carnaval
    expect(somarDiasUteis('2027-03-25', 1)).toBe('2027-03-29'); // Sexta-feira Santa
    expect(somarDiasUteis('2027-05-26', 1)).toBe('2027-05-28'); // Corpus Christi
    expect(horarioDeMudanca('2027-09-08')).toBeNull(); // Mirassol
    expect(horarioDeMudanca('2027-06-11')).toBe('07h00 às 15h00');
    expect(horarioDeMudanca('2027-06-10')).toBe('07h00 às 15h30');
  });
});

describe('fiscalização de obras', () => {
  it('segue orientação, notificação, multa e extrajudicial, com prazos e valores', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'documentos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'documentos', true);
    const conta = async (papel: string) => {
      const u = await novoUsuario(`fisc-${papel}`);
      await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: [papel] });
      return { organizacaoId: org.id, usuarioId: u.id };
    };
    const obras = await conta('obras'), juridico = await conta('juridico'), morador = await conta('morador');
    const unidadeId = await comOrganizacao(app, org.id, async (c) =>
      (await c.query("INSERT INTO cadastro.unidades (organizacao_id, tipo, identificador) VALUES ($1, 'lote', 'Q1-L1') RETURNING id", [org.id])).rows[0].id as string);

    await carregarManual(app, obras);
    expect((await painelFiscalizacao(app, obras)).infracoes).toHaveLength(19);
    await expect(painelFiscalizacao(app, morador)).rejects.toThrow();

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const novo = { unidadeId, codigo: 'OB-01', descricao: 'Obra sintética sem projeto', data: '2027-03-01', anexo: { nome: 'foto.png', dados: png } };
    await expect(registrarOrientacao(app, juridico, novo, '2027-03-01')).rejects.toThrow('outro setor');
    const id = await registrarOrientacao(app, obras, novo, '2027-03-01');
    expect(await detalheFiscalizacao(app, juridico, id)).toBeNull();
    expect((await vigiarSetorObras(app, obras, '2027-03-08')).map((a) => a.tipo)).toEqual(['fiscalizacao']);

    const agir = (ctx: typeof obras, acao: string, hoje: string, extra = {}) => agirNaFiscalizacao(app, ctx, id, { acao, ...extra }, hoje);
    await expect(agir(obras, 'multar', '2027-03-08')).rejects.toThrow('etapa atual');
    await agir(obras, 'notificar', '2027-03-08');
    expect((await vigiarSetorObras(app, obras, '2027-03-12'))[0]!.texto).toContain('Correios');
    await agir(obras, 'receber', '2027-03-09', { meio: 'encomendas', data: '2027-03-09' });
    expect((await detalheFiscalizacao(app, obras, id))!.caso.prazoFim).toBe('2027-03-16');

    const multa = { taxa: '500,00', multiplicador: 3, reincidencia: true, assinada: true };
    await expect(agir(obras, 'multar', '2027-03-16', multa)).rejects.toThrow('etapa atual');
    await expect(agir(obras, 'multar', '2027-03-17', { ...multa, assinada: false })).rejects.toThrow('Presidente');
    await expect(agir(obras, 'multar', '2027-03-17', { ...multa, multiplicador: 11 })).rejects.toThrow('1 a 10');
    await agir(obras, 'multar', '2027-03-17', multa);
    let d = (await detalheFiscalizacao(app, juridico, id))!;
    expect(d.historico.at(-1)).toMatchObject({ valorCentavos: 300000, vencimento: '2027-04-01' });

    await expect(agir(obras, 'multar', '2027-03-26', multa)).rejects.toThrow('etapa atual');
    await agir(obras, 'multar', '2027-03-27', multa); // nova multa após 10 dias corridos
    await expect(agir(obras, 'extrajudicial', '2027-03-28', { mensagem: 'x' })).rejects.toThrow('etapa atual');
    await agir(juridico, 'extrajudicial', '2027-03-28', { mensagem: 'Notificação sintética' });
    await agir(obras, 'regularizar', '2027-04-02', { mensagem: 'Obra regularizada' });

    d = (await detalheFiscalizacao(app, obras, id))!;
    expect(d.caso.etapa).toBe('regularizada');
    expect((await baixarAnexoFiscalizacao(app, obras, d.historico[0]!.id))!.dados.equals(png)).toBe(true);
    await expect(baixarAnexoFiscalizacao(app, morador, d.historico[0]!.id)).rejects.toThrow();
    const outra = await novaOrganizacao();
    await expect(painelFiscalizacao(app, { organizacaoId: outra.id, usuarioId: obras.usuarioId })).rejects.toThrow();
  });
});
