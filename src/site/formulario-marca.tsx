'use client';
import { useState } from 'react';

/** Cores principais extraídas da imagem: a mais escura (para cabeçalhos) e a mais viva e clara (para destaques). */
export function extrairCores(dados: Uint8ClampedArray): { principal: string; destaque: string } {
  const contagem = new Map<string, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < dados.length; i += 4) {
    if (dados[i + 3] < 200) continue;
    const r = dados[i], g = dados[i + 1], b = dados[i + 2];
    const chave = `${r >> 4},${g >> 4},${b >> 4}`;
    const atual = contagem.get(chave) ?? { n: 0, r: 0, g: 0, b: 0 };
    atual.n += 1; atual.r += r; atual.g += g; atual.b += b;
    contagem.set(chave, atual);
  }
  const medias = [...contagem.values()].map((c) => ({ n: c.n, r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }));
  const lum = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const sat = (c: { r: number; g: number; b: number }) => { const max = Math.max(c.r, c.g, c.b), min = Math.min(c.r, c.g, c.b); return max === 0 ? 0 : (max - min) / max; };
  const hex = (c: { r: number; g: number; b: number }) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const escuras = medias.filter((c) => lum(c) < 110).sort((a, b) => b.n - a.n);
  const vivas = medias.filter((c) => lum(c) > 140 && sat(c) > 0.2).sort((a, b) => b.n - a.n);
  const principal = escuras[0] ?? medias.sort((a, b) => lum(a) - lum(b))[0];
  const destaque = vivas[0] ?? { r: 201, g: 160, b: 64 };
  return { principal: hex(principal), destaque: hex(destaque) };
}

export function FormularioMarca({ acao }: { acao: (fd: FormData) => Promise<void> }) {
  const [aviso, setAviso] = useState('');
  const [cores, setCores] = useState<{ principal: string; destaque: string } | null>(null);

  async function ler(arquivo: File | undefined) {
    setCores(null);
    if (!arquivo) return;
    if (!['image/png', 'image/jpeg'].includes(arquivo.type)) return setAviso('Escolha um arquivo PNG ou JPG.');
    if (arquivo.size > 2 * 1024 * 1024) return setAviso('A logomarca deve ter até 2 MB.');
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return setAviso('Não foi possível ler a imagem.');
    ctx.drawImage(img, 0, 0, 64, 64);
    setCores(extrairCores(ctx.getImageData(0, 0, 64, 64).data));
    URL.revokeObjectURL(url);
    setAviso('');
  }

  return (
    <form action={acao}>
      <p><label>Logomarca (PNG ou JPG, até 2 MB)<br />
        <input name="arquivo" type="file" accept="image/png,image/jpeg" required onChange={(e) => ler(e.target.files?.[0])} />
      </label></p>
      {cores && (
        <p>
          <span style={{ display: 'inline-block', width: 22, height: 22, background: cores.principal, verticalAlign: 'middle' }} /> cor principal {cores.principal}
          {' · '}
          <span style={{ display: 'inline-block', width: 22, height: 22, background: cores.destaque, verticalAlign: 'middle' }} /> destaque {cores.destaque}
        </p>
      )}
      <input type="hidden" name="corPrincipal" value={cores?.principal ?? ''} />
      <input type="hidden" name="corDestaque" value={cores?.destaque ?? ''} />
      {aviso && <p role="alert" className="perfis-aviso perfis-aviso-erro">{aviso}</p>}
      <button className="botao" type="submit" disabled={!cores}>Trocar logomarca</button>
    </form>
  );
}
