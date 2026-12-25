import Link from 'next/link';
import { Icone } from './icones';
import { ROTULO_ESTADO, type AgendaDoMapa, type EstadoModulo, type ModuloDoMapa } from '@/src/painel/mapa_gestao';

/**
 * Mapa de gestão: a data de hoje e os próximos compromissos no centro, e os setores em volta.
 * A agenda é o que todos os setores têm em comum — é o que liga a associação inteira.
 * Tocar num módulo abre um mini card ao lado dele, com o resumo daquele setor.
 *
 * A seleção vai na URL (?setor=), não em estado de componente: assim a tela continua sendo
 * servida pelo servidor, o botão de voltar funciona e um setor pode ser enviado por link.
 */

const L = 620;
const A = 490;
const CX = L / 2;
const CY = A / 2;
const RAIO_NO = 176;
const RAIO_ROTULO = 212;

function ponto(i: number, total: number, raio: number) {
  const ang = (i / total) * Math.PI * 2 - Math.PI / 2;
  return { x: CX + Math.cos(ang) * raio, y: CY + Math.sin(ang) * raio };
}

function ancora(x: number): 'start' | 'middle' | 'end' {
  if (x > CX + 12) return 'start';
  if (x < CX - 12) return 'end';
  return 'middle';
}

function Selo({ estado }: { estado: EstadoModulo }) {
  return <span className={`mapa-selo mapa-selo-${estado}`}>{ROTULO_ESTADO[estado]}</span>;
}

/**
 * O mini card do setor, ancorado ao lado do próprio módulo no desenho. A posição vem em
 * porcentagem do quadro, e não em pixels, porque o SVG escala com a largura da tela: em pixels
 * o card descolaria do ponto em qualquer tamanho diferente do que foi medido.
 */
function MiniCard({ modulo, x, y }: { modulo: ModuloDoMapa; x: number; y: number }) {
  const lado = x >= CX ? 'dir' : 'esq';
  // O card tem de caber no quadro em qualquer largura de tela. Na horizontal, `min()` o encosta
  // na borda em vez de deixá-lo sair; na vertical, a âncora é limitada para que metade da altura
  // do card caiba acima e abaixo, nos módulos do topo e do pé do mapa.
  const LARGURA = 220;
  const MARGEM = 8;
  const distancia = lado === 'dir' ? (x / L) * 100 : 100 - (x / L) * 100;
  // A folga vem do CSS (`--mapa-folga`): nas telas largas o quadro tem margem em volta do
  // desenho e o card pode avançar nela; nas estreitas não há folga e ele fica dentro do palco.
  const posicao = `min(calc(${distancia.toFixed(2)}% + 18px), calc(100% + var(--mapa-folga, 0px) - ${LARGURA + MARGEM}px))`;
  const topo = Math.min(74, Math.max(26, (y / A) * 100));
  const conteudo = (
    <>
      <span className="mapa-mini-faixa">
        <span className="mapa-mini-icone"><Icone chave={modulo.icone} /></span>
        <span className="mapa-mini-nome">{modulo.nome}</span>
      </span>
      <span className="mapa-mini-corpo">
        <Selo estado={modulo.estado} />
        <span className="mapa-mini-resumo">{modulo.resumo}</span>
        {modulo.numeros.length > 0 && (
          <span className="mapa-mini-numeros">
            {modulo.numeros.map((n) => (
              <span key={n.rotulo} className="mapa-numero">
                <strong>{n.valor}</strong>
                <small>{n.rotulo}</small>
              </span>
            ))}
          </span>
        )}
        {modulo.href
          ? <span className="mapa-mini-abrir">Abrir {modulo.nome} ›</span>
          : <span className="mapa-mini-sem">Ainda não tem tela. Quando for liberado, acende no mapa.</span>}
      </span>
    </>
  );
  return (
    <aside
      className={`mapa-mini mapa-mini-${lado} mapa-mini-${modulo.estado}`}
      style={lado === 'dir' ? { left: posicao, top: `${topo}%` } : { right: posicao, top: `${topo}%` }}
      aria-live="polite"
    >
      {/* O card inteiro é o caminho para o módulo: um resumo que já leva para dentro. */}
      {modulo.href
        ? <Link className="mapa-mini-link" href={modulo.href}>{conteudo}</Link>
        : <span className="mapa-mini-link">{conteudo}</span>}
      {/* O fechar fica fora do link do card: link dentro de link não existe em HTML. */}
      <Link className="mapa-mini-fechar" href="?" scroll={false} aria-label={`Fechar ${modulo.nome}`}>×</Link>
    </aside>
  );
}

