import Link from 'next/link';
import { Icone } from './icones';
import { ROTULO_ESTADO, type AgendaDoMapa, type EstadoModulo, type ModuloDoMapa } from '@/src/painel/mapa_gestao';

/**
 * Mapa de gestão: a associação inteira em uma tela, em blocos.
 *
 * Todos os setores ficam à vista ao mesmo tempo, cada um com os seus números — é o que a
 * diretoria pede: acompanhar tudo de uma vez, sem precisar abrir um a um. A agenda ocupa o bloco
 * maior, porque é o que liga todos os setores. Cada bloco inteiro é o caminho para o módulo.
 */

function Selo({ estado }: { estado: EstadoModulo }) {
  return <span className={`bloco-estado bloco-estado-${estado}`}>{ROTULO_ESTADO[estado]}</span>;
}

function Numeros({ numeros }: { numeros: ModuloDoMapa['numeros'] }) {
  return (
    <span className="bloco-numeros">
      {numeros.map((n) => (
        <span key={n.rotulo} className="bloco-numero">
          <strong>{n.valor}</strong>
          <small>{n.rotulo}</small>
        </span>
      ))}
    </span>
  );
}

function BlocoModulo({ modulo }: { modulo: ModuloDoMapa }) {
  const corpo = (
    <>
      <span className="bloco-topo">
        <span className="bloco-ponto" aria-hidden="true" />
        <span className="bloco-icone"><Icone chave={modulo.icone} /></span>
        <span className="bloco-nome">{modulo.nome}</span>
      </span>
      <Selo estado={modulo.estado} />
      {modulo.numeros.length > 0
        ? <Numeros numeros={modulo.numeros} />
        : <span className="bloco-resumo">{modulo.resumo}</span>}
      {modulo.href && <span className="bloco-abrir">Abrir ›</span>}
    </>
  );
  return (
    <li className={`bloco bloco-${modulo.estado}`}>
      {modulo.href
        ? <Link className="bloco-link" href={modulo.href}>{corpo}</Link>
        : <span className="bloco-link">{corpo}</span>}
    </li>
  );
}

export function MapaGestao({
  modulos,
  agenda,
}: {
  modulos: ModuloDoMapa[];
  agenda: AgendaDoMapa;
}) {
  // Em operação primeiro: é onde há número para acompanhar. Dentro de cada grupo vale a ordem de
  // importância da lista de módulos, que não muda.
  const ordenados = [...modulos].sort((a, b) => Number(b.estado === 'ativo') - Number(a.estado === 'ativo'));
  return (
    <div className="painel-mapa">
      {/* Só a logomarca: o nome, a data e a contagem saíam repetidos — a data já está no bloco
          da agenda, logo abaixo. */}
      <p className="painel-mapa-topo">
        <img src="/marca/golden-park-ecolazer-texto-branco.png" alt="Golden Park Ecolazer Residence" />
      </p>

      <ul className="painel-mapa-grade">
        <li className="bloco bloco-ativo bloco-agenda">
          <span className="bloco-link">
            <span className="ag-topo">
              <strong>{agenda.dia}</strong>
              <span>{agenda.diaSemana}<br />{agenda.mes}</span>
            </span>
            {agenda.proximos.length > 0 ? (
              <ul className="ag-lista">
                {agenda.proximos.map((c) => (
                  <li key={`${c.data}-${c.titulo}`}>
                    <span className="ag-dia">{c.quando}</span>
                    <span className="ag-nome">{c.titulo}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="ag-vazio">Nenhum compromisso marcado daqui para a frente.</span>
            )}
          </span>
        </li>
        {ordenados.map((m) => <BlocoModulo key={m.id} modulo={m} />)}
      </ul>
    </div>
  );
}
