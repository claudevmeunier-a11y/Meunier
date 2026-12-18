import Link from 'next/link';
import { MINIMO_POR_QUADRA, perfilMoradores, type TotaisPerfil } from '@/src/cadastro/perfil_moradores';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Perfil dos moradores · Administração' };

const n = (v: number) => v.toLocaleString('pt-BR');

function Celulas({ t }: { t: TotaisPerfil }) {
  return <><td data-rotulo="Homens">{n(t.homens)}</td><td data-rotulo="Mulheres">{n(t.mulheres)}</td><td data-rotulo="Outro ou não informado">{n(t.naoInformado)}</td><td data-rotulo="Total"><strong>{n(t.total)}</strong></td></>;
}

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  let p: Awaited<ReturnType<typeof perfilMoradores>>;
  try {
    p = await perfilMoradores(obterPool(), ctx);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return <p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não tem permissão para ver o perfil dos moradores.</p>;
    throw erro;
  }
  const incompletos = p.incompletos.reduce((t, u) => t + u.quantidade, 0);
  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Perfil dos moradores</h1>
          <p className="painel-data">Cadastros validados no Meunier, só em totais.{p.idadeMedia !== null && ` Idade média: ${n(p.idadeMedia)} anos.`}</p>
        </div>
        <Link href="/admin/unidades">‹ Unidades</Link>
      </div>

      <section className="painel-cartao perfil-bloco" aria-labelledby="perfil-faixas">
        <header className="painel-faixa"><h2 id="perfil-faixas">Por idade e sexo</h2><span className="painel-faixa-acao">{n(p.geral.total)} {p.geral.total === 1 ? 'morador' : 'moradores'}</span></header>
        {p.geral.total === 0 ? <p className="perfis-vazio">Nenhum morador validado com data de nascimento.</p> : (
          <table className="painel-tabela">
            <thead><tr><th scope="col">Faixa etária</th><th scope="col">Homens</th><th scope="col">Mulheres</th><th scope="col">Outro ou não informado</th><th scope="col">Total</th></tr></thead>
            <tbody>
              {p.faixas.map((f) => <tr key={f.rotulo}><td>{f.rotulo}</td><Celulas t={f} /></tr>)}
              <tr><td><strong>Total</strong></td><Celulas t={p.geral} /></tr>
            </tbody>
          </table>
        )}
      </section>

      {p.quadras.length > 0 && (
        <section className="painel-cartao perfil-bloco" aria-labelledby="perfil-quadras">
          <header className="painel-faixa"><h2 id="perfil-quadras">Por quadra</h2></header>
          <table className="painel-tabela">
            <thead><tr><th scope="col">Quadra</th><th scope="col">Crianças</th><th scope="col">Homens</th><th scope="col">Mulheres</th><th scope="col">Outro ou não informado</th><th scope="col">Total</th></tr></thead>
            <tbody>
              {p.quadras.map((q) => (
                <tr key={q.quadra}><td>{q.quadra}</td>{q.totais
                  ? <><td data-rotulo="Crianças">{n(q.totais.criancas)}</td><Celulas t={q.totais} /></>
                  : <td colSpan={5}>Menos de {MINIMO_POR_QUADRA} cadastros</td>}</tr>
              ))}
            </tbody>
          </table>
          <p className="perfis-vazio">Homens e mulheres incluem as crianças. Quadras com menos de {MINIMO_POR_QUADRA} cadastros não são detalhadas, para proteger a privacidade das famílias.</p>
        </section>
      )}

      <section className="painel-cartao perfil-bloco" aria-labelledby="perfil-incompletos">
        <header className="painel-faixa"><h2 id="perfil-incompletos">Cadastros incompletos</h2><span className="painel-faixa-acao">{n(incompletos)}</span></header>
        {p.incompletos.length === 0 ? <p className="perfis-vazio">Todos os cadastros validados têm data de nascimento válida.</p> : (
          <>
            <p className="perfis-vazio">Sem data de nascimento, ou com data futura. Não entram nos totais.</p>
            <ul className="perfil-unidades">{p.incompletos.map((u) => <li key={u.unidadeId}><Link href={`/admin/unidades/${u.unidadeId}`}>{u.identificador}</Link> ({u.quantidade})</li>)}</ul>
          </>
        )}
      </section>

      <section className="painel-cartao perfil-bloco" aria-labelledby="perfil-sem-morador">
        <header className="painel-faixa"><h2 id="perfil-sem-morador">Unidades sem morador cadastrado</h2><span className="painel-faixa-acao">{n(p.semMorador.length)}</span></header>
        {p.semMorador.length === 0 ? <p className="perfis-vazio">Todas as unidades ativas têm morador validado.</p> : (
          <ul className="perfil-unidades">{p.semMorador.map((u) => <li key={u.unidadeId}><Link href={`/admin/unidades/${u.unidadeId}`}>{u.identificador}</Link></li>)}</ul>
        )}
      </section>
    </>
  );
}
