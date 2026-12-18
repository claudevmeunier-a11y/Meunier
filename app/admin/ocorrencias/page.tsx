import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { ListaOcorrencias, type BuscaOcorrencias } from '@/src/site/admin/lista-ocorrencias';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ocorrências · Administração' };

/** Lista de ocorrências e solicitações (saiu do painel inicial, que ficou só com os indicadores). */
export default async function Pagina({ searchParams }: { searchParams: Promise<BuscaOcorrencias> }) {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const verFila = permissoes.has('servicos.decidir');
  const verOcorrencias = permissoes.has('ocorrencias.administrar');
  const busca = await searchParams;
  if (!verFila && !verOcorrencias) return <p role="alert">Sua conta não tem permissão para ver as ocorrências.</p>;
  return (
    <>
      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      <ListaOcorrencias ctx={ctx} busca={busca} verSolicitacoes={verFila} verOcorrencias={verOcorrencias} />
    </>
  );
}
