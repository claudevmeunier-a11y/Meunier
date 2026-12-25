import './radar.css';

/**
 * Peças do Radar financeiro. Ficam aqui, e não em infograficos.tsx, porque
 * supõem a superfície escura da tela: só fazem sentido dentro de `.rf`.
 */

/** Barra com o nome e o valor em cima e o percentual fora dela, à direita. */
export function BarraValor({
  nome,
  valor,
  participacao,
  cor,
  formatar,
  casas = 1,
}: {
  nome: string;
  valor: number;
  /** De 0 a 100. É o que sai escrito; a largura vem de `preenchimento`. */
  participacao: number;
  cor: string;
  formatar: (v: number) => string;
  casas?: 0 | 1;
}) {
  return (
    <div className="rf-lin">
      <div className="rf-lin-topo"><span>{nome}</span><b>{formatar(valor)}</b></div>
      <div className="rf-trilho" style={{ ['--rf-cor' as string]: cor }}>
        <span><i style={{ width: `${Math.max(0, Math.min(100, participacao))}%` }} /></span>
        <em>{participacao.toFixed(casas).replace('.', ',')}%</em>
      </div>
    </div>
  );
}

export type MesConfronto = { rotulo: string; receita: number; custeio: number; consumo: number | null };

/**
 * Receita e custeio lado a lado, um par por mês, com o consumo escrito acima.
 * O custeio muda de cor quando passa da receita: é a leitura que importa, e ela
 * não depende de comparar duas alturas parecidas.
 */
export function ColunasDoMes({ meses, titulo }: { meses: MesConfronto[]; titulo: string }) {
  if (meses.length === 0) return null;
  const maximo = Math.max(...meses.map((m) => Math.max(m.receita, m.custeio))) * 1.1 || 1;
  const largura = 700;
  const altura = 190;
  const margem = 26;
  const passo = (largura - margem) / meses.length;
  const barra = passo * 0.3;

  return (
    <svg viewBox={`0 0 ${largura} ${altura + 22}`} className="rf-mes" role="img" aria-label={titulo}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} className="rf-malha" x1={margem} x2={largura} y1={altura - altura * f} y2={altura - altura * f} />
      ))}
      {meses.map((m, i) => {
        const x = margem + i * passo + passo * 0.12;
        const hr = (m.receita / maximo) * altura;
        const hc = (m.custeio / maximo) * altura;
        const falta = m.custeio > m.receita;
        return (
          <g key={m.rotulo}>
            <rect x={x} y={altura - hr} width={barra} height={hr} rx={2} fill="var(--rf-verde)" />
            <rect
              x={x + barra + 2}
              y={altura - hc}
              width={barra}
              height={hc}
              rx={2}
              fill={falta ? 'var(--rf-vermelho)' : 'var(--rf-ouro)'}
            />
            {m.consumo !== null && (
              <text className="rf-cob" x={x + barra + 1} y={altura - Math.max(hr, hc) - 6}>
                {Math.round(m.consumo)}%
              </text>
            )}
            <text className="rf-eixo" x={x + barra + 1} y={altura + 14}>{m.rotulo}</text>
          </g>
        );
      })}
      <line className="rf-base" x1={margem} x2={largura} y1={altura} y2={altura} />
    </svg>
  );
}

export type PontoLinha = { rotulo: string; valor: number };

/**
 * Uma série ao longo dos meses, em linha. Para percentuais pequenos, como a
 * inadimplência, o eixo não começa no zero: entre 6% e 9% a linha seria reta e
 * não diria nada. Começa um pouco abaixo do menor ponto e vai um pouco acima do
 * maior, e o eixo fica escrito para ninguém ler a inclinação como absoluta.
 */
