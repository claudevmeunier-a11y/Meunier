'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { ICONES_DOC } from './icones_documento';

/**
 * Visualizador interno de PDF do Portal Golden Park (componente global).
 * Renderiza com PDF.js no navegador (não depende do leitor nativo, que falha no Safari do iPhone).
 * Abre por cima da página de origem: ao fechar, filtros, rolagem e estado continuam como estavam.
 * As páginas são desenhadas só quando chegam perto da tela e liberadas quando se afastam (documentos extensos).
 * Ocultar o download não impede a cópia de um documento visualizado.
 */

export interface DadosDocumento {
  /** Endpoint autenticado que entrega o PDF para visualização (?modo=visualizar). */
  url: string;
  nome: string;
  categoria?: string;
  versao?: string;
  situacao?: string;
  /** false quando a versão aberta não é a vigente. */
  vigente?: boolean;
  /** Endpoint de download, só se a conta puder baixar. */
  urlDownload?: string | null;
  permitirImpressao?: boolean;
}

type Estado = { tipo: 'carregando' } | { tipo: 'pronto' } | { tipo: 'erro'; titulo: string; texto: string };

const ESCALA_MIN = 0.25;
const ESCALA_MAX = 4;
const MARGEM_RENDER = 2; // páginas desenhadas antes e depois das visíveis

let pdfjsCarregado: Promise<typeof import('pdfjs-dist')> | null = null;
function carregarPdfjs() {
  pdfjsCarregado ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((m) => {
    const pdfjs = m as unknown as typeof import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    return pdfjs;
  });
  return pdfjsCarregado;
}

function mensagemDeErro(erro: unknown): Estado {
  const status = (erro as { status?: number })?.status;
  if (status === 401 || status === 403) return { tipo: 'erro', titulo: 'Acesso não autorizado', texto: 'Sua conta não tem permissão para ver este documento.' };
  if (status === 404) return { tipo: 'erro', titulo: 'Documento indisponível', texto: 'O documento não foi encontrado ou não está mais disponível.' };
  if ((erro as { name?: string })?.name === 'InvalidPDFException') return { tipo: 'erro', titulo: 'Arquivo inválido', texto: 'O arquivo não pôde ser lido como PDF.' };
  return { tipo: 'erro', titulo: 'Não foi possível abrir o documento', texto: 'Verifique a conexão e tente novamente.' };
}



