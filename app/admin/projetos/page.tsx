import { painelSetorObras, PERMISSOES_SETOR_OBRAS } from '@/src/obras/painel';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { hojeSaoPaulo, saudacaoSaoPaulo } from '@/src/painel/datas';
import { MapaGestao } from '@/src/site/mapa-gestao';
import { RecarregarPeriodico } from '@/src/site/recarregar-periodico';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Setor de Obras · Administração' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!PERMISSOES_SETOR_OBRAS.some((p) => permissoes.has(p))) return <p role="alert">Sua conta não tem permissão para o Setor de Obras.</p>;
  const { agenda, modulos, alertas } = await painelSetorObras(pool, ctx, hojeSaoPaulo(), permissoes);
  const nome = await nomeDeBoasVindasDaConta(pool, ctx.usuarioId);

  return (
    <div className="perfis-tela painel-obras">
      <div className="perfis-titulo">
        <h1>Setor de Obras</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <RecarregarPeriodico segundos={30} />
      <MapaGestao modulos={modulos} agenda={agenda} saudacao={saudacaoSaoPaulo()} nome={nome} />

      {alertas.length > 0 && (
        <section className="perfis-bloco" aria-label="Precisa da sua atenção">
          <header className="perfis-faixa"><span>Precisa da sua atenção ({alertas.length})</span></header>
          <div className="perfis-conteudo">
            <ul>{alertas.map((a, i) => <li key={i}>{a.href ? <a href={a.href}>{a.texto}</a> : a.texto}</li>)}</ul>
          </div>
        </section>
      )}
    </div>
  );
}
