import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { adicionarParticipante } from '../src/identidade/participacoes';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { comOrganizacao } from '../src/nucleo/db';
import { vigiarSetorObras } from '../src/projetos/vigia';
import {
  abrirProcessoObra, agirNoProcessoObra, anexarDocumentoObra, baixarDocumentoObra, detalheProcessoObra, listarProcessosObra,
} from '../src/obras/processos';

const app = bancos.app;
const PDF = Buffer.from('%PDF-1.4\nprojeto sintetico');

afterAll(fecharBancos);

describe('processo de obra', () => {
  it('vai do envio pelo morador à conclusão, com parecer do Jurídico e isolamento', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'documentos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'documentos', true);
    const conta = async (papel: string) => {
      const u = await novoUsuario(`obra-${papel}`);
      await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: [papel] });
      return { organizacaoId: org.id, usuarioId: u.id };
    };
    const morador = await conta('morador'), vizinho = await conta('morador'), obras = await conta('obras'), juridico = await conta('juridico');
    const unidadeId = await comOrganizacao(app, org.id, async (c) => {
      const u = (await c.query("INSERT INTO cadastro.unidades (organizacao_id, tipo, identificador) VALUES ($1, 'lote', 'Q1-L1') RETURNING id", [org.id])).rows[0].id as string;
      await c.query("INSERT INTO cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo) VALUES ($1, $2, $3, 'proprietario')", [org.id, u, morador.usuarioId]);
      return u;
    });
    const pedido = { unidadeId, titulo: 'Ampliação da varanda', descricao: 'Obra sintética', arquivos: [{ tipo: 'projeto', nome: 'p.pdf', dados: PDF }] };

    await expect(abrirProcessoObra(app, vizinho, pedido)).rejects.toThrow('sua própria casa');
    await expect(abrirProcessoObra(app, morador, { ...pedido, arquivos: [] })).rejects.toThrow('Anexe o projeto');
    const { id } = await abrirProcessoObra(app, morador, pedido);

    expect(await listarProcessosObra(app, vizinho, 'morador')).toEqual([]);
    expect(await detalheProcessoObra(app, vizinho, id, 'morador')).toBeNull();
    await expect(listarProcessosObra(app, morador, 'setores')).rejects.toThrow();
    expect(await listarProcessosObra(app, juridico, 'setores')).toEqual([]);
    expect((await vigiarSetorObras(app, obras, '2030-01-01')).map((a) => a.tipo)).toEqual(['processo_conferencia']);

    await expect(agirNoProcessoObra(app, morador, id, 'aprovar', '')).rejects.toThrow();
    await agirNoProcessoObra(app, obras, id, 'pedir_complemento', 'Falta a ART');
    await expect(agirNoProcessoObra(app, obras, id, 'aprovar', '')).rejects.toThrow('etapa atual');
    await expect(agirNoProcessoObra(app, vizinho, id, 'responder', 'x')).rejects.toThrow();
    await anexarDocumentoObra(app, morador, id, { tipo: 'art_rrt', nome: 'art.pdf', dados: PDF });
    await agirNoProcessoObra(app, morador, id, 'responder', 'ART anexada');
    await agirNoProcessoObra(app, obras, id, 'enviar_juridico', 'Confirmar regra do regulamento');
    await agirNoProcessoObra(app, juridico, id, 'parecer', 'Sem impedimento');
    await agirNoProcessoObra(app, obras, id, 'aprovar', '');
    await agirNoProcessoObra(app, obras, id, 'iniciar', '');
    await agirNoProcessoObra(app, obras, id, 'vistoria', 'Fundação conforme');
    await agirNoProcessoObra(app, obras, id, 'concluir', 'Vistoria final conforme');

    const d = (await detalheProcessoObra(app, morador, id, 'morador'))!;
    expect(d.etapa).toBe('concluido');
    expect(d.historico).toHaveLength(10);
    expect(d.historico.every((h) => h.autor === '')).toBe(true);
    expect(await listarProcessosObra(app, juridico, 'setores')).toHaveLength(1);
    await expect(baixarDocumentoObra(app, vizinho, d.documentos[0]!.id, 'morador')).resolves.toBeNull();
    expect((await baixarDocumentoObra(app, obras, d.documentos[0]!.id, 'setores'))!.dados.equals(PDF)).toBe(true);
    await expect(anexarDocumentoObra(app, morador, id, { tipo: 'outro', nome: 'x.pdf', dados: PDF })).rejects.toThrow('encerrado');
  });
});
