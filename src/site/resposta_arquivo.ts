/**
 * Resposta HTTP padrão para documentos protegidos. "visualizar" entrega o arquivo para o visualizador interno
 * (inline, sem download automático); "baixar" força o download. Nunca fica em cache compartilhado.
 */
export type ModoArquivo = 'visualizar' | 'baixar';

export function modoDaUrl(req: Request): ModoArquivo {
  return new URL(req.url).searchParams.get('modo') === 'visualizar' ? 'visualizar' : 'baixar';
}

export function respostaArquivo(arquivo: { nome: string; tipo: string; dados: Buffer | Uint8Array }, modo: ModoArquivo): Response {
  const nome = arquivo.nome.replace(/["\r\n\\]/g, '_');
  return new Response(new Uint8Array(arquivo.dados), {
    headers: {
      'Content-Type': arquivo.tipo,
      'Content-Disposition': `${modo === 'visualizar' ? 'inline' : 'attachment'}; filename="${nome}"; filename*=UTF-8''${encodeURIComponent(arquivo.nome)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