export function DocumentViewer({ doc, aoFechar }: { doc: DadosDocumento; aoFechar: () => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [tamanhoBase, setTamanhoBase] = useState<{ largura: number; altura: number }[]>([]);
  const [escala, setEscala] = useState(1);
  const [ajustarLargura, setAjustarLargura] = useState(true);
  const inicial = useRef(true);
  const ajusteAtivo = useRef(true);
  ajusteAtivo.current = ajustarLargura;
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [visiveis, setVisiveis] = useState<Set<number>>(new Set([1]));
  const [miniaturas, setMiniaturas] = useState(false);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<number[] | null>(null);
  const [indiceResultado, setIndiceResultado] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  const textos = useRef<string[] | null>(null);
  const focoAnterior = useRef<Element | null>(null);

  // Abre o documento; trava a rolagem da página de origem e devolve o foco ao fechar.
  useEffect(() => {
    focoAnterior.current = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let cancelado = false;
    let carregado: PDFDocumentProxy | null = null;
    let tarefa: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await carregarPdfjs();
        const t = pdfjs.getDocument({
          url: doc.url, withCredentials: true, disableAutoFetch: true,
          // Fidelidade ao original: codificações de texto, fontes padrão do PDF (iguais em todos os aparelhos,
          // sem trocar por fontes parecidas do sistema), imagens JPEG 2000/JBIG2 e perfis de cor.
          cMapUrl: '/pdfjs/cmaps/', cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/', useSystemFonts: false,
          wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/',
        });
        tarefa = t;
        carregado = await t.promise;
        if (cancelado) { void t.destroy(); return; }
        // Tamanhos de todas as páginas (só metadados) para reservar o espaço e manter a rolagem estável.
        const tamanhos: { largura: number; altura: number }[] = [];
        for (let n = 1; n <= carregado.numPages; n++) {
          const p = await carregado.getPage(n);
          const v = p.getViewport({ scale: 1 });
          tamanhos.push({ largura: v.width, altura: v.height });
          p.cleanup();
        }
        if (cancelado) return;
        setTamanhoBase(tamanhos);
        setPdf(carregado);
        setEstado({ tipo: 'pronto' });
      } catch (erro) {
        if (!cancelado) setEstado(mensagemDeErro(erro));
      }
    })();
    return () => {
      cancelado = true;
      document.body.style.overflow = overflow;
      void tarefa?.destroy();
      (focoAnterior.current as HTMLElement | null)?.focus?.();
    };
  }, [doc.url]);

  useEffect(() => { raiz.current?.focus(); }, []);

  // Ajuste à largura: recalcula ao abrir, ao redimensionar e ao abrir/fechar as miniaturas.
  useEffect(() => {
    if (!ajustarLargura || !tamanhoBase.length) return;
    const calcular = () => {
      if (!ajusteAtivo.current) return; // o ResizeObserver pode disparar depois de sair do ajuste
      const largura = (rolagem.current?.clientWidth ?? 800) - 32;
      // Largura mais comum entre as páginas: uma página em paisagem não deixa as demais pequenas demais.
      const contagem = new Map<number, number>();
      for (const t of tamanhoBase) contagem.set(Math.round(t.largura), (contagem.get(Math.round(t.largura)) ?? 0) + 1);
      const tipica = [...contagem].sort((a, b) => b[1] - a[1])[0]![0];
      const naLargura = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, largura / tipica));
      // Ao abrir: tamanho real (100%) se couber na tela; senão, ajusta à largura.
      if (inicial.current) {
        inicial.current = false;
        if (naLargura >= 1) { ajusteAtivo.current = false; setAjustarLargura(false); setEscala(1); return; }
      }
      setEscala(naLargura);
    };
    calcular();
    const obs = new ResizeObserver(calcular);
    if (rolagem.current) obs.observe(rolagem.current);
    return () => obs.disconnect();
  }, [ajustarLargura, tamanhoBase, miniaturas]);

  // Páginas visíveis (para desenhar) e página atual (a mais visível).
  useEffect(() => {
    if (!pdf || !rolagem.current) return;
    const proporcoes = new Map<number, number>();
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) proporcoes.set(Number((e.target as HTMLElement).dataset.pagina), e.isIntersecting ? e.intersectionRatio : 0);
      const vis = [...proporcoes].filter(([, r]) => r > 0).map(([n]) => n);
      if (vis.length) {
        const melhor = [...proporcoes].sort((a, b) => b[1] - a[1])[0]![0];
        setPaginaAtual(melhor);
        const conjunto = new Set<number>();
        for (const n of vis) for (let k = n - MARGEM_RENDER; k <= n + MARGEM_RENDER; k++) if (k >= 1 && k <= pdf.numPages) conjunto.add(k);
        setVisiveis(conjunto);
      }
    }, { root: rolagem.current, threshold: [0, 0.25, 0.5, 0.75, 1] });
    rolagem.current.querySelectorAll('[data-pagina]').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [pdf, escala]);

  const irPara = useCallback((n: number) => {
    if (!pdf) return;
    const alvo = Math.min(pdf.numPages, Math.max(1, n));
    rolagem.current?.querySelector(`[data-pagina="${alvo}"]`)?.scrollIntoView({ block: 'start' });
    setPaginaAtual(alvo);
  }, [pdf]);

  const zoom = useCallback((fator: number) => {
    setAjustarLargura(false);
    setEscala((e) => Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Math.round(e * fator * 100) / 100)));
  }, []);

  const telaCheia = useCallback(() => {
    const el = raiz.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  }, []);

  const buscar = useCallback(async () => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    if (!pdf || termo.length < 2) { setResultados(null); return; }
    setBuscando(true);
    try {
      if (!textos.current) {
        const lista: string[] = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          const p = await pdf.getPage(n);
          const conteudo = await p.getTextContent();
          lista.push(conteudo.items.map((i) => ('str' in i ? i.str : '')).join(' ').toLocaleLowerCase('pt-BR'));
          p.cleanup();
        }
        textos.current = lista;
      }
      const achadas = textos.current.flatMap((t, i) => (t.includes(termo) ? [i + 1] : []));
      setResultados(achadas);
      setIndiceResultado(0);
      if (achadas[0]) irPara(achadas[0]);
    } finally {
      setBuscando(false);
    }
  }, [busca, pdf, irPara]);

  const imprimir = useCallback(async () => {
    const r = await fetch(doc.url, { credentials: 'same-origin' });
    if (!r.ok) return;
    const url = URL.createObjectURL(await r.blob());
    const quadro = document.createElement('iframe');
    quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    quadro.src = url;
    quadro.onload = () => {
      try { quadro.contentWindow?.print(); } catch { window.open(url, '_blank', 'noopener'); }
      setTimeout(() => { quadro.remove(); URL.revokeObjectURL(url); }, 60_000);
    };
    document.body.appendChild(quadro);
  }, [doc.url]);

  function teclado(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).tagName === 'INPUT') { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
    if (e.key === 'Escape') { if (!document.fullscreenElement) aoFechar(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); irPara(paginaAtual + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); irPara(paginaAtual - 1); }
    else if (e.key === 'Home') { e.preventDefault(); irPara(1); }
    else if (e.key === 'End' && pdf) { e.preventDefault(); irPara(pdf.numPages); }
    else if (e.key === '+' || e.key === '=') zoom(1.2);
    else if (e.key === '-') zoom(1 / 1.2);
  }

  const total = pdf?.numPages ?? 0;
  const conteudo = (
    <div className="dv-raiz" ref={raiz} role="dialog" aria-modal="true" aria-label={`Visualizador: ${doc.nome}`} tabIndex={-1} onKeyDown={teclado}>
      <header className="dv-topo">
        <button type="button" className="dv-icone dv-voltar" onClick={aoFechar} aria-label="Fechar e voltar">{ICONES_DOC.voltar}</button>
        <div className="dv-identificacao">
          <strong title={doc.nome}>{doc.nome}</strong>
          <span>
            {[doc.categoria, doc.versao && `Versão ${doc.versao}`, doc.situacao].filter(Boolean).join(' · ')}
            {doc.vigente === false && <em className="dv-nao-vigente">Não é a versão vigente</em>}
          </span>
        </div>
        <div className="dv-acoes">
          {doc.urlDownload && <a className="dv-icone" href={doc.urlDownload} aria-label="Baixar documento" title="Baixar documento">{ICONES_DOC.baixar}</a>}
          {doc.permitirImpressao && estado.tipo === 'pronto' && <button type="button" className="dv-icone dv-so-desktop" onClick={imprimir} aria-label="Imprimir" title="Imprimir">{ICONES_DOC.imprimir}</button>}
          <button type="button" className="dv-icone dv-so-desktop" onClick={aoFechar} aria-label="Fechar visualizador" title="Fechar">{ICONES_DOC.fechar}</button>
        </div>
      </header>

      {estado.tipo === 'pronto' && (
        <div className="dv-barra" role="toolbar" aria-label="Controles do documento">
          <button type="button" className="dv-icone dv-so-desktop" aria-pressed={miniaturas} onClick={() => setMiniaturas((m) => !m)} aria-label="Miniaturas das páginas" title="Miniaturas">{ICONES_DOC.miniaturas}</button>
          <div className="dv-grupo">
            <button type="button" className="dv-icone" onClick={() => irPara(paginaAtual - 1)} disabled={paginaAtual <= 1} aria-label="Página anterior">{ICONES_DOC.anterior}</button>
            <label className="dv-pagina">
              <span className="sr-only">Página</span>
              <input type="number" min={1} max={total} value={paginaAtual} onChange={(e) => irPara(Number(e.target.value))} inputMode="numeric" />
              <span>de {total}</span>
            </label>
            <button type="button" className="dv-icone" onClick={() => irPara(paginaAtual + 1)} disabled={paginaAtual >= total} aria-label="Próxima página">{ICONES_DOC.proxima}</button>
          </div>
          <div className="dv-grupo">
            <button type="button" className="dv-icone" onClick={() => zoom(1 / 1.2)} aria-label="Reduzir">{ICONES_DOC.menos}</button>
            <span className="dv-zoom" aria-live="polite">{Math.round(escala * 100)}%</span>
            <button type="button" className="dv-icone" onClick={() => zoom(1.2)} aria-label="Ampliar">{ICONES_DOC.mais}</button>
            <button type="button" className="dv-icone" aria-pressed={ajustarLargura} onClick={() => setAjustarLargura(true)} aria-label="Ajustar à largura" title="Ajustar à largura">{ICONES_DOC.largura}</button>
            <button type="button" className="dv-icone dv-real" aria-pressed={!ajustarLargura && escala === 1} onClick={() => { setAjustarLargura(false); setEscala(1); }} aria-label="Tamanho real (100%)" title="Tamanho real (100%)">1:1</button>
            <button type="button" className="dv-icone dv-so-desktop" onClick={telaCheia} aria-label="Tela cheia" title="Tela cheia">{ICONES_DOC.telaCheia}</button>
          </div>
          <form className="dv-busca" role="search" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
            <label className="sr-only" htmlFor="dv-busca-campo">Buscar no documento</label>
            <input id="dv-busca-campo" type="search" placeholder="Buscar no documento" value={busca} onChange={(e) => { setBusca(e.target.value); setResultados(null); }} />
            <button type="submit" className="dv-icone" aria-label="Buscar">{ICONES_DOC.buscar}</button>
            {resultados && (
              <span className="dv-resultados" role="status">
                {resultados.length === 0 ? (textos.current?.every((t) => !t.trim()) ? 'Sem texto pesquisável' : 'Nada encontrado')
                  : <>
                      <button type="button" onClick={() => { const i = (indiceResultado - 1 + resultados.length) % resultados.length; setIndiceResultado(i); irPara(resultados[i]!); }} aria-label="Resultado anterior">‹</button>
                      pág. {resultados[indiceResultado]} ({indiceResultado + 1}/{resultados.length})
                      <button type="button" onClick={() => { const i = (indiceResultado + 1) % resultados.length; setIndiceResultado(i); irPara(resultados[i]!); }} aria-label="Próximo resultado">›</button>
                    </>}
              </span>
            )}
            {buscando && <span className="dv-resultados" role="status">Buscando…</span>}
          </form>
        </div>
      )}

      <div className="dv-corpo">
        {estado.tipo === 'pronto' && miniaturas && pdf && (
          <nav className="dv-miniaturas" aria-label="Miniaturas">
            {tamanhoBase.map((t, i) => (
              <button key={i} type="button" className="dv-miniatura" aria-current={paginaAtual === i + 1 ? 'page' : undefined} onClick={() => irPara(i + 1)} aria-label={`Ir para a página ${i + 1}`}>
                <PaginaPdf pdf={pdf} numero={i + 1} escala={120 / t.largura} base={t} desenhar={Math.abs(paginaAtual - (i + 1)) <= 8} />
                <span>{i + 1}</span>
              </button>
            ))}
          </nav>
        )}
        <div className="dv-rolagem" ref={rolagem}>
          {estado.tipo === 'carregando' && <div className="dv-estado" role="status"><span className="dv-girando" aria-hidden="true" />Carregando documento…</div>}
          {estado.tipo === 'erro' && (
            <div className="dv-estado" role="alert">
              <strong>{estado.titulo}</strong>
              <p>{estado.texto}</p>
              <button type="button" className="dv-botao" onClick={aoFechar}>Voltar</button>
            </div>
          )}
          {estado.tipo === 'pronto' && pdf && tamanhoBase.map((t, i) => (
            <div key={i} className="dv-folha" data-pagina={i + 1} style={{ width: t.largura * escala, height: t.altura * escala }}>
              <PaginaPdf pdf={pdf} numero={i + 1} escala={escala} base={t} desenhar={visiveis.has(i + 1)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
  return createPortal(conteudo, document.body);
}

/** Desenha uma página no canvas quando `desenhar` é verdadeiro e libera a memória quando deixa de ser. */
function PaginaPdf({ pdf, numero, escala, base, desenhar }: { pdf: PDFDocumentProxy; numero: number; escala: number; base: { largura: number; altura: number }; desenhar: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!desenhar) { el.width = 0; el.height = 0; return; }
    let cancelado = false;
    let pagina: PDFPageProxy | null = null;
    let tarefa: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      pagina = await pdf.getPage(numero);
      if (cancelado) return;
      // Nitidez em telas de alta densidade, com limite para não estourar a memória no celular.
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const limite = Math.sqrt(16_000_000 / (base.largura * base.altura));
      const fator = Math.min(escala * dpr, limite);
      const v = pagina.getViewport({ scale: fator });
      el.width = Math.floor(v.width);
      el.height = Math.floor(v.height);
      const ctx2d = el.getContext('2d');
      if (!ctx2d) return;
      tarefa = pagina.render({ canvasContext: ctx2d, canvas: el, viewport: v, annotationMode: 1 /* AnnotationMode.ENABLE: aparências do próprio arquivo */ }) as unknown as { cancel: () => void; promise: Promise<void> };
      await tarefa.promise.catch(() => undefined);
    })();
    return () => { cancelado = true; tarefa?.cancel(); pagina?.cleanup(); };
  }, [pdf, numero, escala, base, desenhar]);
  return <canvas ref={canvas} className="dv-canvas" style={{ width: base.largura * escala, height: base.altura * escala }} role="img" aria-label={`Página ${numero}`} />;
}

