import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pessoaParaEdicao } from '@/src/identidade/gestao_usuarios';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { editarPessoaAcao } from './acoes';
import { FormularioSenha } from './formulario-senha';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Editar perfil · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function Pagina({ params, searchParams }: { params: Promise<{ participacao: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { participacao } = await params;
  const { ok, erro } = await searchParams;
  if (!UUID.test(participacao)) notFound();
  let pessoa;
  try {
    pessoa = await pessoaParaEdicao(obterPool(), ctx, participacao);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Só o Gestor do sistema pode editar perfis.</p>;
    throw e;
  }
  if (!pessoa) notFound();

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Editar perfil</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><Link className="ft-voltar-texto" href="/admin/usuarios">‹ Perfis e permissões</Link></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="editar-dados">
        <header className="perfis-faixa"><h2 id="editar-dados">Dados de acesso</h2></header>
        <div className="perfis-corpo">
          <p>Perfil: {pessoa.papeis.join(', ') || 'Sem perfil'}{pessoa.ativo ? '' : ' (Inativa)'}. Para mudar as permissões, use o ícone do olho na lista.</p>
          <form action={editarPessoaAcao}>
            <input type="hidden" name="participacao" value={pessoa.participacaoId} />
            <div className="perfis-novo-campos">
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">Nome</span>
                <input name="nome" required minLength={2} maxLength={120} defaultValue={pessoa.nome} />
              </label>
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">E-mail (login)</span>
                <input name="email" type="email" required maxLength={200} autoComplete="off" defaultValue={pessoa.email} />
              </label>
            </div>
            <p><small>Ao trocar o e-mail, a pessoa passa a entrar com o novo endereço{pessoa.propria ? '' : ' e sai de todos os dispositivos'}. A senha continua a mesma.</small></p>
            <button className="perfis-cadastrar" type="submit">Salvar dados</button>
          </form>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="editar-senha">
        <header className="perfis-faixa"><h2 id="editar-senha">Nova senha temporária</h2></header>
        <div className="perfis-corpo">
          {pessoa.propria
            ? <p>Esta é a sua conta. Para trocar a sua senha, use <Link href="/meu-perfil">Meu perfil</Link>.</p>
            : <FormularioSenha participacao={pessoa.participacaoId} nome={pessoa.nome} />}
        </div>
      </section>
    </div>
  );
}
