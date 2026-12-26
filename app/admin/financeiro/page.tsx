import { pct } from '@/src/financeiro/formato';
import { carregarReferencia, listarDemonstrativos } from '@/src/financeiro/servico';
import { classificar } from '@/src/financeiro/classificacao';
import { calcularIndicadores } from '@/src/financeiro/indicadores';
import { resumir, totalGrupo } from '@/src/financeiro/modelo';
import Link from 'next/link';
import { listarDocumentos } from '@/src/fiscal/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { Icone } from '@/src/site/icones';
import { enviarDemonstrativoAcao, publicarDemonstrativoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Financeiro · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
const UNIDADES = 657;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('financeiro.ver')) return <p role="alert">Sua conta não tem permissão para o financeiro.</p>;
  const { ok, erro } = await searchParams;
  const meses = await listarDemonstrativos(pool, ctx);
  const podeEnviar = permissoes.has('financeiro.lancar');
  const podePublicar = permissoes.has('financeiro.aprovar_fechamento');
  const { plano, dePara } = await carregarReferencia(pool, ctx);
  const analise = new Map(
    meses.map((m) => {
      const c = classificar(m, dePara, plano);
      return [m.competencia, { classificacao: c, indicadores: calcularIndicadores(m, c, UNIDADES) }];
    }),
  );
  const documentos = permissoes.has('fiscal.ver') ? await listarDocumentos(pool, ctx) : null;
  const aConferir = documentos?.filter((d) => d.pendencia !== '') ?? [];
  const semEnvio = documentos?.filter((d) => !d.repassadoEm).length ?? 0;
  const pendencias = [...new Set([...analise.values()].flatMap((a) => a.classificacao.pendencias))].sort();

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Financeiro</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <Icone chave="moeda" />
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Enviar o demonstrativo do mês">
        <header className="perfis-faixa"><Icone chave="doc" /><span>Enviar o demonstrativo do mês</span></header>
        <div className="perfis-conteudo">
          <p>
            Envie o PDF do demonstrativo mensal da administradora, o mesmo que acompanha o boleto. O sistema lê os totais
            por conta, receita e grupo de despesa, e guarda o mês como rascunho. Lançamento a lançamento, nomes e
            fornecedores não são guardados nem mostrados ao morador.
          </p>
          {podeEnviar ? (
            <form action={enviarDemonstrativoAcao} encType="multipart/form-data">
              <label>Demonstrativo em PDF<input type="file" name="arquivo" accept="application/pdf,.pdf" required /></label>
              <button className="botao" type="submit">Ler e guardar como rascunho</button>
            </form>
          ) : (
            <p role="status" className="perfis-aviso">Sua conta pode conferir e publicar, mas não enviar o demonstrativo. Quem envia é a conta com a permissão de lançamento (segregação de funções).</p>
          )}
        </div>
      </section>

      {documentos && (
        <section className="perfis-bloco" aria-label="Documentos recebidos por e-mail">
          <header className="perfis-faixa"><Icone chave="doc" /><span>Documentos recebidos por e-mail</span></header>
          <div className="perfis-conteudo">
            <p>
              {documentos.length} guardados · {aConferir.length} a conferir · {semEnvio} sem envio visto à contabilidade.
              Nada daqui entra no demonstrativo sem conferência.
            </p>
            {aConferir.length > 0 && (
              <ul className="fin-adm-pendencias">
                {aConferir.slice(0, 10).map((d) => (
                  <li key={d.id}>
                    {d.emitenteNome || d.arquivoNome}
                    {d.valor === null ? '' : ` · ${reais.format(d.valor)}`} · {d.pendencia}
                  </li>
                ))}
              </ul>
            )}
            <Link className="botao" href="/admin/notas-fiscais">Ver notas fiscais</Link>
          </div>
        </section>
      )}

      {pendencias.length > 0 && (
        <section className="perfis-bloco" aria-label="Contas sem classificação">
          <header className="perfis-faixa"><Icone chave="escudo" /><span>Contas sem classificação</span></header>
          <div className="perfis-conteudo">
            <p>
              Estas contas chegaram no demonstrativo e ainda não têm destino no plano de contas da associação. Enquanto
              isso, entram em &quot;A classificar&quot; e não contam como custeio nem como investimento.
            </p>
            <ul className="fin-adm-pendencias">{pendencias.map((c) => <li key={c}>{c}</li>)}</ul>
            {!podeEnviar && <p role="status" className="perfis-aviso">Quem resolve é a conta com a permissão de lançamento.</p>}
          </div>
        </section>
      )}

      <section className="perfis-bloco" aria-label="Meses">
        <header className="perfis-faixa"><Icone chave="calendario" /><span>{meses.length === 1 ? '1 mês' : `${meses.length} meses`}</span></header>
        {meses.length === 0 && <p className="perfis-vazio">Nenhum mês enviado ainda.</p>}
        {meses.map((m) => {
          const r = resumir(m);
          const grupos = m.despesas.map((g) => ({ nome: g.nome, total: totalGrupo(g) })).sort((a, b) => b.total - a.total);
          return (
            <article key={m.competencia} className="perfis-conteudo fin-adm-mes">
              <h2>
                {nomeMes(m.competencia)}{' '}
                <span className={m.situacao === 'publicado' ? 'status status-ok' : 'status status-andamento'}>
                  {m.situacao === 'publicado' ? `Publicado em ${m.publicadoEm}` : 'Rascunho'}
                </span>
              </h2>
              <dl className="fin-adm-resumo">
                <div><dt>Saldo anterior</dt><dd>{reais.format(r.anterior)}</dd></div>
                <div><dt>Receitas</dt><dd>{reais.format(r.receitas)}</dd></div>
                <div><dt>Despesas</dt><dd>{reais.format(r.despesas)}</dd></div>
                <div><dt>Resultado</dt><dd>{reais.format(r.resultado)}</dd></div>
                <div><dt>Saldo final</dt><dd>{reais.format(r.atual)}</dd></div>
              </dl>
              {analise.get(m.competencia) && (() => {
                const { classificacao, indicadores } = analise.get(m.competencia)!;
                return (
                  <dl className="fin-adm-resumo fin-adm-blocos">
                    <div><dt>Custeio</dt><dd>{reais.format(indicadores.custeio)}</dd></div>
                    <div><dt>Investimento</dt><dd>{reais.format(indicadores.investimento)}</dd></div>
                    <div><dt>Financiamento</dt><dd>{reais.format(indicadores.financiamento)}</dd></div>
                    <div><dt>Taxa cobre o custeio</dt><dd>{indicadores.coberturaDaTaxa === null ? '—' : pct(indicadores.coberturaDaTaxa, 0)}</dd></div>
                    <div><dt>Custeio por unidade</dt><dd>{indicadores.custeioPorUnidade === null ? '—' : reais.format(indicadores.custeioPorUnidade)}</dd></div>
                    {classificacao.pendencias.length > 0 && <div><dt>Sem classificação</dt><dd>{classificacao.pendencias.length}</dd></div>}
                  </dl>
                );
              })()}
              <p className="fin-adm-detalhe">
                {m.contas.length} contas · {m.receitas.length} receitas · {grupos.length} grupos de despesa
                {grupos[0] ? ` · maior: ${grupos[0].nome} (${reais.format(grupos[0].total)})` : ''} · lido em {m.registradoEm}
              </p>
              {m.situacao === 'rascunho' && (
                podePublicar ? (
                  <form action={publicarDemonstrativoAcao}>
                    <input type="hidden" name="competencia" value={m.competencia} />
                    <button className="botao" type="submit">Publicar para os moradores</button>
                  </form>
                ) : <p>Aguardando a publicação pela Diretoria.</p>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
