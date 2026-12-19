import { listarUnidadesAdmin, ROTULO_VINCULO, TIPOS_VINCULO } from '@/src/cadastro/servico';
import { perfilMoradores, percentual } from '@/src/cadastro/perfil_moradores';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { abrirUnidadeAcao, criarUnidadeAcao, encerrarAcao, vincularAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Unidades · Administração' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

const numero = (v: number) => v.toLocaleString('pt-BR');

/** Barras na escala de 0 a 100%. Quantidade e percentual ficam escritos; a barra é só apoio visual. */
function Barras({ titulo, total, itens }: { titulo: string; total: number; itens: { rotulo: string; valor: number }[] }) {
  return (
    <div>
      <h3>{titulo}</h3>
      <ul className="perfil-barras">
        {itens.map((i) => {
          const pct = percentual(i.valor, total);
          return (
            <li key={i.rotulo} title={`${i.rotulo}: ${numero(i.valor)} de ${numero(total)} moradores`}>
              <span>{i.rotulo}</span>
              <span className="perfil-barra-valor"><strong>{numero(i.valor)}</strong> · {pct.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%</span>
              <span className="perfil-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) {
    return <p role="alert">Sua conta não tem permissão para gerenciar unidades.</p>;
  }
  const { ok, erro } = await searchParams;
  const unidades = await listarUnidadesAdmin(pool, ctx);
  const perfil = await perfilMoradores(pool, ctx);
  const { geral } = perfil;
  const semDados = perfil.incompletos.reduce((t, u) => t + u.quantidade, 0);
  const podeDados = permissoes.has('unidades.dados');

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Unidades e moradores</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <a href="/admin/dependentes">Dependentes sem data de nascimento</a>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21V8l9-5 9 5v13" /><path d="M9 21v-6h6v6" /></svg>
      </div>

      {podeDados && <p><a href="/admin/unidades/importar">Importar unidades por CSV</a> · <a href="/admin/unidades/importar-proprietarios">Importar proprietários (lista de membros)</a></p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="estatisticas">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.1-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /></svg>
          <span id="estatisticas">Perfil dos moradores</span>
        </header>
        <div className="perfis-conteudo">
          {geral.total === 0 ? (
            <p>Nenhum morador validado em ocupação aberta.</p>
          ) : (
            <>
              <dl className="perfil-numeros">
                <div><dt>Moradores</dt><dd>{numero(geral.total)}</dd></div>
                <div><dt>Idade média</dt><dd>{numero(perfil.idadeMedia ?? 0)} anos</dd></div>
              </dl>
              <div className="perfil-graficos">
                <Barras titulo="Por sexo" total={geral.total} itens={[
                  { rotulo: 'Homens', valor: geral.homens },
                  { rotulo: 'Mulheres', valor: geral.mulheres },
                  { rotulo: 'Outro ou não informado', valor: geral.naoInformado },
                ]} />
                <Barras titulo="Por faixa etária" total={geral.total} itens={perfil.faixas.map((f) => ({ rotulo: f.rotulo, valor: f.total }))} />
              </div>
            </>
          )}
          {semDados > 0 && <p>{semDados === 1 ? '1 cadastro sem data de nascimento válida não entra' : `${numero(semDados)} cadastros sem data de nascimento válida não entram`} nestes números.</p>}
          <p><a href="/admin/unidades/perfil">Ver detalhes por quadra e pendências de cadastro</a></p>
        </div>
      </section>

      <details className="perfis-recolher perfis-bloco"><summary>Abrir unidade</summary>
        <form action={abrirUnidadeAcao} className="perfis-conteudo">
          <p>
            <label>Selecione a unidade<br />
              <select name="unidadeId" required defaultValue="">
                <option value="" disabled>Escolha uma unidade</option>
                {[...unidades]
                  .sort((a, b) => a.unidade.identificador.localeCompare(b.unidade.identificador, 'pt-BR', { numeric: true, sensitivity: 'base' }))
                  .map((x) => (
                  <option key={x.unidade.id} value={x.unidade.id}>
                    Unidade {x.unidade.identificador}
                  </option>
                ))}
              </select>
            </label>
          </p>
          <button className="botao" type="submit">Abrir ficha</button>
        </form>
      </details>

      {podeDados && (
      <details className="perfis-recolher perfis-bloco"><summary>Nova unidade</summary>
        <form action={criarUnidadeAcao} className="perfis-conteudo">
          <p><label>Unidade (quadra e lote, permanente e único)<br /><input name="identificador" required maxLength={40} /></label></p>
          <p><label>Número<br /><input name="numero" maxLength={20} /></label></p>
          <p><label>Logradouro<br /><input name="logradouro" maxLength={200} /></label></p>
          <p><label>CEP<br /><input name="cep" maxLength={9} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" /></label></p>
          <button className="botao" type="submit">Cadastrar unidade</button>
        </form>
      </details>
      )}

      <section className="perfis-bloco" aria-labelledby="lista">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          <span id="lista">Unidades cadastradas</span>
        </header>
        {unidades.length === 0 && <p className="perfis-vazio">Nenhuma unidade cadastrada.</p>}
        <ul className="perfis-lista">
          {unidades.map((x) => (
            <li key={x.unidade.id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">Unidade {x.unidade.identificador} · <a href={`/admin/unidades/${x.unidade.id}`}>Ficha</a></span>
                <span className="perfis-papel">{x.unidade.tipo}{x.unidade.agrupamento ? ` · ${x.unidade.agrupamento}` : ''}{x.unidade.numero ? ` · nº ${x.unidade.numero}` : ''}</span>
              </div>
              <ul>
                {x.vinculos.length === 0 && <li>Sem vínculos ativos.</li>}
                {x.vinculos.map((v) => (
                  <li key={v.vinculoId}>
                    {v.email} ({ROTULO_VINCULO[v.tipo as keyof typeof ROTULO_VINCULO] ?? v.tipo})
                    <form action={encerrarAcao} className="perfis-em-linha">
                      <input type="hidden" name="vinculoId" value={v.vinculoId} />
                      {' '}<button type="submit">Encerrar vínculo</button>
                    </form>
                  </li>
                ))}
              </ul>
              <form action={vincularAcao} className="perfis-conteudo">
                <input type="hidden" name="unidadeId" value={x.unidade.id} />
                <label>E-mail da pessoa <input name="email" type="email" required /></label>{' '}
                <select name="tipo" defaultValue="morador">
                  {TIPOS_VINCULO.map((t) => <option key={t} value={t}>{ROTULO_VINCULO[t]}</option>)}
                </select>{' '}
                <label><input type="checkbox" name="responsavel" value="sim" /> Responsável pela unidade</label>{' '}
                <button type="submit">Vincular</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
