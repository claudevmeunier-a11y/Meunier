import { describe, expect, it, vi } from 'vitest';
import {
  baixarAnexo,
  dataDoZoho,
  endereco,
  ErroZoho,
  lerCredenciais,
  listarAnexos,
  listarMensagens,
  listarPastas,
  obterConta,
  obterToken,
  type CredenciaisZoho,
} from '../src/servicos/zoho_mail';

/** Cliente do Zoho: tudo com respostas simuladas, nada toca a caixa de verdade. */

const credenciais: CredenciaisZoho = {
  clientId: 'id-de-teste',
  clientSecret: 'segredo-de-teste',
  refreshToken: 'refresh-de-teste',
  dominioContas: 'https://accounts.exemplo.invalid',
  dominioApi: 'https://mail.exemplo.invalid',
};

const resposta = (corpo: unknown, ok = true, status = 200) =>
  ({ ok, status, json: async () => corpo }) as Response;

describe('credenciais', () => {
  it('diz quais faltam, em vez de falhar sem explicação', () => {
    expect(() => lerCredenciais({ ZOHO_CLIENT_ID: 'x' })).toThrow(
      /ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN/,
    );
  });

  it('usa o domínio .com quando nenhum é informado', () => {
    const c = lerCredenciais({
      ZOHO_CLIENT_ID: 'a', ZOHO_CLIENT_SECRET: 'b', ZOHO_REFRESH_TOKEN: 'c',
    });
    expect(c.dominioContas).toBe('https://accounts.zoho.com');
    expect(c.dominioApi).toBe('https://mail.zoho.com');
  });

  it('respeita outro domínio, para conta fora do Brasil', () => {
    const c = lerCredenciais({
      ZOHO_CLIENT_ID: 'a', ZOHO_CLIENT_SECRET: 'b', ZOHO_REFRESH_TOKEN: 'c',
      ZOHO_DOMINIO_CONTAS: 'https://accounts.zoho.eu', ZOHO_DOMINIO_API: 'https://mail.zoho.eu',
    });
    expect(c.dominioApi).toBe('https://mail.zoho.eu');
  });
});

describe('token', () => {
  it('troca o refresh token por um token de acesso', async () => {
    const buscar = vi.fn(async () => resposta({ access_token: 'token-novo' }));
    expect(await obterToken(credenciais, buscar as unknown as typeof fetch)).toBe('token-novo');
    const [url, init] = buscar.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://accounts.exemplo.invalid/oauth/v2/token');
    expect(init.method).toBe('POST');
    expect(String(init.body)).toContain('grant_type=refresh_token');
  });

  it('reconhece a recusa que o Zoho manda com status 200', async () => {
    const buscar = vi.fn(async () => resposta({ error: 'invalid_code' }));
    await expect(obterToken(credenciais, buscar as unknown as typeof fetch)).rejects.toThrow(ErroZoho);
  });

  it('falha quando o Zoho responde erro de rede', async () => {
    const buscar = vi.fn(async () => resposta({}, false, 401));
    await expect(obterToken(credenciais, buscar as unknown as typeof fetch)).rejects.toThrow(/401/);
  });
});

describe('leitura da caixa', () => {
  const comToken = (corpo: unknown) =>
    vi.fn(async () => resposta(corpo)) as unknown as typeof fetch;

  it('lê a conta e os endereços', async () => {
    const buscar = comToken({ data: [{ accountId: '123', emailAddress: [{ mailId: 'adm@x.br' }] }] });
    const c = await obterConta({ credenciais, buscar, token: 't' });
    expect(c).toEqual({ accountId: '123', enderecos: ['adm@x.br'] });
  });

  it('lista as pastas', async () => {
    const buscar = comToken({ data: [{ folderId: '9', folderName: 'Notas fiscais e boletos' }] });
    const p = await listarPastas('123', { credenciais, buscar, token: 't' });
    expect(p).toEqual([{ folderId: '9', nome: 'Notas fiscais e boletos' }]);
  });

  it('pede só mensagens com anexo', async () => {
    const buscar = vi.fn(async () => resposta({ data: [] }));
    await listarMensagens('123', { folderId: '9' }, {
      credenciais, buscar: buscar as unknown as typeof fetch, token: 't',
    });
    expect(String((buscar.mock.calls[0] as unknown as [string])[0])).toContain('hasAttachment=true');
  });

  it('normaliza remetente e data da mensagem', async () => {
    const buscar = comToken({
      data: [{ messageId: '7', subject: 'NF 123', fromAddress: '"Fornecedor" <Vendas@Exemplo.BR>', receivedTime: '1798022351077' }],
    });
    const m = await listarMensagens('123', { folderId: '9' }, { credenciais, buscar, token: 't' });
    expect(m[0]).toEqual({
      messageId: '7', assunto: 'NF 123', remetente: 'vendas@exemplo.br', recebidoEm: '2026-12-23',
      destinatario: '',
    });
  });

  it('nos enviados, lê o destinatário e a hora de envio', async () => {
    // A pasta de enviados não traz receivedTime: quem data a mensagem é o envio.
    const buscar = comToken({
      data: [{
        messageId: '8', subject: 'Encaminhando NF 123',
        toAddress: '"Contabilidade" <Contabilidade@Exemplo.BR>', sentDateInGMT: '1798022351077',
      }],
    });
    const m = await listarMensagens('123', { folderId: '9' }, { credenciais, buscar, token: 't' });
    expect(m[0]!.destinatario).toBe('contabilidade@exemplo.br');
    expect(m[0]!.recebidoEm).toBe('2026-12-23');
  });

  it('lista os anexos de uma mensagem', async () => {
    const buscar = comToken({
      data: { message: { attachments: [{ attachmentId: 'a1', attachmentName: 'nota.xml', attachmentSize: 8468 }] } },
    });
    const a = await listarAnexos('123', '7', { credenciais, buscar, token: 't' });
    expect(a).toEqual([{ attachmentId: 'a1', nome: 'nota.xml', bytes: 8468 }]);
  });

  it('baixa o anexo decodificando o base64', async () => {
    const buscar = comToken({ data: { content: Buffer.from('conteúdo da nota').toString('base64') } });
    const b = await baixarAnexo('123', '7', 'a1', { credenciais, buscar, token: 't' });
    expect(b.toString('utf8')).toBe('conteúdo da nota');
  });

  it('não inventa conteúdo quando o anexo vem vazio', async () => {
    const buscar = comToken({ data: {} });
    await expect(baixarAnexo('123', '7', 'a1', { credenciais, buscar, token: 't' })).rejects.toThrow(ErroZoho);
  });
});

describe('normalizações', () => {
  it('tira o nome do endereço', () => {
    expect(endereco('"Grupo Arsi" <administrativo@grupoarsi.com.br>')).toBe('administrativo@grupoarsi.com.br');
    expect(endereco('simples@exemplo.br')).toBe('simples@exemplo.br');
  });

  it('converte o horário do Zoho em data', () => {
    expect(dataDoZoho('1798022351077')).toBe('2026-12-23');
    expect(dataDoZoho(undefined)).toBe('');
    expect(dataDoZoho('0')).toBe('');
  });
});
