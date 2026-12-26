import Link from 'next/link';
import {
  ancora, curva, ligacoesDaConstelacao, nosDaConstelacao, nosEstreitos,
  CENTRO, QUADRO, CENTRO_ESTREITO, QUADRO_ESTREITO,
  type Ligacao, type NoDaConstelacao,
} from '@/src/painel/constelacao';

/**
 * Constelação dos setores da associação, tela principal da Diretoria.
 *
 * Ao apontar um setor, ele e as ligações dele acendem, e o resto recua. Feito só com CSS
 * (`:has`), sem JavaScript: a tela é desenho e links, e não precisa de estado no navegador.
 *
 * Setor em operação é um link. Setor previsto não leva a lugar nenhum — anunciar caminho para
 * tela que não existe seria dizer que o módulo opera (regra 11).
 */

function Ponto({ no, embaixo = false }: { no: NoDaConstelacao; embaixo?: boolean }) {
  // No arranjo estreito o nome vai sempre embaixo do ponto: não há largura para pô-lo ao lado.
  const anc = embaixo ? 'middle' : ancora(no.x);
  const dx = anc === 'start' ? 19 : anc === 'end' ? -19 : 0;
  const dy = embaixo ? 52 : anc === 'middle' ? (no.y < CENTRO.y ? -18 : 24) : 5;
  const conteudo = (
    <>
      {/* Alvo invisível e generoso: o ponto desenhado é pequeno demais para o dedo. */}
      <circle className="cst-alvo" cx={no.x} cy={no.y} r={30} />
      <circle className={`cst-ponto cst-${no.estado}`} cx={no.x} cy={no.y} r={no.estado === 'ativo' ? 11 : 7} />
      <text className={`cst-rot cst-rot-${no.estado}`} x={no.x + dx} y={no.y + dy} textAnchor={anc}>{no.nome}</text>
    </>
  );
  const classe = `cst-no cst-no-${no.id}`;
  return no.href
    ? <Link href={no.href} className={classe} aria-label={`${no.nome} — abrir o setor`}>{conteudo}</Link>
    : <g className={`${classe} cst-no-parado`} aria-label={`${no.nome} — previsto`}>{conteudo}</g>;
}

function Elo({ l, nos }: { l: Ligacao; nos: Record<string, NoDaConstelacao> }) {
  const a = nos[l.de];
  const b = nos[l.para];
  if (!a || !b) return null;
  return (
    <path
      className={`${l.viva ? 'cst-elo-vivo' : 'cst-elo'} cst-de-${l.de} cst-de-${l.para}`}
      d={curva(a.x, a.y, b.x, b.y)}
    >
      <title>{l.porque}</title>
    </path>
  );
}

function Desenho({ estreito }: { estreito: boolean }) {
  const nos = estreito ? nosEstreitos() : nosDaConstelacao();
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const centro = estreito ? CENTRO_ESTREITO : CENTRO;
  const quadro = estreito ? QUADRO_ESTREITO : QUADRO;
  const ligacoes = ligacoesDaConstelacao();
  const emOperacao = nos.filter((n) => n.estado === 'ativo').length;
  return (
    <svg
      className={`cst-desenho ${estreito ? 'cst-estreito' : 'cst-largo'}`}
      viewBox={`0 0 ${quadro.largura} ${quadro.altura}`}
      role="img"
      aria-hidden={estreito ? undefined : undefined}
      aria-label={`Constelação dos setores da associação: ${emOperacao} de ${nos.length} em operação.`}
    >
      <defs>
        <filter id={`cst-brilho${estreito ? '-e' : ''}`} x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id={`cst-nucleo${estreito ? '-e' : ''}`} x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="20" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id={`cst-ouro${estreito ? '-e' : ''}`}>
          <stop offset="0%" stopColor="#fff6dd" />
          <stop offset="45%" stopColor="#f0cf80" />
          <stop offset="100%" stopColor="#c79a3c" />
        </radialGradient>
      </defs>

      {/* Raios do centro: a associação toca todos os setores, inclusive os que ainda virão. */}
      {nos.map((n) => (
        <path
          key={`raio-${n.id}`}
          className={`${n.estado === 'ativo' ? 'cst-raio-vivo' : 'cst-raio'} cst-de-${n.id}`}
          d={curva(centro.x, centro.y, n.x, n.y, 0.07)}
        />
      ))}
      {ligacoes.map((l) => <Elo key={`${l.de}-${l.para}`} l={l} nos={porId} />)}

      <circle cx={centro.x} cy={centro.y} r={27} fill={`url(#cst-ouro${estreito ? '-e' : ''})`} filter={`url(#cst-nucleo${estreito ? '-e' : ''})`} />
      <text className="cst-centro" x={centro.x} y={centro.y + 54} textAnchor="middle">Golden Park</text>
      <text className="cst-centro-sub" x={centro.x} y={centro.y + 71} textAnchor="middle">ECOLAZER RESIDENCE</text>

      {nos.map((n) => <Ponto key={n.id} no={n} embaixo={estreito} />)}
    </svg>
  );
}

export function Constelacao() {
  return (
    <div className="cst">
      <p className="cst-topo">Golden Park Ecolazer Residence</p>
      <Desenho estreito={false} />
      <Desenho estreito />

      {/* O estado vai escrito na legenda, e não só na cor. */}
      <p className="cst-legenda">
        <span className="cst-chave cst-chave-ativo">Em operação</span>
        <span className="cst-chave cst-chave-previsto">Previsto</span>
        <span className="cst-chave cst-chave-elo">Conversa que já existe</span>
      </p>
    </div>
  );
}
