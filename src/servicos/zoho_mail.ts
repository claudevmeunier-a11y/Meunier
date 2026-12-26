/**
 * Cliente do Zoho Mail para a caixa da administração.
 *
 * O acesso é só de leitura: o sistema lê mensagens e baixa anexos, nunca
 * escreve, move ou apaga nada na caixa. A autenticação é de Self Client, o
 * tipo que o Zoho recomenda para trabalho de fundo sem ninguém operando:
 * um refresh token de longa duração troca-se por um token de acesso de uma
 * hora, a cada vez que é preciso.
 *
 * As credenciais vêm do ambiente e nunca ficam no repositório.
 */

export type CredenciaisZoho = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  /** Domínio da conta: .com no Brasil, .eu na Europa, e assim por diante. */
  dominioContas: string;
  dominioApi: string;
};

export type Buscar = typeof fetch;

export class ErroZoho extends Error {}

/** Lê as credenciais do ambiente, dizendo qual falta quando falta. */
export function lerCredenciais(env: Record<string, string | undefined> = process.env): CredenciaisZoho {
  const faltando = (['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REFRESH_TOKEN'] as const).filter(
    (n) => !env[n],
  );
  if (faltando.length) {
    throw new ErroZoho(`Credenciais do Zoho ausentes: ${faltando.join(', ')}`);
  }
  return {
    clientId: env.ZOHO_CLIENT_ID as string,
    clientSecret: env.ZOHO_CLIENT_SECRET as string,
    refreshToken: env.ZOHO_REFRESH_TOKEN as string,
    dominioContas: env.ZOHO_DOMINIO_CONTAS ?? 'https://accounts.zoho.com',
    dominioApi: env.ZOHO_DOMINIO_API ?? 'https://mail.zoho.com',
  };
}

/** Troca o refresh token por um token de acesso, que vale uma hora. */
export async function obterToken(c: CredenciaisZoho, buscar: Buscar = fetch): Promise<string> {
  const corpo = new URLSearchParams({
    refresh_token: c.refreshToken,
    client_id: c.clientId,
    client_secret: c.clientSecret,
    grant_type: 'refresh_token',
  });
  const r = await buscar(`${c.dominioContas}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: corpo.toString(),
  });
  if (!r.ok) throw new ErroZoho(`Falha ao renovar o token do Zoho (${r.status})`);
  const j = (await r.json()) as { access_token?: string; error?: string };
  // O Zoho devolve 200 com um campo "error" quando o refresh token não serve mais.
  if (j.error) throw new ErroZoho(`Zoho recusou o refresh token: ${j.error}`);
  if (!j.access_token) throw new ErroZoho('Zoho não devolveu token de acesso');
  return j.access_token;
}

type Opcoes = { credenciais?: CredenciaisZoho; buscar?: Buscar; token?: string };

async function chamar<T>(caminho: string, o: Opcoes): Promise<T> {
  const buscar = o.buscar ?? fetch;
  const c = o.credenciais ?? lerCredenciais();
  const token = o.token ?? (await obterToken(c, buscar));
  const r = await buscar(`${c.dominioApi}/api${caminho}`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}`, Accept: 'application/json' },
  });
  if (!r.ok) throw new ErroZoho(`Zoho respondeu ${r.status} em ${caminho}`);
  const j = (await r.json()) as { data?: T };
  if (j.data === undefined) throw new ErroZoho(`Resposta do Zoho sem dados em ${caminho}`);
  return j.data;
}

export type ContaZoho = { accountId: string; enderecos: string[] };

/** A conta ligada, que é a caixa da administração. */
export async function obterConta(o: Opcoes = {}): Promise<ContaZoho> {
  const d = await chamar<{ accountId: string; emailAddress?: { mailId: string }[] }[]>(
    '/accounts',
    o,
  );
  const primeira = d[0];
  if (!primeira) throw new ErroZoho('Nenhuma conta disponível no Zoho');
  return {
    accountId: primeira.accountId,
    enderecos: (primeira.emailAddress ?? []).map((e) => e.mailId),
  };
}

