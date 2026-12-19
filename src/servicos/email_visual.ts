import { htmlLembrete, type DadosLembrete } from './email_lembrete';
/**
 * Versão visual (HTML) dos avisos por e-mail do Food Truck: cabeçalho verde com a logo do Golden Park,
 * texto do aviso e botão para o portal. O texto simples continua indo junto como alternativa.
 * Só HTML compatível com clientes de e-mail: tabelas e estilos em linha, sem scripts nem CSS externo.
 */
const URL_SITE_PADRAO = 'https://www.goldenpark.eco.br';
const VERDE = '#1f3a2c';
const DOURADO = '#c9a24a';

function escapar(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function siteBase(): string {
  const u = (process.env.MEUNIER_URL_PUBLICA ?? '').trim().replace(/\/+$/, '');
  return /^https:\/\//.test(u) ? u : URL_SITE_PADRAO;
}

/** Links do texto viram links clicáveis; o primeiro link do portal vira o botão. */
export function htmlDoAviso(assunto: string, texto: string, acoes?: { confirmar: string; cancelar: string }): string {
  const base = siteBase();
  const logo = `${base}/marca/logo-email.png`;
  const urlRe = /(https:\/\/[^\s<]+)/g;
  const linkBotao = (texto.match(urlRe) ?? []).find((u) => u.includes('/portal')) ?? null;
  const linhas = texto.split('\n').map((l) => l.trim());
  const corpo = linhas.map((l) => {
    if (!l) return '<tr><td style="height:10px;line-height:10px;font-size:0">&nbsp;</td></tr>';
    const html = escapar(l).replace(urlRe, (u) => `<a href="${u}" style="color:${VERDE};font-weight:600">${u}</a>`);
    return `<tr><td style="padding:0 0 8px;font-size:15px;line-height:1.5;color:#2a2f2b">${html}</td></tr>`;
  }).join('');
  const botaoPortal = linkBotao
    ? `<a href="${escapar(linkBotao)}" style="display:inline-block;background:${DOURADO};color:#1f2a24;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px">Abrir o portal do Food Truck</a>`
    : '';
  const botoesAcao = acoes
    ? `<tr><td style="padding:14px 0 6px">
<a href="${escapar(acoes.confirmar)}" style="display:inline-block;background:#2e7d32;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px;margin:0 8px 8px 0">✓ Confirmar presença</a>
<a href="${escapar(acoes.cancelar)}" style="display:inline-block;background:#ffffff;color:#b42318;border:2px solid #b42318;text-decoration:none;font-weight:700;font-size:15px;padding:10px 20px;border-radius:10px;margin:0 0 8px">Não vou poder ir</a>
</td></tr>`
    : '';
  const botao = botoesAcao + (botaoPortal ? `<tr><td style="padding:${acoes ? '2px' : '14px'} 0 4px">${botaoPortal}</td></tr>` : '');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(assunto)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ec;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4dfd2">
<tr><td style="background:${VERDE};padding:20px 24px" align="left"><img src="${logo}" alt="Golden Park Ecolazer Residence" height="60" style="display:block;height:60px;width:auto;border:0"></td></tr>
<tr><td style="height:4px;background:${DOURADO};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:0 0 14px;font-size:20px;font-weight:700;color:${VERDE}">${escapar(assunto)}</td></tr>
${corpo}${botao}
</table></td></tr>
<tr><td style="padding:16px 24px;background:#faf8f3;border-top:1px solid #eee8da;font-size:12px;line-height:1.5;color:#7a827c">Associação Golden Park · Mensagem automática, não responda este e-mail.</td></tr>
</table></td></tr></table></body></html>`;
}

/** Acrescenta a versão HTML a um aviso de texto. */
export function comVisual<T extends { assunto: string; texto: string; acoes?: { confirmar: string; cancelar: string }; lembrete?: DadosLembrete }>(aviso: T): Omit<T, 'acoes' | 'lembrete'> & { html: string } {
  const { acoes, lembrete, ...resto } = aviso;
  // O lembrete de confirmação tem template próprio; os demais avisos usam o modelo geral.
  return { ...resto, html: lembrete ? htmlLembrete(lembrete) : htmlDoAviso(aviso.assunto, aviso.texto, acoes) };
}