export function LinhaDoTempo({
  pontos,
  titulo,
  formatar,
  referencia,
}: {
  pontos: PontoLinha[];
  titulo: string;
  formatar: (v: number) => string;
  /** Linha horizontal de comparação, como a média do período. */
  referencia?: { valor: number; rotulo: string };
}) {
  if (pontos.length === 0) return null;
  const valores = pontos.map((p) => p.valor);
  const bruto = { min: Math.min(...valores), max: Math.max(...valores) };
  // Uma série constante ainda precisa de altura, senão divide por zero.
  const folga = Math.max((bruto.max - bruto.min) * 0.25, 0.5);
  const min = Math.max(0, bruto.min - folga);
  const max = bruto.max + folga;
  const escala = max - min || 1;

  const largura = 700;
  const altura = 170;
  const esquerda = 44;
  const base = altura - 20;
  const passo = pontos.length > 1 ? (largura - esquerda - 10) / (pontos.length - 1) : 0;
  const x = (i: number) => esquerda + i * passo;
  const y = (v: number) => base - ((v - min) / escala) * (base - 10);

  const caminho = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(' ');
  const marcas = [min, (min + max) / 2, max];

  return (
    <svg viewBox={`0 0 ${largura} ${altura}`} className="rf-mes rf-linha" role="img" aria-label={titulo}>
      {marcas.map((v) => (
        <g key={v}>
          <line className="rf-malha" x1={esquerda} x2={largura} y1={y(v)} y2={y(v)} />
          <text className="rf-eixo rf-eixo-y" x={esquerda - 7} y={y(v) + 3}>{formatar(v)}</text>
        </g>
      ))}
      {referencia && (
        <>
          <line className="rf-referencia" x1={esquerda} x2={largura} y1={y(referencia.valor)} y2={y(referencia.valor)} />
          <text className="rf-eixo rf-referencia-texto" x={largura - 4} y={y(referencia.valor) - 5}>
            {referencia.rotulo}
          </text>
        </>
      )}
      <path className="rf-linha-traco" d={caminho} />
      {pontos.map((p, i) => (
        <g key={p.rotulo}>
          <circle className="rf-linha-ponto" cx={x(i)} cy={y(p.valor)} r={3.5} />
          <text className="rf-eixo" x={x(i)} y={altura - 4}>{p.rotulo}</text>
        </g>
      ))}
    </svg>
  );
}

/** O miolo visual de uma barra: nome, valor, trilho e percentual. */
function CorpoDaBarra({
  nome, valor, participacao, maior, cor, formatar, codigo, comSeta,
}: DadosDaBarra & { comSeta: boolean }) {
  const largura = maior > 0 ? (valor / maior) * 100 : 0;
  return (
    <>
      <div className="rf-lin-topo">
        <span>
          {comSeta && <i className="rf-seta" aria-hidden="true" />}
          {codigo && <span className="rf-conta-codigo">{codigo}</span>}
          {nome}
        </span>
        <b>{formatar(valor)}</b>
      </div>
      <div className="rf-trilho" style={{ ['--rf-cor' as string]: cor }}>
        <span><i style={{ width: `${Math.max(0, Math.min(100, largura))}%` }} /></span>
        <em>{participacao.toFixed(1).replace('.', ',')}%</em>
      </div>
    </>
  );
}

export type DadosDaBarra = {
  nome: string;
  valor: number;
  /** De 0 a 100, escrito ao lado da barra. */
  participacao: number;
  /** Maior valor do conjunto: é dele que sai a largura. */
  maior: number;
  cor: string;
  formatar: (v: number) => string;
  /** Código da conta, quando houver. */
  codigo?: string;
};

/**
 * Barra que abre e mostra o que há dentro dela. Usa `details`, do próprio
 * navegador: abre sem JavaScript, funciona pelo teclado e o leitor de tela já
 * sabe anunciar o estado. Um botão com estado no cliente daria o mesmo e
 * quebraria com o script desligado.
 */
export function BarraQueAbre({ children, nivel = 1, ...barra }: DadosDaBarra & {
  children: React.ReactNode;
  /** 2 para as barras de dentro de um grupo, que são menores. */
  nivel?: 1 | 2;
}) {
  return (
    <details className={`rf-abre${nivel === 2 ? ' rf-abre-dentro' : ''}`}>
      <summary><CorpoDaBarra {...barra} comSeta /></summary>
      <div className="rf-dentro">{children}</div>
    </details>
  );
}

/**
 * A mesma barra, sem abrir. Para quando não há detalhe por baixo: uma seta que
 * revela uma linha igual à de cima promete mais do que entrega.
 */
export function BarraParada({ nivel = 1, ...barra }: DadosDaBarra & { nivel?: 1 | 2 }) {
  return (
    <div className={`rf-lin${nivel === 2 ? ' rf-lin-dentro' : ''}`}>
      <CorpoDaBarra {...barra} comSeta={false} />
    </div>
  );
}
