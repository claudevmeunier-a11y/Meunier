import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { hojeSaoPaulo, saudacaoSaoPaulo } from '@/src/painel/datas';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { mapaDeGestao } from '@/src/painel/mapa_gestao';
import { MapaGestao } from '@/src/site/mapa-gestao';
import { RecarregarPeriodico } from '@/src/site/recarregar-periodico';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mapa de gestão · Golden Park Ecolazer Residence' };

/**
 * Mapa de gestão do Golden Park: a associação inteira em uma tela.
 * O estado de cada módulo é derivado da configuração de navegação, então o mapa não pode anunciar
 * como operacional um módulo que ninguém consegue abrir.
 */
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/diretoria/mapa');
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  // Tela da Diretoria. O Administrativo opera os módulos; a visão do conjunto é de quem dirige.
  if (!permissoes.has('gestao.mapa')) return <p role="alert">Sua conta não tem acesso ao mapa de gestão.</p>;

  const mapa = await mapaDeGestao(pool, sessao.ctx, hojeSaoPaulo(), permissoes);
  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Mapa de gestão</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {/* Os números acompanham o que está acontecendo sem ninguém apertar nada. */}
      <RecarregarPeriodico segundos={30} />
      <MapaGestao modulos={mapa.modulos} agenda={mapa.agenda} saudacao={saudacaoSaoPaulo()} nome={nome} />
    </div>
  );
}
