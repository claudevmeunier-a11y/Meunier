'use client';
import { useEffect, useRef, useState } from 'react';

const LADO = 280; // área de recorte (px)
const SAIDA = 512; // foto final quadrada (px)

/**
 * Foto do perfil dentro da ficha de cadastro: adicionar, trocar, editar/recortar (arrastar e aproximar) e remover.
 * O recorte é feito no navegador e enviado como JPEG quadrado; o servidor confere tipo e tamanho.
 */
export function EditorFotoPerfil({ fotoUrl, iniciais, voltar, salvar, remover, modoFoodTruck = false, rotuloImagem = 'Imagem do Food Truck' }: {
  fotoUrl: string | null;
  iniciais: string;
  voltar: string;
  salvar: (fd: FormData) => Promise<void>;
  remover: (fd: FormData) => Promise<void>;
  modoFoodTruck?: boolean;
  rotuloImagem?: string;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [enviando, setEnviando] = useState(false);
  const [opcoesFoto, setOpcoesFoto] = useState(false);
  const arrasto = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const escolher = useRef<HTMLInputElement>(null);
  const envio = useRef<HTMLFormElement>(null);
  const campoEnvio = useRef<HTMLInputElement>(null);

  const base = img ? Math.max(LADO / img.naturalWidth, LADO / img.naturalHeight) : 1;
  const escala = base * zoom;

  function abrir(src: string) {
    const i = new Image();
    i.onload = () => { setImg(i); setZoom(1); setPos({ x: 0, y: 0 }); };
    i.src = src;
  }

  // Mantém a imagem cobrindo toda a área de recorte.
  function limitar(x: number, y: number) {
    if (!img) return { x, y };
    const mx = Math.max(0, (img.naturalWidth * escala - LADO) / 2);
    const my = Math.max(0, (img.naturalHeight * escala - LADO) / 2);
    return { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  }

  useEffect(() => {
    const c = tela.current;
    if (!c || !img) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, LADO, LADO);
    const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
    g.drawImage(img, (LADO - w) / 2 + pos.x, (LADO - h) / 2 + pos.y, w, h);
  }, [img, escala, pos]);

  useEffect(() => { setPos((p) => limitar(p.x, p.y)); }, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  function salvarRecorte() {
    if (!img || !campoEnvio.current || !envio.current) return;
    const c = document.createElement('canvas');
    c.width = SAIDA; c.height = SAIDA;
    const k = SAIDA / LADO;
    const w = img.naturalWidth * escala * k, h = img.naturalHeight * escala * k;
    c.getContext('2d')!.drawImage(img, (SAIDA - w) / 2 + pos.x * k, (SAIDA - h) / 2 + pos.y * k, w, h);
    c.toBlob((blob) => {
      if (!blob) return;
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'foto-perfil.jpg', { type: 'image/jpeg' }));
      campoEnvio.current!.files = dt.files;
      setEnviando(true);
      envio.current!.requestSubmit();
    }, 'image/jpeg', 0.9);
  }

  return (
    <section className={`foto-perfil-editor${modoFoodTruck ? " ft-foto-editor" : ""}`} aria-labelledby={modoFoodTruck ? undefined : "foto-perfil-titulo"} aria-label={modoFoodTruck ? rotuloImagem : undefined}>
      {!modoFoodTruck && <h3 id="foto-perfil-titulo" className="foto-perfil-titulo">Foto do perfil</h3>}
      {!img ? (
        <div className="foto-perfil-linha">
          {modoFoodTruck ? (
            <div className="ft-foto-com-edicao">
              <span className="foto-perfil-circulo" aria-hidden="true">{fotoUrl ? <img src={fotoUrl} alt="" /> : iniciais}</span>
              <button type="button" className="ft-foto-lapis" aria-label="Opções de edição da imagem" aria-expanded={opcoesFoto} aria-controls="ft-foto-opcoes" onClick={() => setOpcoesFoto((v) => !v)}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 5 5 5M4 20l4.8-1 11-11a2.2 2.2 0 0 0-3.1-3.1l-11 11L4 20Z" /></svg>
              </button>
            </div>
          ) : <span className="foto-perfil-circulo" aria-hidden="true">{fotoUrl ? <img src={fotoUrl} alt="" /> : iniciais}</span>}
          <div className="foto-perfil-botoes" id={modoFoodTruck ? 'ft-foto-opcoes' : undefined} hidden={modoFoodTruck && !opcoesFoto}>
            <button type="button" className="botao-verde" onClick={() => { escolher.current?.click(); setOpcoesFoto(false); }}>{modoFoodTruck ? (fotoUrl ? 'Trocar imagem' : 'Adicionar imagem') : (fotoUrl ? 'Trocar foto' : 'Adicionar foto')}</button>
            {fotoUrl && <button type="button" className="botao-verde" onClick={() => { abrir(fotoUrl); setOpcoesFoto(false); }}>Editar / recortar</button>}
            {fotoUrl && (
              <form action={remover} onSubmit={(e) => { if (modoFoodTruck && !window.confirm("Remover a imagem cadastrada?")) e.preventDefault(); }}>
                <input type="hidden" name="voltar" value={voltar} />
                <button type="submit" className="foto-perfil-remover">{modoFoodTruck ? 'Remover' : 'Remover foto'}</button>
              </form>
            )}
          </div>
          <input ref={escolher} type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) abrir(URL.createObjectURL(f)); e.target.value = ''; }} />
        </div>
      ) : (
        <div className="foto-perfil-recorte">
          <canvas ref={tela} width={LADO} height={LADO} className="foto-perfil-tela" aria-label="Arraste para posicionar a foto"
            onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); arrasto.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; }}
            onPointerMove={(e) => { const a = arrasto.current; if (a) setPos(limitar(a.px + e.clientX - a.x, a.py + e.clientY - a.y)); }}
            onPointerUp={() => { arrasto.current = null; }} />
          <label className="foto-perfil-zoom">Aproximar
            <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
          <p className="foto-perfil-dica">Arraste a foto para enquadrar. A área do círculo é a que aparece no perfil.</p>
          <div className="foto-perfil-par">
            <button type="button" className="botao-verde" disabled={enviando} onClick={salvarRecorte}>{enviando ? 'Salvando…' : 'Salvar foto'}</button>
            <button type="button" className="foto-perfil-remover" disabled={enviando} onClick={() => setImg(null)}>Cancelar</button>
          </div>
        </div>
      )}
      <form ref={envio} action={salvar} hidden>
        <input type="hidden" name="voltar" value={voltar} />
        <input ref={campoEnvio} type="file" name="foto" />
      </form>
    </section>
  );
}