export function MapaGestao({
  modulos,
  agenda,
  emOperacao,
  total,
  setor = null,
}: {
  modulos: ModuloDoMapa[];
  agenda: AgendaDoMapa;
  emOperacao: number;
  total: number;
  setor?: string | null;
}) {
  const indiceAberto = modulos.findIndex((m) => m.id === setor);
  const aberto = indiceAberto >= 0 ? modulos[indiceAberto] : null;
  const ancora0 = aberto ? ponto(indiceAberto, modulos.length, RAIO_NO) : null;
  return (
    <div className="mapa">
      <div className="mapa-desenho">
        {/* Duas caixas: `mapa-tela` é exatamente o SVG, e é a ela que o calendário se prende;
            `mapa-palco` é a mesma caixa quando o mini card flutua, e cresce quando ele desce para
            baixo do desenho. Separar as duas impede que o card empurre o centro do calendário. */}
        <div className="mapa-palco">
        <div className="mapa-tela">
        <svg viewBox={`0 0 ${L} ${A}`} role="group" aria-label={`Mapa de gestão: ${total} módulos, ${emOperacao} em operação. Escolha um módulo para ver o setor.`}>
          {/* O neon é uma cópia desfocada por baixo do traço nítido. Sombra de CSS não serve:
              ela pinta para fora da figura inteira, e o que se quer é cada ramo aceso por si. */}
          <defs>
            <filter id="mapa-brilho" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="4.5" result="borrado" />
              <feMerge>
                <feMergeNode in="borrado" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>


          <circle className="mapa-halo" cx={CX} cy={CY} r={96} />

          {modulos.map((m, i) => {
            const p = ponto(i, modulos.length, RAIO_NO);
            const r = ponto(i, modulos.length, RAIO_ROTULO);
            const anc = ancora(r.x);
            return (
              <Link
                key={m.id}
                href={`?setor=${m.id}`}
                scroll={false}
                className={`mapa-no mapa-no-${m.estado}${m.id === setor ? ' mapa-no-aberto' : ''}`}
                aria-label={`${m.nome}: ${ROTULO_ESTADO[m.estado]}`}
              >
                {/* Alvo de toque generoso e invisível: o círculo desenhado é pequeno demais
                    para o dedo, e o rótulo fica longe dele. */}
                <circle className="mapa-no-alvo" cx={p.x} cy={p.y} r={26} />
                <circle className="mapa-no-ponto" cx={p.x} cy={p.y} r={13} filter={m.estado === 'ativo' ? 'url(#mapa-brilho)' : undefined} />
                <text x={r.x} y={r.y + 4} textAnchor={anc}>{m.nome}</text>
              </Link>
            );
          })}
        </svg>
        {/* O centro é HTML sobre o desenho, e não texto em SVG: uma lista fica legível e
            acessível em HTML, e ilegível num SVG escalado. */}
        <div className="mapa-centro-agenda">
          <p className="mapa-ag-hoje">
            <strong>{agenda.dia}</strong>
            <span>{agenda.diaSemana}<br />{agenda.mes}</span>
          </p>
          {agenda.proximos.length > 0 ? (
            <ul className="mapa-ag-lista">
              {agenda.proximos.map((c) => (
                <li key={`${c.data}-${c.titulo}`}>
                  <span className="mapa-ag-dia">{c.quando}</span>
                  <span className="mapa-ag-nome">{c.titulo}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mapa-ag-vazio">Nenhum compromisso marcado daqui para a frente.</p>
          )}
        </div>
        </div>
        {aberto && ancora0 && <MiniCard modulo={aberto} x={ancora0.x} y={ancora0.y} />}
        </div>
      </div>

      {!aberto && <p className="mapa-dica">Toque num módulo do mapa para abrir o setor.</p>}
    </div>
  );
}
