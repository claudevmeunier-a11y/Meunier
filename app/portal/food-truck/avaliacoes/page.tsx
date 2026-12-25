import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { comentariosDoFornecedor, estrelas, mediaDaCategoria, notaEscrita, resumoDoFornecedor } from '@/src/servicos/food_truck_avaliacoes';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { Estrelas } from './estrelas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minhas avaliações · Golden Park Ecolazer Residence' };

const NOME_CATEGORIA: Record<string, string> = { salgado: 'salgado', doce: 'doce', livre: 'livre' };

function dataCurta(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/avaliacoes');
  const pool = obterPool();
  try { await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar')); }
  catch (e) { if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>; throw e; }

  const eu = sessao.ctx.usuarioId;
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, eu);
  const [resumo, comentarios, categoria] = await Promise.all([
    resumoDoFornecedor(pool, sessao.ctx, eu),
    comentariosDoFornecedor(pool, sessao.ctx, eu),
    ficha ? mediaDaCategoria(pool, sessao.ctx, ficha.tipoComida) : Promise.resolve({ media: null, total: 0, fornecedores: 0 }),
  ]);
  const nota = notaEscrita(resumo.media);
  const desenho = estrelas(resumo.media ?? 0);
  const maior = Math.max(1, ...[5, 4, 3, 2, 1].map((n) => resumo.distribuicao[n as 1 | 2 | 3 | 4 | 5]));

  return (
    <div className="perfis-tela portal-tela av-tela">
      <div className="perfis-titulo"><h1>Minhas avaliações</h1><span className="perfis-titulo-linha" aria-hidden="true" /></div>

      <section className="perfis-bloco portal-bloco">
        <header className="perfis-faixa">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" /></svg>
          <span>Sua nota</span>
        </header>
        <div className="perfis-corpo">
          <div className="av-resumo">
            <Estrelas estrelas={desenho} rotulo={resumo.media === null ? 'Ainda sem nota' : `Nota ${nota} de 5`} />
            <strong className="av-nota">{nota}</strong>
            <span className="av-total">
              {resumo.total === 0 ? 'nenhuma avaliação ainda' : resumo.total === 1 ? '1 avaliação' : `${resumo.total} avaliações`}
            </span>
          </div>

          {categoria.media !== null && (
            <div className="av-comparacao">
              <span className="av-comparacao-rotulo">
                Média dos Food Trucks de {NOME_CATEGORIA[ficha?.tipoComida ?? ''] ?? 'mesma categoria'}
                {categoria.fornecedores > 1 ? ` (${categoria.fornecedores} fornecedores)` : ''}
              </span>
              <span className="av-comparacao-valor">
                <Estrelas estrelas={estrelas(categoria.media)} tamanho={16} rotulo={`Média da categoria: ${notaEscrita(categoria.media)} de 5`} />
                <strong>{notaEscrita(categoria.media)}</strong>
              </span>
              {resumo.media !== null && (
                <span className="av-comparacao-frase">
                  {resumo.media > categoria.media
                    ? 'Sua nota está acima da média da sua categoria.'
                    : resumo.media < categoria.media
                      ? 'Sua nota está abaixo da média da sua categoria.'
                      : 'Sua nota está na média da sua categoria.'}
                </span>
              )}
            </div>
          )}

          {resumo.total > 0 ? (
            <ul className="av-distribuicao">
              {([5, 4, 3, 2, 1] as const).map((n) => (
                <li key={n}>
                  <span className="av-dist-nota">{n}</span>
                  <span className="av-dist-barra"><span className="av-dist-cheio" style={{ width: `${(resumo.distribuicao[n] / maior) * 100}%` }} /></span>
                  <span className="av-dist-qtd">{resumo.distribuicao[n]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="av-vazio">
              Os moradores avaliam a visita depois que ela acontece. Assim que as primeiras notas chegarem,
              a média aparece aqui.
            </p>
          )}
        </div>
      </section>

      <section className="perfis-bloco portal-bloco">
        <header className="perfis-faixa">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 20.5l1.6-4.9A8.4 8.4 0 0 1 3.6 11 8.4 8.4 0 0 1 12 2.6a8.4 8.4 0 0 1 9 8.9z" /></svg>
          <span>Comentários</span>
        </header>
        <div className="perfis-corpo">
          {comentarios.length === 0 ? (
            <p className="av-vazio">Nenhum comentário por enquanto.</p>
          ) : (
            <ul className="av-comentarios">
              {comentarios.map((c) => (
                <li key={`${c.visitaId}-${c.autor}-${c.criadoEm}`} className="av-comentario">
                  <div className="av-comentario-topo">
                    <Estrelas estrelas={estrelas(c.nota)} tamanho={15} rotulo={`Nota ${c.nota} de 5`} />
                    <span className="av-comentario-autor">{c.autor}</span>
                    <span className="av-comentario-data">visita de {dataCurta(c.data)}</span>
                  </div>
                  <p className="av-comentario-texto">{c.comentario}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
