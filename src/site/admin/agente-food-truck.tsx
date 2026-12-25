import Link from 'next/link';
import { frase, type Achado, type BriefingFoodTruck } from '@/src/servicos/agente_food_truck';

/**
 * Agente do Food Truck na tela: o que precisa de atenção hoje, em ordem de urgência.
 *
 * Cada linha é um número conferido no banco e um caminho para resolver. O agente aponta; quem
 * decide é a administração. Setor sem pendência diz que está em dia, em vez de sumir da tela.
 */

const ROTULO = { urgente: 'Resolver hoje', atencao: 'Vale olhar', informe: 'Para saber' } as const;

function Linha({ achado }: { achado: Achado }) {
  return (
    <li className={`agente-linha agente-${achado.gravidade}`}>
      <Link href={achado.href} className="agente-link">
        <span className="agente-selo">{ROTULO[achado.gravidade]}</span>
        <strong className="agente-frase">{frase(achado)}</strong>
        <span className="agente-acao">{achado.acao}</span>
      </Link>
    </li>
  );
}

export function AgenteFoodTruck({ briefing }: { briefing: BriefingFoodTruck }) {
  const { achados, diasVazios, tudoEmDia } = briefing;
  return (
    <section className="perfis-bloco agente" aria-labelledby="agente-titulo">
      <header className="perfis-faixa">
        <h2 id="agente-titulo">O que precisa de atenção</h2>
      </header>
      <div className="perfis-corpo">
        {tudoEmDia && achados.length === 0 && (
          <p className="agente-ok">Nada pendente no Food Truck agora.</p>
        )}
        {tudoEmDia && achados.length > 0 && (
          <p className="agente-ok">Nada a resolver. O que segue é só para saber.</p>
        )}
        {achados.length > 0 && (
          <ul className="agente-lista">
            {achados.map((a) => <Linha key={a.chave} achado={a} />)}
          </ul>
        )}
        {diasVazios.length > 0 && (
          <p className="agente-dias">
            Sem fornecedor marcado: {diasVazios.map((d) => `${d.slice(8)}/${d.slice(5, 7)}`).join(' · ')}
          </p>
        )}
      </div>
    </section>
  );
}
