import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { FormularioImportacao } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Importar unidades · Administração' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para importar unidades.</p>;
  return (
    <>
      <h1>Importar unidades</h1>
      <p>Primeiro veja a prévia. Só depois de confirmar, as unidades são gravadas. Linhas com erro não são importadas.</p>
      <FormularioImportacao />
    </>
  );
}
