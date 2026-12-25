'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Recarrega os dados da tela de tempos em tempos, para os números acompanharem o que está
 * acontecendo sem ninguém precisar apertar nada.
 *
 * Usa `router.refresh()`, que busca de novo só os dados do servidor: a rolagem, o foco e o que
 * estiver digitado continuam onde estavam — um recarregamento de página inteira jogaria o
 * usuário para o topo a cada meio minuto.
 *
 * Fica parado enquanto a aba está escondida, e atualiza assim que ela volta: atualizar uma tela
 * que ninguém está olhando só gasta banco e bateria.
 */
export function RecarregarPeriodico({ segundos = 30 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tique = () => { if (document.visibilityState === 'visible') router.refresh(); };
    const id = setInterval(tique, Math.max(5, segundos) * 1000);
    document.addEventListener('visibilitychange', tique);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tique); };
  }, [router, segundos]);
  return null;
}
