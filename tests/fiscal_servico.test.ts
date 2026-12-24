import { beforeAll, describe, expect, it } from 'vitest';
import { bancos, novaOrganizacao } from './apoio';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { listarDocumentos, registrarDocumento, resumoPorCompetencia, impressao } from '../src/fiscal/servico';
import type { Contexto } from '../src/autorizacao/permissoes';

/** Documentos fiscais: quem pode ver, o que não duplica e o que soma por competência. */

let ctx: Contexto;
let semPermissao: Contexto;

const documento = (n: string, valor: number | null, competencia: string | null) => ({
  tipo: 'nfe' as const,
  emitenteNome: `Fornecedor ${n}`,
  emitenteCnpj: '74510785000189',
  numero: n,
  serie: '1',
  chaveAcesso: '',
  emissao: competencia ? competencia.replace(/-01$/, '-15') : null,
  vencimento: null,
  valor,
  competencia,
  origem: 'email' as const,
  origemReferencia: `msg-${n}`,
  arquivoNome: `nota-${n}.pdf`,
  conteudo: Buffer.from(`conteudo da nota ${n}`),
  texto: `NOTA ${n}`,
  pendencia: valor === null ? 'conferir: valor' : '',
});

beforeAll(async () => {
  const org = await novaOrganizacao();
  // A permissão só vale com o módulo ativo: ocultar menu não é controle de acesso.
  const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
  await criarLicenca(bancos.plataforma, {
    organizacaoId: org.id,
    tipo: 'especial',
    modulos,
    validaDe: '2020-01-01',
  });
  for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
  ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const outro = await novaOrganizacao();
  semPermissao = { organizacaoId: org.id, usuarioId: outro.admin.id };
});

describe('impressão do arquivo', () => {
  it('é a mesma para o mesmo conteúdo e muda com qualquer alteração', () => {
    expect(impressao(Buffer.from('nota'))).toBe(impressao(Buffer.from('nota')));
    expect(impressao(Buffer.from('nota'))).not.toBe(impressao(Buffer.from('notb')));
  });
});

describe('registro', () => {
  it('grava um documento e devolve que é novo', async () => {
    const r = await registrarDocumento(bancos.app, ctx, documento('1001', 500, '2026-11-01'));
    expect(r.novo).toBe(true);
    expect(r.id).toBeTruthy();
  });

  it('o mesmo anexo não entra duas vezes', async () => {
    const primeiro = await registrarDocumento(bancos.app, ctx, documento('1002', 300, '2026-11-01'));
    const repetido = await registrarDocumento(bancos.app, ctx, documento('1002', 300, '2026-11-01'));
    expect(repetido.novo).toBe(false);
    expect(repetido.id).toBe(primeiro.id);
  });

  it('uma leitura melhor corrige o que estava pendente', async () => {
    const semValor = { ...documento('1003', null, null), conteudo: Buffer.from('mesmo arquivo 1003') };
    await registrarDocumento(bancos.app, ctx, semValor);
    const comValor = { ...documento('1003', 742.5, '2026-11-01'), conteudo: Buffer.from('mesmo arquivo 1003') };
    await registrarDocumento(bancos.app, ctx, comValor);
    const lista = await listarDocumentos(bancos.app, ctx, { competencia: '2026-11-01' });
    const achado = lista.find((d) => d.numero === '1003');
    expect(achado?.valor).toBe(742.5);
    expect(achado?.pendencia).toBe('');
  });

  it('recusa valor negativo', async () => {
    await expect(registrarDocumento(bancos.app, ctx, documento('1004', -1, '2026-11-01'))).rejects.toThrow();
  });

  it('registra o evento na auditoria', async () => {
    const r = await registrarDocumento(bancos.app, ctx, documento('1005', 90, '2026-11-01'));
    const ev = await bancos.dono.query(
      `SELECT acao FROM auditoria.eventos WHERE alvo_id = $1 AND alvo_tipo = 'documento_fiscal'`,
      [r.id],
    );
    expect(ev.rows.map((l) => l.acao)).toContain('documento_fiscal_registrado');
  });
});

describe('acesso', () => {
  it('quem não participa da organização não registra', async () => {
    await expect(
      registrarDocumento(bancos.app, semPermissao, documento('9001', 10, '2026-11-01')),
    ).rejects.toThrow();
  });

  it('quem não participa da organização não lista', async () => {
    await expect(listarDocumentos(bancos.app, semPermissao)).rejects.toThrow();
  });
});

describe('listagem e resumo', () => {
  it('filtra por competência', async () => {
    await registrarDocumento(bancos.app, ctx, documento('2001', 100, '2026-10-01'));
    const outubro = await listarDocumentos(bancos.app, ctx, { competencia: '2026-10-01' });
    expect(outubro.every((d) => d.competencia === '2026-10-01')).toBe(true);
    expect(outubro.some((d) => d.numero === '2001')).toBe(true);
  });

  it('lista só os pendentes quando pedido', async () => {
    await registrarDocumento(bancos.app, ctx, documento('2002', null, '2026-10-01'));
    const pendentes = await listarDocumentos(bancos.app, ctx, { pendentes: true });
    expect(pendentes.length).toBeGreaterThan(0);
    expect(pendentes.every((d) => d.pendencia !== '')).toBe(true);
  });

  it('soma por competência e conta os pendentes', async () => {
    const resumo = await resumoPorCompetencia(bancos.app, ctx);
    const outubro = resumo.find((r) => r.competencia === '2026-10-01');
    expect(outubro?.documentos).toBe(2);
    expect(outubro?.total).toBe(100);
    expect(outubro?.pendentes).toBe(1);
  });
});
