/**
 * Template visual do lembrete de confirmação da visita do Food Truck (e-mail).
 * HTML próprio para e-mail: tabelas, estilos em linha, sem scripts, largura até 640 px, imagens HTTPS com texto alternativo.
 * Lê tudo do aviso (prazo e regras vêm da Parametrização); legível com imagens bloqueadas.
 */
export type DadosLembrete = {
  nome: string;
  dataTexto: string;
  horario: string;
  horaLimite: number;
  regras: string[];
  fotoUrl: string | null;
  acoes: { confirmar: string; cancelar: string } | null;
  portal: string;
  situacao: string | null;
  teste: boolean;
};

const VERDE = '#1E3B2C';
const DOURADO = '#C9A24D';
const VERMELHO = '#B91C1C';
// Uma só família de fonte em todo o e-mail; destaque só com negrito.
const FONTE = 'Arial,Helvetica,sans-serif';
const FONTE_TEXTO = 'Arial,Helvetica,sans-serif';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function site(): string {
  const u = (process.env.MEUNIER_URL_PUBLICA ?? '').trim().replace(/\/+$/, '');
  return /^https:\/\//.test(u) ? u : 'https://www.goldenpark.eco.br';
}

function iniciais(nome: string): string {
  return nome.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || 'FT';
}

/** Botão compatível com Outlook (tabela com fundo) e demais clientes. */
function botao(href: string, texto: string, fundo: string, largura = 230): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 auto">
<tr><td align="center" bgcolor="${fundo}" style="background:${fundo};border-radius:8px;mso-padding-alt:12px 18px">
<a href="${esc(href)}" target="_blank" style="display:inline-block;min-width:${largura - 36}px;padding:13px 18px;font-family:${FONTE_TEXTO};font-size:15px;font-weight:bold;line-height:20px;color:#ffffff;text-decoration:none;border-radius:8px;text-align:center">${texto}</a>
</td></tr></table>`;
}

export function htmlLembrete(d: DadosLembrete): string {
  const base = site();
  const logo = `${base}/marca/logo-email-cor.png`;
  const foto = d.fotoUrl
    ? `<img src="${esc(d.fotoUrl)}" width="104" height="104" alt="Logomarca de ${esc(d.nome)}" style="display:block;width:104px;height:104px;border-radius:52px;border:2px solid ${DOURADO};background:#f6f4ee;object-fit:contain">`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" valign="middle" width="104" height="104" style="width:104px;height:104px;border-radius:52px;border:2px solid ${DOURADO};background:#EEF1EA;font-family:${FONTE};font-size:32px;font-weight:bold;color:${VERDE}">${esc(iniciais(d.nome))}</td></tr></table>`;
  const linhaInfo = (icone: string, html: string) =>
    `<tr><td width="28" valign="top" style="padding:4px 8px 4px 0;font-size:16px;line-height:22px;color:${DOURADO}">${icone}</td><td style="padding:4px 0;font-family:${FONTE_TEXTO};font-size:16px;line-height:22px;color:#222">${html}</td></tr>`;
  const situacao = d.situacao ? linhaInfo('●', `<span style="color:#5b625d">Situação:</span> <strong>${esc(d.situacao)}</strong>`) : '';
  const acoes = d.acoes ? `
<tr><td style="padding:18px 22px 4px">
<!--[if mso]><table role="presentation" width="100%"><tr><td width="50%" align="center"><![endif]-->
<div class="gp-acao" style="display:inline-block;width:48%;min-width:220px;vertical-align:top;padding:4px 0;text-align:center">${botao(d.acoes.confirmar, '&#10003;&nbsp; Confirmar presença', VERDE)}</div>
<!--[if mso]></td><td width="50%" align="center"><![endif]-->
<div class="gp-acao" style="display:inline-block;width:48%;min-width:220px;vertical-align:top;padding:4px 0;text-align:center">${botao(d.acoes.cancelar, '&#10005;&nbsp; Cancelar visita', VERMELHO)}</div>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>` : '';
  const regras = d.regras.map((r) =>
    `<tr><td width="18" valign="top" style="padding:3px 8px 3px 0;color:${DOURADO};font-size:14px;line-height:21px">&#9679;</td><td style="padding:3px 0;font-family:${FONTE_TEXTO};font-size:14px;line-height:21px;color:#333">${esc(r)}</td></tr>`).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<title>Confirme sua visita de hoje</title>
