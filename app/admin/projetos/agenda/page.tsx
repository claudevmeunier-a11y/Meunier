import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { painelAgenda, TIPOS_LOCAL, type Local } from '@/src/obras/agenda';
import { dataBr } from '@/src/obras/fiscalizacao';
import { hojeSaoPaulo, somarDias } from '@/src/painel/datas';
import { exigirAdministracao } from '@/src/site/sessao';
import { comPendenciaAcao, incluirAcao, retirarAcao, semPendenciaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda de vistorias · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  let dados;
  try {
    dados = await painelAgenda(obterPool(), ctx);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para a agenda de vistorias.</p>;
    throw e;
  }
  const { locais, unidades, infracoes } = dados;
  const hoje = hojeSaoPaulo();
  const fimDaSemana = somarDias(hoje, 6);
  const grupos = [
    { titulo: 'Vencidas', itens: locais.filter((l) => l.proximaEm < hoje) },
    { titulo: 'Próximos 7 dias', itens: locais.filter((l) => l.proximaEm >= hoje && l.proximaEm <= fimDaSemana) },
    { titulo: 'Mais adiante', itens: locais.filter((l) => l.proximaEm > fimDaSemana) },
  ];

  const item = (l: Local) => (
    <li className="perfis-linha" key={l.unidadeId}>
      <div className="perfis-dados">
        <span className="perfis-nome">{l.unidade}</span>
        <span className="perfis-papel">{TIPOS_LOCAL[l.tipo]} · visita em {dataBr(l.proximaEm)}</span>
        <span className="perfis-data">{l.ultimaEm
          ? `Última: ${dataBr(l.ultimaEm)}, ${l.ultimoResultado === 'com_pendencia' ? 'com pendência' : 'sem pendência'}`
          : 'Ainda sem visita registrada'}</span>
      </div>
      <div>
        {l.ultimaEm === hoje ? <p><small>Visita de hoje registrada.</small></p> : (
          <>
            <form action={semPendenciaAcao}>
              <input type="hidden" name="unidadeId" value={l.unidadeId} />
              <button type="submit" className="botao">Sem pendência</button>
            </form>
            <details>
              <summary>Com pendência</summary>
              {infracoes.length === 0 ? <p><a href="/admin/projetos/fiscalizacao">Carregue o manual de infrações.</a></p> : (
                <form action={comPendenciaAcao} encType="multipart/form-data">
                  <input type="hidden" name="unidadeId" value={l.unidadeId} />
                  <label>Infração
                    <select name="codigo" required defaultValue=""><option value="" disabled>Escolha</option>
                      {infracoes.map((i) => <option key={i.codigo} value={i.codigo}>{i.codigo} · {i.titulo}</option>)}</select>
                  </label>
                  <label>O que foi visto<textarea name="descricao" required maxLength={3000} rows={3} /></label>
                  <label>Foto (opcional)<input type="file" name="anexo" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
                  <button type="submit" className="botao">Registrar pendência</button>
                </form>
              )}
            </details>
          </>
        )}
        <details>
          <summary>Retirar da agenda</summary>
          <form action={retirarAcao}>
            <input type="hidden" name="unidadeId" value={l.unidadeId} />
            <button type="submit">Confirmar: obra concluída ou casa ocupada</button>
          </form>
        </details>
      </div>
    </li>
  );

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Agenda de vistorias</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {grupos.map((g) => (
        <section key={g.titulo} className="perfis-bloco" aria-label={g.titulo}>
          <header className="perfis-faixa"><span>{g.titulo} ({g.itens.length})</span></header>
          {g.itens.length === 0 ? <p className="perfis-vazio">Nenhuma visita.</p> : <ul className="perfis-lista">{g.itens.map(item)}</ul>}
        </section>
      ))}

      <section className="perfis-bloco" aria-label="Incluir na agenda">
        <header className="perfis-faixa"><span>Incluir na agenda</span></header>
        <form action={incluirAcao} className="perfis-conteudo">
          <label>Unidade
            <select name="unidadeId" required defaultValue=""><option value="" disabled>Escolha</option>
              {unidades.map((u) => <option key={u.id} value={u.id}>{u.identificador}</option>)}</select>
          </label>
          <label>Tipo
            <select name="tipo" defaultValue="obra">
              {Object.entries(TIPOS_LOCAL).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </label>
          <label>Primeira visita<input type="date" name="data" required defaultValue={hoje} min={hoje} /></label>
          <button type="submit" className="botao">Incluir</button>
        </form>
      </section>
    </div>
  );
}
