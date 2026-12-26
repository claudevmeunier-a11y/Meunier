import { beforeAll, describe, expect, it } from 'vitest';
import { bancos, novaOrganizacao } from './apoio';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { capturarNotas, paraAContabilidade } from '../src/fiscal/captura';
import { listarDocumentos } from '../src/fiscal/servico';
import type { Contexto } from '../src/autorizacao/permissoes';
import type { CredenciaisZoho } from '../src/servicos/zoho_mail';

/**
 * Captura: a caixa é simulada por inteiro, nada toca o Zoho de verdade.
 * O que se testa é o que a captura faz com o que encontra.
 */

let ctx: Contexto;
let deFora: Contexto;

const credenciais: CredenciaisZoho = {
  clientId: 'id', clientSecret: 'segredo', refreshToken: 'refresh',
  dominioContas: 'https://accounts.exemplo.invalid',
  dominioApi: 'https://mail.exemplo.invalid',
};

const XML_NFE = `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe35261260868950000164550070000186541004216603">
<ide><nNF>18654</nNF><serie>7</serie><mod>55</mod><dhEmi>2026-12-22T14:46:05-03:00</dhEmi></ide>
<emit><CNPJ>60868950000164</CNPJ><xNome>POSTO MONTE CARLO LTDA</xNome></emit>
<dest><CNPJ>10864303000106</CNPJ></dest>
<total><ICMSTot><vNF>257.20</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;

/** Caixa simulada: duas pastas, três mensagens, quatro anexos. */
function caixaSimulada({ quebrarAnexo = '' } = {}) {
  const anexos: Record<string, { nome: string; conteudo: string }[]> = {
    m1: [{ nome: 'nota.xml', conteudo: XML_NFE }],
    m2: [
      { nome: 'danfe.pdf', conteudo: 'pdf:danfe' },
      { nome: 'aviso.txt', conteudo: 'ignorar' },
    ],
    m3: [{ nome: 'ilegivel.pdf', conteudo: 'pdf:quebrado' }],
  };
  return async (url: string | URL | Request): Promise<Response> => {
    const u = String(url);
    const json = (corpo: unknown) => ({ ok: true, status: 200, json: async () => corpo }) as Response;
    if (u.includes('/oauth/v2/token')) return json({ access_token: 'tok' });
    if (u.endsWith('/api/accounts')) return json({ data: [{ accountId: 'c1', emailAddress: [{ mailId: 'adm@x.br' }] }] });
    if (u.endsWith('/folders')) {
      return json({ data: [
        { folderId: 'f1', folderName: 'Notas fiscais e boletos' },
        { folderId: 'f2', folderName: 'Rascunhos' },
      ] });
    }
    if (u.includes('/messages/view')) {
      if (!u.includes('folderId=f1')) return json({ data: [] });
      return json({ data: [
        { messageId: 'm1', subject: 'NF-e', fromAddress: '<a@x.br>', receivedTime: '1798022351077' },
        { messageId: 'm2', subject: 'DANFE', fromAddress: '<b@x.br>', receivedTime: '1798022351077' },
        { messageId: 'm3', subject: 'Ruim', fromAddress: '<c@x.br>', receivedTime: '1798022351077' },
      ] });
    }
    if (u.includes('/attachmentinfo')) {
      const id = u.match(/messages\/(\w+)\/attachmentinfo/)?.[1] ?? '';
      return json({ data: { message: { attachments: (anexos[id] ?? []).map((a, i) => ({
        attachmentId: `${id}-a${i}`, attachmentName: a.nome, attachmentSize: a.conteudo.length,
      })) } } });
    }
    if (u.includes('/attachments/')) {
      const [, id, i] = u.match(/attachments\/(\w+)-a(\d+)/) ?? [];
      const a = anexos[id ?? '']?.[Number(i)];
      if (!a || a.nome === quebrarAnexo) return json({ data: {} });
      return json({ data: { content: Buffer.from(a.conteudo, 'utf8').toString('base64') } });
    }
    return json({ data: [] });
  };
}

/** O PDF simulado: um texto de boleto com linha digitável válida. */
const textoDePdf = async (dados: Buffer): Promise<string> => {
  if (dados.toString('utf8') === 'pdf:quebrado') throw new Error('PDF ilegível');
  return `Local de Pagamento                       Vencimento