<style>
@media only screen and (max-width:600px){
  .gp-col{display:block!important;width:100%!important;text-align:center!important}
  .gp-col img,.gp-col table{margin:0 auto!important}
  .gp-info{margin:12px auto 0!important}
  .gp-acao{display:block!important;width:100%!important}
  .gp-titulo{font-size:24px!important}
}
</style></head>
<body style="margin:0;padding:0;background:#F7F5EF">
<div style="display:none;max-height:0;overflow:hidden">Confirme sua presença ou cancele até as ${d.horaLimite}h de hoje.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F5EF"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border:1px solid #E8E1CF;border-radius:12px">
<tr><td align="center" style="padding:28px 24px 6px">
<img src="${logo}" width="190" alt="Golden Park Ecolazer Residence" style="display:block;width:190px;max-width:70%;height:auto;border:0;font-family:${FONTE};font-size:20px;color:${VERDE}">
</td></tr>
<tr><td align="center" style="padding:14px 24px 0">
<h1 class="gp-titulo" style="margin:0;font-family:${FONTE};font-size:28px;line-height:34px;font-weight:bold;color:#1d1d1d">Confirme sua visita de hoje</h1>
<p style="margin:8px 0 0;font-family:${FONTE_TEXTO};font-size:15px;line-height:22px;color:#5b625d">Respeitar os prazos é valorizar o trabalho de todos. Confirme sua presença ou, em caso de impossibilidade, cancele seu agendamento dentro do prazo estabelecido, permitindo que outro fornecedor tenha a oportunidade de ocupar a vaga.</p>
${d.teste ? `<p style="margin:10px 0 0;font-family:${FONTE_TEXTO};font-size:12px;color:#8a6d1f;background:#FBF4E2;display:inline-block;padding:4px 10px;border-radius:6px">Mensagem de teste enviada pela Administração (Parametrização).</p>` : ''}
</td></tr>

<tr><td style="padding:20px 20px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #E3D3A6;border-radius:12px">
<tr><td style="padding:20px 22px 4px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="gp-col" width="128" valign="middle" align="center" style="width:128px">${foto}</td>
<td class="gp-col" valign="middle" style="padding-left:12px">
<table role="presentation" class="gp-info" cellpadding="0" cellspacing="0" border="0">
${linhaInfo('&#128197;', esc(d.dataTexto))}
${linhaInfo('&#128339;', `<strong>Das ${esc(d.horario)}</strong>`)}
${linhaInfo('&#128666;', `Food Truck: <strong>${esc(d.nome)}</strong>`)}
${situacao}
</table>
</td></tr></table>
</td></tr>
${acoes}
<tr><td style="padding:12px 22px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="background:#FBF4E2;border-radius:8px;padding:11px 14px;font-family:${FONTE_TEXTO};font-size:14px;line-height:20px;color:#3d3420">
&#128339;&nbsp; Prazo para confirmação ou cancelamento: <strong>até as ${d.horaLimite}h de hoje.</strong>
</td></tr></table>
</td></tr>
</table>
</td></tr>

<tr><td style="padding:18px 20px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #EFE9DA;border-radius:12px;background:#FDFCF8">
<tr><td style="padding:16px 20px 6px;font-family:${FONTE};font-size:17px;font-weight:bold;color:#5a4316;border-bottom:1px solid #EFE3C4">
<span style="display:inline-block;width:22px;height:22px;line-height:22px;border-radius:11px;background:${DOURADO};color:#fff;text-align:center;font-size:14px;margin-right:8px;font-family:${FONTE}">i</span>Orientações e regras
</td></tr>
<tr><td style="padding:10px 20px 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0">${regras}</table></td></tr>
</table>
</td></tr>

<tr><td align="center" style="padding:22px 20px 26px">${botao(d.portal, '&#8599;&nbsp; Abrir o Portal do Food Truck', VERDE, 300)}</td></tr>

<tr><td style="background:${VERDE};border-top:2px solid ${DOURADO};border-radius:0 0 11px 11px;padding:16px 24px" align="center">
<p style="margin:0;font-family:${FONTE};font-size:14px;color:#ffffff">Associação Golden Park Residence</p>
<p style="margin:4px 0 0;font-family:${FONTE_TEXTO};font-size:12px"><a href="${base}" style="color:#E9D7A6;text-decoration:none">${base.replace(/^https:\/\//, '')}</a></p>
<p style="margin:6px 0 0;font-family:${FONTE_TEXTO};font-size:11px;color:#b9c4bd">Mensagem automática, não responda este e-mail.</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** Orientações a partir da Parametrização vigente. */
export function regrasDoLembrete(p: { horaLimite: number; mesesBloqueio: [number, number, number]; cancelaApartir: number }): string[] {
  const mes = (n: number) => `${n} ${n === 1 ? 'mês' : 'meses'}`;
  const [m1, m2, m3] = p.mesesBloqueio;
  const visitas = p.cancelaApartir === 0
    ? ['Os agendamentos existentes são mantidos durante o bloqueio.']
    : p.cancelaApartir === 1
      ? ['Os agendamentos existentes dentro do período de bloqueio também serão cancelados.']
      : [`A partir da ${p.cancelaApartir}ª falta, os agendamentos existentes dentro do período de bloqueio também serão cancelados.`,
         `${p.cancelaApartir === 2 ? 'Na 1ª falta' : `Até a ${p.cancelaApartir - 1}ª falta`}, os agendamentos existentes serão mantidos.`];
  return [
    'Confirme sua presença dentro do prazo estabelecido.',
    `A ausência de confirmação ou cancelamento até as ${p.horaLimite}h será registrada como falta.`,
    `1ª falta: bloqueio de ${mes(m1)}.`,
    `2ª falta: bloqueio de ${mes(m2)}.`,
    `3ª falta em diante: bloqueio de ${mes(m3)}.`,
    ...visitas,
  ];
}
