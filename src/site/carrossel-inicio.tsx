'use client';

import { useEffect, useState } from 'react';
import styles from './carrossel-inicio.module.css';

export function CarrosselInicio({ fotos, principal }: { fotos: string[]; principal: boolean }) {
  const [atual, setAtual] = useState(principal && fotos.length ? 1 : 0);
  const [carregadas, setCarregadas] = useState<number[]>([0]);
  const [falhas, setFalhas] = useState<number[]>([]);
  const [solicitadas, setSolicitadas] = useState<number[]>([1]);
  const [pausado, setPausado] = useState(false);
  const [movimentoReduzido, setMovimentoReduzido] = useState(false);
  const [visivel, setVisivel] = useState(true);

  useEffect(() => {
    const midia = window.matchMedia('(prefers-reduced-motion: reduce)');
    const atualizar = () => setMovimentoReduzido(midia.matches);
    const visibilidade = () => setVisivel(!document.hidden);
    atualizar(); visibilidade();
    midia.addEventListener('change', atualizar);
    document.addEventListener('visibilitychange', visibilidade);
    return () => {
      midia.removeEventListener('change', atualizar);
      document.removeEventListener('visibilitychange', visibilidade);
    };
  }, []);

  // Pré-carrega apenas a próxima foto. A imagem da represa permanece como fundo seguro.
  const proximos = Array.from({ length: fotos.length }, (_, i) => (atual + 1 + i) % (fotos.length + 1));
  const proximo = proximos.find(i => !falhas.includes(i));
  useEffect(() => {
    if (proximo != null && proximo !== 0) setSolicitadas(v => v.includes(proximo) ? v : [...v, proximo]);
  }, [proximo]);
  const pronta = proximo != null && carregadas.includes(proximo);
  useEffect(() => {
    if (pausado || movimentoReduzido || !visivel || !carregadas.includes(atual) || !pronta || proximo == null) return;
    const timer = window.setTimeout(() => setAtual(proximo), 5000);
    return () => window.clearTimeout(timer);
  }, [atual, pausado, movimentoReduzido, visivel, pronta, proximo, carregadas]);

  if (!fotos.length) return null;
  return (
    <>
      <div className={styles.fotos} aria-hidden="true">
        {fotos.map((id, i) => solicitadas.includes(i + 1) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={`/fotos-site/${id}`} alt="" className={atual === i + 1 ? styles.ativa : styles.foto}
            onLoad={() => setCarregadas(v => v.includes(i + 1) ? v : [...v, i + 1])}
            onError={() => { setFalhas(v => v.includes(i + 1) ? v : [...v, i + 1]); setAtual(v => v === i + 1 ? 0 : v); }} />
        ))}
      </div>
      {falhas.length < fotos.length && (
        <div className={styles.controles}>
          {!movimentoReduzido && <button type="button" onClick={() => setPausado(v => !v)} aria-label={pausado ? 'Reproduzir fotos' : 'Pausar fotos'} title={pausado ? 'Reproduzir fotos' : 'Pausar fotos'}>{pausado ? '▶' : 'Ⅱ'}</button>}
          <button type="button" disabled={!pronta} onClick={() => proximo != null && setAtual(proximo)} aria-label="Próxima foto" title="Próxima foto">›</button>
        </div>
      )}
    </>
  );
}