BANCO DE TESTE
CNPJ 74.510.785/0001-89
341-7  34191.09107 06737.050796 26371.180006 1 16870000025667`;
};

const opcoes = (extra: Record<string, unknown> = {}) => ({
  credenciais,
  buscar: caixaSimulada() as unknown as typeof fetch,
  textoDePdf,
  ...extra,
});

beforeAll(async () => {
  const org = await novaOrganizacao();
  const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos, validaDe: '2020-01-01' });
  for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
  ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const outra = await novaOrganizacao();
  deFora = { organizacaoId: org.id, usuarioId: outra.admin.id };
});

describe('varredura', () => {
  it('lê só as pastas de documentos, não a caixa inteira', async () => {
    const r = await capturarNotas(bancos.app, ctx, opcoes());
    // Três mensagens da pasta de notas; a pasta Rascunhos fica de fora.
    expect(r.mensagensVistas).toBe(3);
  });

  it('guarda o que leu e ignora anexo de formato que não sabe ler', async () => {
    const docs = await listarDocumentos(bancos.app, ctx);
    const nomes = docs.map((d) => d.arquivoNome);
    expect(nomes).toContain('nota.xml');
    expect(nomes).toContain('danfe.pdf');
    expect(nomes).not.toContain('aviso.txt');
  });

  it('lê o XML com os campos certos', async () => {
    const docs = await listarDocumentos(bancos.app, ctx);
    const nota = docs.find((d) => d.arquivoNome === 'nota.xml');
    expect(nota?.valor).toBe(257.2);
    expect(nota?.emitenteCnpj).toBe('60868950000164');
    expect(nota?.numero).toBe('18654');
  });

  it('um anexo ilegível não derruba a varredura', async () => {
    const r = await capturarNotas(bancos.app, ctx, opcoes());
    expect(r.falhas.some((f) => f.arquivo === 'ilegivel.pdf')).toBe(true);
    expect(r.anexosLidos).toBeGreaterThan(0);
  });

  it('capturar de novo não duplica', async () => {
    const antes = (await listarDocumentos(bancos.app, ctx)).length;
    const r = await capturarNotas(bancos.app, ctx, opcoes());
    const depois = (await listarDocumentos(bancos.app, ctx)).length;
    expect(depois).toBe(antes);
    expect(r.documentosNovos).toBe(0);
    expect(r.documentosRelidos).toBeGreaterThan(0);
  });

  it('registra a captura na auditoria', async () => {
    const ev = await bancos.dono.query(
      `SELECT count(*)::int AS n FROM auditoria.eventos WHERE acao = 'notas_capturadas' AND organizacao_id = $1`,
      [ctx.organizacaoId],
    );
    expect(ev.rows[0].n).toBeGreaterThan(0);
  });
});

describe('acesso', () => {
  it('sem permissão, não chega a abrir a caixa', async () => {
    let tocouNoEmail = false;
    const espiao = (async (...args: unknown[]) => {
      tocouNoEmail = true;
      return (caixaSimulada() as unknown as typeof fetch)(...(args as Parameters<typeof fetch>));
    }) as unknown as typeof fetch;
    await expect(
      capturarNotas(bancos.app, deFora, opcoes({ buscar: espiao })),
    ).rejects.toThrow();
    expect(tocouNoEmail).toBe(false);
  });
});

describe('rotina automática', () => {
  it('captura sem usuário quando o módulo financeiro está ativo', async () => {
    const autor = { organizacaoId: ctx.organizacaoId, usuarioId: null, rotina: true as const };
    const r = await capturarNotas(bancos.app, autor, opcoes({ comRepasse: true }));
    expect(r.anexosLidos).toBeGreaterThan(0);
  });

  it('não abre a caixa para organização sem o módulo', async () => {
    const semModulo = await novaOrganizacao();
    let tocouNoEmail = false;
    const espiao = (async () => { tocouNoEmail = true; throw new Error('não deveria'); }) as unknown as typeof fetch;
    const autor = { organizacaoId: semModulo.id, usuarioId: null, rotina: true as const };
    await expect(capturarNotas(bancos.app, autor, opcoes({ buscar: espiao }))).rejects.toThrow('inativo');
    expect(tocouNoEmail).toBe(false);
  });
});

describe('repasse à contabilidade', () => {
  it('reconhece o destinatário pelo domínio', () => {
    expect(paraAContabilidade('contabilidade@siscarcondominios.com.br')).toBe(true);
    expect(paraAContabilidade('  BOLETO@SiscarCondominios.com.BR ')).toBe(true);
  });

  it('não confunde um domínio parecido com o da contabilidade', () => {
    // O que importa é o domínio inteiro, não o começo nem o que contém.
    expect(paraAContabilidade('alguem@siscarcondominios.com.br.golpe.com')).toBe(false);
    expect(paraAContabilidade('alguem@falsosiscarcondominios.com.br')).toBe(false);
    expect(paraAContabilidade('siscarcondominios.com.br@outro.com')).toBe(false);
  });

  it('trata endereço vazio ou torto sem quebrar', () => {
    expect(paraAContabilidade('')).toBe(false);
    expect(paraAContabilidade('sem arroba')).toBe(false);
    expect(paraAContabilidade('@siscarcondominios.com.br')).toBe(false);
  });

  it('aceita outro domínio quando a associação trocar de administradora', () => {
    expect(paraAContabilidade('nota@outra.com.br', 'outra.com.br')).toBe(true);
    expect(paraAContabilidade('nota@siscarcondominios.com.br', 'outra.com.br')).toBe(false);
  });
});
