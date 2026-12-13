import Link from 'next/link';
import { comOrganizacao } from '../nucleo/db';
import { obterPool } from '../nucleo/pool';
import { permissoesEfetivas } from '../autorizacao/permissoes';
import { sessaoBase } from './sessao';
import { itensDoMenu } from './areas';

/** Menu lateral exibido só para contas logadas. Os itens vêm das permissões efetivas no servidor. */
export async function MenuLateral() {
  const sessao = await sessaoBase();
  if (!sessao) return null;
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  const itens = itensDoMenu(permissoes);
  const grupos = [...new Set(itens.map((i) => i.grupo))];
  return (
    <aside className="menu-lateral" aria-label="Áreas da conta">
      {grupos.map((grupo) => (
        <div key={grupo}>
          <h2>{grupo}</h2>
          <ul>
            {itens.filter((i) => i.grupo === grupo).map((i) => (
              <li key={i.href}>
                <Link href={i.href}>{i.titulo}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </aside>
  );
}
