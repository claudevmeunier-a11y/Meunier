/**
 * Gera app/tema-escuro.css a partir de app/globals.css: repete cada regra de cor com a cor convertida para o escuro.
 * Assim, estilo novo no globals.css ganha versão escura sem manutenção dupla. Rodar: npm run tema-escuro.
 * O prefixo :where() não altera a especificidade, então a ordem entre as regras continua a mesma do tema claro.
 * Usa o postcss que já vem com o Next.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const PREFIXO = ':where(html[data-tema="escuro"])';
const PROPS = /^(color|background|background-color|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|accent-color)$/;
const NOMES = { white: '#ffffff', black: '#000000' };

function paraHsl(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const m = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [m * 60, s, l];
}
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

function fundo([h, s, l], hex) {
  if (l < 0.62 || (s > 0.6 && l < 0.8)) return hex; // verdes institucionais, dourado e amarelo de destaque
  if (l > 0.995) return '#18211c'; // cartão
  if (l > 0.955 && (h < 70 || s < 0.05)) return '#101713'; // fundo da página e bege suave
  if (l > 0.88 && h < 70 && s < 0.45) return '#202b25'; // bege e cinza quentes: sem tom marrom
  return hsl(h, Math.min(s, 0.35), 0.15 + (1 - l) * 0.35); // selos e fundos claros coloridos
}
function texto([h, s, l], hex) {
  if (l >= 0.62) return hex;
  return s < 0.12 ? hsl(120, 0.05, 0.94 - l * 0.45) : hsl(h, Math.min(s, 0.55), 0.8 - l * 0.15);
}
function borda([h, s, l], hex) {
  if (l > 0.62) return hsl(h, Math.min(s, 0.15), 0.28);
  return l < 0.3 ? hsl(h, Math.min(s, 0.3), 0.45) : hex;
}

export function gerarTemaEscuro(css) {
  const raiz = postcss.parse(css);
  const vars = {};
  raiz.walkRules(/^:root$/, (r) => r.walkDecls(/^--/, (d) => { vars[d.prop] = d.value; }));
  const resolver = (v, n = 0) => (n > 8 ? v : v.replace(/var\((--[\w-]+)(?:,\s*((?:[^()]|\([^()]*\))+))?\)/g, (t, nome, alt) => (vars[nome] !== undefined ? resolver(vars[nome], n + 1) : alt ? resolver(alt, n + 1) : t)));
  const saida = postcss.root();

  raiz.walkRules((regra) => {
    for (let p = regra.parent; p; p = p.parent) if (p.type === 'atrule' && (/keyframes/.test(p.name) || /print/.test(p.params))) return;
    const cores = regra.nodes.filter((d) => d.type === 'decl' && PROPS.test(d.prop));
    if (!cores.length) return;
    const ultimoFundo = cores.filter((d) => /^background/.test(d.prop)).pop();
    // Texto sobre fundo que continua vivo (dourado, amarelo) mantém a cor original.
    const hexFundo = ultimoFundo && resolver(ultimoFundo.value).match(/#[0-9a-f]{3,6}\b/i)?.[0];
    const fundoVivo = hexFundo && paraHsl(hexFundo)[2] > 0.35 && fundo(paraHsl(hexFundo), hexFundo) === hexFundo;
    const nova = postcss.rule({ selector: regra.selectors.map((s) => (/^(:root|html)\b/.test(s) ? s.replace(/^(:root|html)/, 'html[data-tema="escuro"]') : `${PREFIXO} ${s}`)).join(', ') });
    for (const d of cores) {
      const f = /^background/.test(d.prop) ? fundo : /^(border|outline)/.test(d.prop) ? borda : d.prop === 'accent-color' ? (_, x) => x : texto;
      let mudou = false;
      const valor = resolver(d.value).replace(/\b(white|black)\b/g, (n) => NOMES[n]).replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (hex) => {
        const n = f === texto && fundoVivo ? hex : f(paraHsl(hex), hex);
        if (n !== hex) mudou = true;
        return n;
      });
      nova.append({ prop: d.prop, value: mudou ? valor : d.value, important: d.important });
    }
    let no = nova;
    for (let p = regra.parent; p && p.type === 'atrule'; p = p.parent) no = postcss.atRule({ name: p.name, params: p.params, nodes: [no] });
    saida.append(no);
  });
  return `/* GERADO por scripts/gerar_tema_escuro.mjs a partir de globals.css. Não editar: rode "npm run tema-escuro". */
html[data-tema="escuro"] { color-scheme: dark; }
${saida.toString()}

/* Ajustes que a conversão automática não resolve */
html[data-tema="escuro"] .admin-marca, html[data-tema="escuro"] .dv-folha { background: #f8f7f3; border-radius: 10px; }
html[data-tema="escuro"] :is(.botao, .ft-agendar, .ft-agendar-nova, .ft-agendar-minha:not(.ft-agendar-secundario), .ft-pendente-botao, .reservas-botao-reservar) svg { color: #1c1c1c; }
html[data-tema="escuro"] .botao-tema { color: inherit; }
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const css = readFileSync('app/globals.css', 'utf8');
  writeFileSync('app/tema-escuro.css', gerarTemaEscuro(css));
}
