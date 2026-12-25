import type { VisitaAvaliavel } from '@/src/servicos/food_truck_avaliacoes';
import { avaliarVisitaAcao } from './acoes';

const ESTRELA = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';

function dataCurta(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

/**
 * Avaliação das visitas que já aconteceram, na própria agenda do morador.
 * Fica aqui, e não em uma tela à parte, porque é onde ele já vê quem veio e quando: avaliar
 * passa a ser um gesto no que ele está lendo, não mais uma página para lembrar de abrir.
 */
export function AvaliarVisitas({ visitas }: { visitas: VisitaAvaliavel[] }) {
  if (visitas.length === 0) return null;
  return (
    <ul className="av-avaliar">
      {visitas.map((v) => (
        <li key={v.id} className="av-visita">
          <div className="av-visita-topo">
            <span className="av-visita-nome">{v.nome}</span>
            <span className="av-visita-data">visita de {dataCurta(v.data)}</span>
            {v.minhaNota !== null && <span className="av-feita">você deu {v.minhaNota} {v.minhaNota === 1 ? 'estrela' : 'estrelas'}</span>}
          </div>
          <form action={avaliarVisitaAcao}>
            <input type="hidden" name="visita" value={v.id} />
            <fieldset className="av-escolha">
              <legend className="sr-only">Nota para {v.nome}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n}>
                  <input type="radio" id={`n-${v.id}-${n}`} name="nota" value={n} defaultChecked={v.minhaNota === n} required />
                  <label htmlFor={`n-${v.id}-${n}`} title={`${n} de 5`}>
                    <span className="sr-only">{n} de 5</span>
                    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" style={{ fill: v.minhaNota !== null && n <= v.minhaNota ? 'currentColor' : 'none' }}>
                      <path d={ESTRELA} />
                    </svg>
                  </label>
                </span>
              ))}
            </fieldset>
            <label>
              <span className="sr-only">Comentário sobre {v.nome}</span>
              <textarea className="av-comentario-campo" name="comentario" maxLength={600} defaultValue={v.meuComentario ?? ''} placeholder="Conte como foi (opcional)" />
            </label>
            <div className="av-visita-acoes">
              <button className="botao" type="submit">{v.minhaNota === null ? 'Enviar avaliação' : 'Atualizar avaliação'}</button>
            </div>
          </form>
        </li>
      ))}
    </ul>
  );
}
