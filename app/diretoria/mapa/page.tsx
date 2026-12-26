import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { Constelacao } from '@/src/site/constelacao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mapa de gestão · Golden Park Ecolazer Residence' };

/**
 * Tela principal da Diretoria: a constelação dos setores da associação.
 *
 * A Diretoria faz a gestão do conjunto, e o que ela precisa ver primeiro é como os setores se
 * ligam. Os números de cada setor ficam no painel do Administrativo, que opera o dia a dia.
 *
 * O estado de cada setor vem da configuração de navegação, não daqui: a tela não consegue
 * anunciar como operacional um módulo que ninguém abre.
 */
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/diretoria/mapa');
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('gestao.mapa')) return <p role="alert">Sua conta não tem acesso ao mapa de gestão.</p>;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Mapa de gestão</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <Constelacao />
    </div>
  );
}
