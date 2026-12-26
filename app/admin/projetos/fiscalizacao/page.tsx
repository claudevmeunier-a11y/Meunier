import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { ETAPAS_FISCALIZACAO, painelFiscalizacao } from '@/src/obras/fiscalizacao';
import { MANUAL_REVISAO } from '@/src/obras/manual_infracoes';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { exigirAdministracao } from '@/src/site/sessao';
import { manualAcao, orientarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fiscalização de obras · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  let dados;
  try {
    dados = await painelFiscalizacao(obterPool(), ctx);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para a fiscalização.</p>;
    throw e;
  }
  const { casos, infracoes, unidades } = dados;
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Fiscalização de obras</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Nova orientação">
        <header className="perfis-faixa"><span>Registrar visita com orientação verbal</span></header>
        {infracoes.length === 0 ? (
          <form action={manualAcao} className="perfis-conteudo">
            <p>O manual de infrações ainda não foi carregado.</p>
            <button type="submit" className="botao">Carregar manual {MANUAL_REVISAO}</button>
          </form>
        ) : (
          <form action={orientarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <label>Unidade
              <select name="unidadeId" required defaultValue=""><option value="" disabled>Escolha</option>
                {unidades.map((u) => <option key={u.id} value={u.id}>{u.identificador}</option>)}</select>
            </label>
            <label>Infração
              <select name="codigo" required defaultValue=""><option value="" disabled>Escolha</option>
                {infracoes.map((i) => <option key={i.codigo} value={i.codigo}>{i.codigo} · {i.titulo}</option>)}</select>
            </label>
            <label>Data da visita<input type="date" name="data" required defaultValue={hojeSaoPaulo()} max={hojeSaoPaulo()} /></label>
            <label>O que foi visto<textarea name="descricao" required maxLength={3000} rows={3} /></label>
            <label>Foto ou PDF (opcional)<input type="file" name="anexo" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
            <button type="submit" className="botao">Registrar</button>
          </form>
        )}
      </section>

      <section className="perfis-bloco" aria-label="Casos">
        <header className="perfis-faixa"><span>Casos ({casos.length})</span></header>
        {casos.length === 0 && <p className="perfis-vazio">Nenhum caso.</p>}
        <ul className="perfis-lista">
          {casos.map((f) => (
            <li className="perfis-linha" key={f.id}>
              <div className="perfis-dados">
                <span className="perfis-nome"><a href={`/admin/projetos/fiscalizacao/${f.id}`}>{f.unidade} · {f.codigo} {f.titulo}</a></span>
                <span className="perfis-papel">{ETAPAS_FISCALIZACAO[f.etapa]}</span>
                <span className="perfis-data">{f.protocolo}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
