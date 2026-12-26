import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { contextoObras } from './apoio_mudanca';
import { comOrganizacao } from '../src/nucleo/db';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { cadastrarProjeto, listarProjetos, pedirExclusaoProjeto } from '../src/projetos/servico';
import { vigiarSetorObras } from '../src/projetos/vigia';

afterAll(fecharBancos);

describe('vigia do Setor de Obras', () => {
  it('aponta mudanças no setor e exclusões pedidas; respeita permissão e organização', async () => {
    const org = await novaOrganizacao(), outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'documentos'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'documentos', true);
    }
    const obras = await contextoObras(org);
    const pedidos: [string, string, string][] = [
      ['P-LONGE', '2030-07-30', 'obras'], ['P-VENCIDA', '2030-06-01', 'obras'], ['P-PERTO', '2030-06-17', 'obras'], ['P-FORA', '2030-06-11', 'administracao'],
    ];
    for (const [protocolo, data, setor] of pedidos) {
      await comOrganizacao(bancos.app, org.id, (c) => c.query(
        `INSERT INTO servicos.autorizacoes_mudanca (organizacao_id, protocolo, nome, email, unidade_identificador, data_prevista, estado, setor_atual)
         VALUES ($1, $2, 'Pessoa Sintética', 'pessoa@exemplo.test', 'Q1-L1', $3, 'aberta', $4)`, [org.id, protocolo, data, setor]));
    }
    await cadastrarProjeto(bancos.app, obras, { nome: 'Guarita', tipo: 'estrutural', data: '2030-01-01', responsavel: 'Eng. sintético', nomeArquivo: 'p.pdf', dados: Buffer.from('%PDF-1.4\nsintetico') });
    await pedirExclusaoProjeto(bancos.app, obras, (await listarProjetos(bancos.app, obras))[0].id, 'Substituído');

    const alertas = await vigiarSetorObras(bancos.app, obras, '2030-06-10');
    expect(alertas.map((a) => a.tipo)).toEqual(['mudanca_vencida', 'mudanca_proxima', 'mudanca_aguardando', 'exclusao_pedida']);

    // Administrador vê os projetos, mas não aprova mudanças.
    const admin = await vigiarSetorObras(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, '2030-06-10');
    expect(admin.map((a) => a.tipo)).toEqual(['exclusao_pedida']);
    expect(await vigiarSetorObras(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, '2030-06-10')).toEqual([]);
    const estranho = await novoUsuario('vigia-obras-sem');
    await expect(vigiarSetorObras(bancos.app, { organizacaoId: org.id, usuarioId: estranho.id }, '2030-06-10')).rejects.toThrow();
  });
});
