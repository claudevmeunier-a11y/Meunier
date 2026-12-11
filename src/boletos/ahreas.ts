// Cliente somente leitura do serviço de boletos (Ahreas / CondominioWeb).
// Credenciais vêm apenas de variáveis de ambiente (Vercel); nunca são
// registradas em log nem devolvidas ao navegador.

export type ConfigAhreas = {
  urlBase: string;
  condominio: string;
  usuario: string;
  senha: string;
  chave: string;
};

export type ParametrosBoletos = {
  bloco: string;
  unidade: string;
  vencimentoInicial: string; // AAAA-MM-DD
  vencimentoFinal: string; // AAAA-MM-DD
};

export type ReciboBoleto = {
  situacao: string;
  motivoBloqueio: string;
  codigoBarras: string;
  valor: string;
  vencimento: string;
};

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

const NAMESPACE = 'http://tempuri.org/'; // a confirmar com o WSDL real

export function escaparXml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function montarEnvelopeBoletos(c: ConfigAhreas, p: ParametrosBoletos): string {
  const campos: [string, string][] = [
    ['Condominio', c.condominio],
    ['Bloco', p.bloco],
    ['Unidade', p.unidade],
    ['Vencto_inicial', p.vencimentoInicial],
    ['Vencto_final', p.vencimentoFinal],
    ['Usuario', c.usuario],
    ['Senha', c.senha],
    ['Chave', c.chave],
  ];
  const corpo = campos.map(([nome, valor]) => `<${nome}>${escaparXml(valor)}</${nome}>`).join('');
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">' +
    '<soap:Body>' +
    `<BoletosUnidades xmlns="${NAMESPACE}">${corpo}</BoletosUnidades>` +
    '</soap:Body></soap:Envelope>'
  );
}

function valorDaTag(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? decodificarXml(m[1].trim()) : '';
}

export function decodificarXml(texto: string): string {
  return texto
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export function lerRecibos(xml: string): ReciboBoleto[] {
  const blocos = xml.match(/<(?:Recibo|recibo)>[\s\S]*?<\/(?:Recibo|recibo)>/g) ?? [];
  return blocos.map((b) => ({
    situacao: valorDaTag(b, 'situacao'),
    motivoBloqueio: valorDaTag(b, 'motivo_bloqueio_boleto'),
    codigoBarras: valorDaTag(b, 'codigo_barras'),
    valor: valorDaTag(b, 'valor'),
    vencimento: valorDaTag(b, 'vencimento'),
  }));
}

export async function consultarBoletosUnidade(
  c: ConfigAhreas,
  p: ParametrosBoletos,
  fetchFn: FetchFn = fetch,
): Promise<ReciboBoleto[]> {
  const resposta = await fetchFn(`${c.urlBase.replace(/\/$/, '')}/wsDocumentos.asmx`, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${NAMESPACE}BoletosUnidades"`,
    },
    body: montarEnvelopeBoletos(c, p),
  });
  if (!resposta.ok) {
    // Não inclui o corpo da resposta: pode conter eco de credenciais.
    throw new Error(`Serviço de boletos respondeu ${resposta.status}`);
  }
  return lerRecibos(await resposta.text());
}