/**
 * Botão "Visualizar documento" (verde, ícone dourado) que abre o visualizador sobre a página atual.
 * Reutilizável em qualquer módulo: basta informar os endpoints autenticados do documento.
 */
export function BotaoVisualizarDocumento({ doc, rotulo = 'Visualizar documento', compacto, className, children }: {
  doc: DadosDocumento; rotulo?: string; compacto?: boolean;
  /** Aparência própria (ex.: link de texto ou cartão). Sem ela, usa o botão verde padrão. */
  className?: string; children?: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const dados = useMemo(() => doc, [doc]);
  return (
    <>
      <button type="button" className={className ?? (compacto ? 'dv-abrir dv-abrir-compacto' : 'dv-abrir')} onClick={() => setAberto(true)}>
        {children ?? <>{ICONES_DOC.olho}<span>{rotulo}</span></>}
      </button>
      {aberto && <DocumentViewer doc={dados} aoFechar={() => setAberto(false)} />}
    </>
  );
}

/** Nome do arquivo ou tipo indica PDF (o visualizador só abre PDF; imagens continuam pelo link). */
export function ehPdf(nomeOuTipo: string | null | undefined): boolean {
  return Boolean(nomeOuTipo && /(\.pdf$|application\/pdf)/i.test(nomeOuTipo));
}
