import { comOrganizacao } from '../nucleo/db';
import { obterPool } from '../nucleo/pool';
import { permissoesEfetivas } from '../autorizacao/permissoes';
import { sessaoBase } from './sessao';
import { itensDoMenu } from './areas';
import { BarraLateral } from './barra-lateral';

/** Menu lateral exibido só para contas logadas. Os itens vêm das permissões efetivas no servidor. */
export async function MenuLateral() {
  const sessao = await sessaoBase();
  if (!sessao) return null;
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  return <BarraLateral itens={itensDoMenu(permissoes)} />;
}
