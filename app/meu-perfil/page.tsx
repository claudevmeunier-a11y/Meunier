import { notFound } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { removerFotoPerfilAcao, salvarFotoPerfilAcao, trocarSenhaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Meu perfil · Golden Park Ecolazer Residence' };

function IconeLapis() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string; pessoal?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { erro, ok, pessoal } = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  const doFoodTruck = permissoes.has('food_truck.agendar');
  if (!pessoal) {
    if (doFoodTruck) {
      const aviso = erro ? `erro=${encodeURIComponent(erro)}` : ok ? `ok=${encodeURIComponent(ok)}` : '';
      redirect(`/portal/food-truck/ficha${aviso ? `?${aviso}` : ''}`);
    }
  }
  const r = await obterPool().query('SELECT nome, email, foto_perfil IS NOT NULL AS tem_foto FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const conta = r.rows[0] as { nome: string; email: string; tem_foto: boolean } | undefined;

  const iniciais = (conta?.nome ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';

  return (
    <div className="perfis-tela perfil-compacto">
      <div className="perfis-titulo">
        <h1>{pessoal && doFoodTruck ? 'Dados da conta' : 'Meu perfil'}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {pessoal && doFoodTruck && <p><a className="botao" href="/portal/food-truck/ficha">Voltar para Meu cadastro</a></p>}

      <h2 className="gp-rotulo-secao">Foto do perfil</h2>
      <ul className="gp-lista">
        <li className="gp-editor">
          <details>
            <summary className="gp-item">
              <span className="perfil-foto" aria-hidden="true">
                {conta?.tem_foto ? <img src={`/meu-perfil/foto?v=${Date.now()}`} alt="" /> : iniciais}
              </span>
              <span className="gp-item-texto">
                <span className="gp-item-descricao">Foto</span>
                <span className="gp-item-titulo">{conta?.tem_foto ? 'Trocar foto' : 'Adicionar foto'}</span>
              </span>
              <span className="gp-lapis"><IconeLapis /></span>
            </summary>
            <form action={salvarFotoPerfilAcao} className="gp-formulario">
              <label>Escolha a foto (JPEG, PNG ou WebP, até 5 MB)<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
              <button className="botao-verde" type="submit">Salvar foto</button>
            </form>
            {conta?.tem_foto && (
              <form action={removerFotoPerfilAcao} className="gp-formulario">
                <button className="botao botao-secundario-contorno" type="submit">Remover foto</button>
              </form>
            )}
          </details>
        </li>
      </ul>

      <h2 className="gp-rotulo-secao">Dados da conta</h2>
      <ul className="gp-lista">
        <li className="gp-item">
          <span className="gp-item-texto">
            <span className="gp-item-descricao">Nome</span>
            <span className="gp-item-titulo">{conta?.nome ?? '—'}</span>
          </span>
        </li>
        <li className="gp-item">
          <span className="gp-item-texto">
            <span className="gp-item-descricao">E-mail</span>
            <span className="gp-item-titulo">{conta?.email ?? '—'}</span>
          </span>
        </li>
      </ul>

      <h2 className="gp-rotulo-secao">Segurança</h2>
      <ul className="gp-lista">
        <li className="gp-editor">
          <details>
            <summary className="gp-item">
              <span className="gp-item-texto">
                <span className="gp-item-descricao">Senha</span>
                <span className="gp-item-titulo">••••••••</span>
              </span>
              <span className="gp-lapis"><IconeLapis /></span>
            </summary>
            <form action={trocarSenhaAcao} className="gp-formulario">
              <label>Senha atual<input name="senhaAtual" type="password" required autoComplete="current-password" /></label>
              <label>Nova senha (mínimo 8 caracteres)<input name="novaSenha" type="password" required minLength={8} autoComplete="new-password" /></label>
              <label>Repita a nova senha<input name="confirmacao" type="password" required minLength={8} autoComplete="new-password" /></label>
              <div className="acao-com-nota">
                <button className="botao-verde" type="submit">Trocar senha</button>
                <small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small>
              </div>
            </form>
          </details>
        </li>
      </ul>
    </div>
  );
}
