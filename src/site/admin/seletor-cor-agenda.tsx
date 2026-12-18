'use client';
import { useEffect, useState } from 'react';

type Cor = { nome: string; hex: string };
type Descricao = { modulo: string; categoria: string; exemplo: string; publica: boolean };

/**
 * Item da identidade visual dos eventos: o seletor é controlado, então a
 * amostra e a pré-visualização acompanham a cor escolhida antes de salvar.
 */
export function ItemCorAgenda({ tipo, corSalva, descricao, paleta, podeEditar }: {
  tipo: string;
  corSalva: string;
  descricao: Descricao;
  paleta: Record<string, Cor>;
  podeEditar: boolean;
}) {
  const [corId, setCorId] = useState(corSalva);
  // Volta ao valor do banco depois de salvar (ou se o servidor mudar a cor).
  useEffect(() => setCorId(corSalva), [corSalva]);
  const cor = paleta[corId] ?? paleta[corSalva]!;
  const d = descricao;

  return (
    <li className="cores-agenda-item">
      <div className="cores-agenda-origem">
        <strong>{d.modulo}</strong>
        <span>{d.categoria}</span>
        {!d.publica && <small>Ainda não publica na Agenda Oficial. A cor será usada quando o módulo publicar.</small>}
      </div>
      <div className="cores-agenda-previa" style={{ borderLeftColor: cor.hex === '#ffffff' ? '#c9c2b0' : cor.hex, background: `${cor.hex}1f` }} aria-label={`Pré-visualização em ${cor.nome}`}>
        <span className="cores-agenda-hora">18:00</span>
        <span>{d.exemplo}</span>
      </div>
      {podeEditar ? (
        <label className="cores-agenda-escolha">
          <span className="sr-only">Cor de {d.modulo} · {d.categoria}</span>
          <span className="cores-agenda-amostra" style={{ background: cor.hex, boxShadow: 'inset 0 0 0 1px #c9c2b0' }} aria-hidden="true" />
          <select name={tipo} value={corId} onChange={(e) => setCorId(e.target.value)}>
            {Object.entries(paleta).map(([id, c]) => <option key={id} value={id}>{c.nome}</option>)}
          </select>
        </label>
      ) : (
        <span className="cores-agenda-escolha"><span className="cores-agenda-amostra" style={{ background: cor.hex, boxShadow: 'inset 0 0 0 1px #c9c2b0' }} aria-hidden="true" />{cor.nome}</span>
      )}
    </li>
  );
}