export type PastaZoho = { folderId: string; nome: string };

export async function listarPastas(accountId: string, o: Opcoes = {}): Promise<PastaZoho[]> {
  const d = await chamar<{ folderId: string; folderName: string }[]>(
    `/accounts/${encodeURIComponent(accountId)}/folders`,
    o,
  );
  return d.map((f) => ({ folderId: f.folderId, nome: f.folderName }));
}

export type MensagemZoho = {
  messageId: string;
  assunto: string;
  remetente: string;
  recebidoEm: string;
  /** Para quem foi, quando a mensagem é de uma pasta de enviados. */
  destinatario: string;
};

/** Mensagens com anexo de uma pasta, da mais recente para a mais antiga. */
export async function listarMensagens(
  accountId: string,
  { folderId, limite = 200, inicio = 1 }: { folderId: string; limite?: number; inicio?: number },
  o: Opcoes = {},
): Promise<MensagemZoho[]> {
  const q = new URLSearchParams({
    folderId,
    hasAttachment: 'true',
    limit: String(limite),
    start: String(inicio),
  });
  const d = await chamar<
    {
      messageId: string;
      subject?: string;
      fromAddress?: string;
      receivedTime?: string;
      toAddress?: string;
      ccAddress?: string;
      sentDateInGMT?: string;
    }[]
  >(`/accounts/${encodeURIComponent(accountId)}/messages/view?${q}`, o);
  return d.map((m) => ({
    messageId: m.messageId,
    assunto: m.subject ?? '',
    remetente: endereco(m.fromAddress ?? ''),
    // Numa pasta de enviados não há hora de recebimento: vale a de envio.
    recebidoEm: dataDoZoho(m.receivedTime ?? m.sentDateInGMT),
    // Todos os destinatários, inclusive os em cópia.
    destinatario: enderecos(`${m.toAddress ?? ''},${m.ccAddress ?? ''}`),
  }));
}

/** O Zoho devolve o remetente como "Nome" <caixa@dominio>: só o endereço interessa. */
export function endereco(bruto: string): string {
  const m = bruto.match(/<([^>]+)>/);
  return (m ? m[1] : bruto).trim().toLowerCase();
}

/** Os endereços de uma lista de destinatários, separados por vírgula. */
export function enderecos(bruto: string): string {
  return (bruto.toLowerCase().replace(/&(lt|gt|quot);/g, ' ').match(/[^\s,;<>"']+@[^\s,;<>"']+/g) ?? []).join(',');
}

/** O horário vem em milissegundos desde a época, às vezes como texto. */
export function dataDoZoho(bruto: string | number | undefined): string {
  const n = Number(bruto);
  if (!Number.isFinite(n) || n <= 0) return '';
  return new Date(n).toISOString().slice(0, 10);
}

export type AnexoZoho = { attachmentId: string; nome: string; bytes: number };

export async function listarAnexos(
  accountId: string,
  messageId: string,
  o: Opcoes = {},
): Promise<AnexoZoho[]> {
  const d = await chamar<{
    message?: { attachments?: { attachmentId: string; attachmentName: string; attachmentSize: number }[] };
  }>(`/accounts/${encodeURIComponent(accountId)}/folders/messages/${encodeURIComponent(messageId)}/attachmentinfo`, o);
  return (d.message?.attachments ?? []).map((a) => ({
    attachmentId: a.attachmentId,
    nome: a.attachmentName,
    bytes: a.attachmentSize,
  }));
}

/** Conteúdo de um anexo. O Zoho devolve o binário em base64. */
export async function baixarAnexo(
  accountId: string,
  messageId: string,
  attachmentId: string,
  o: Opcoes = {},
): Promise<Buffer> {
  const d = await chamar<{ content?: string }>(
    `/accounts/${encodeURIComponent(accountId)}/folders/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
    o,
  );
  if (!d.content) throw new ErroZoho('Anexo sem conteúdo');
  return Buffer.from(d.content, 'base64');
}
