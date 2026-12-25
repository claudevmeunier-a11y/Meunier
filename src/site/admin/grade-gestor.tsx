import Link from 'next/link';
import { Icone } from '@/src/site/icones';
import type { ChaveIcone } from '@/src/site/areas';
import { ordenarMenu } from './ordenar-menu';

/**
 * Tela inicial do Gestor do sistema: todos os módulos de uma vez, em grade.
 *
 * O gestor entra para controlar a plataforma, não para percorrer um módulo por
 * vez. Com a grade no centro, a barra lateral deixa de ter função: ela repetiria
 * os mesmos destinos num espaço mais apertado. Por isso a tela do gestor não
 * tem lateral, e esta grade é a navegação dele.
 *
 * A ordem é a mesma do menu lateral dos outros perfis — alfabética, com o Início
 * no topo —, para quem usa os dois não ter de aprender duas disposições.
 */
export function GradeGestor({
  itens,
  titulo = 'Módulos da plataforma',
  descricao,
}: {
  itens: { id: string; rotulo: string; href: string; icone: ChaveIcone }[];
  titulo?: string;
  descricao?: string;
}) {
  // O Início é esta própria tela: não entra como atalho para si mesma.
  const destinos = ordenarMenu(itens.filter((i) => i.href !== '/admin/painel'));
  return (
    <section className="gestor-grade" aria-labelledby="gestor-grade-titulo">
      <div className="gestor-grade-topo">
        <h1 id="gestor-grade-titulo">{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      <ul>
        {destinos.map((i) => (
          <li key={i.id}>
            <Link href={i.href}>
              <span className="gestor-grade-icone" aria-hidden="true"><Icone chave={i.icone} /></span>
              <span className="gestor-grade-rotulo">{i.rotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
      {destinos.length === 0 && <p className="gestor-grade-vazia" role="status">Nenhum módulo liberado para esta conta.</p>}
    </section>
  );
}
