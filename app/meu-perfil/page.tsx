import { notFound } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { EditorFotoPerfil } from '@/src/site/editor-foto-perfil';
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
  // Só o fornecedor de Food Truck vai para a ficha do food truck; contas da administração ficam na própria ficha.
  const doFoodTruck = permissoes.has('food_truck.agendar') && !permissoes.has('food_truck.gerenciar') && !permissoes.has('usuarios.gerenciar');
  if (!pessoal) {
    if (doFoodTruck) {
      const aviso = erro ? `erro=${encodeURIComponent(erro)}` : ok ? `ok=${encodeURIComponent(ok)}` : '';
      redirect(`/portal/food-truck/ficha${aviso ? `?${aviso}` : ''}`);
    }
  }
  const r = await obterPool().query('SELECT nome, email, foto_perfil IS NOT NULL AS tem_foto FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const conta = r.rows[0] as { nome: string; email: string; tem_foto: boolean } | undefined;
  const papeis = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, async (c) => (await c.query(
    `SELECT p.nome FROM identidade.participacoes pa
       JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
       JOIN identidade.papeis p ON p.organizacao_id = pr.organizacao_id AND p.id = pr.papel_id
      WHERE pa.usuario_id = $1 AND pa.excluido_em IS NULL ORDER BY p.nome`, [sessao.ctx.usuarioId])).rows.map((l) => l.nome as string));

  const iniciais = (conta?.nome ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';

  return (
    <div className="perfis-tela perfil-compacto ficha-cadastro">
      <div className="perfis-titulo">
        <h1>{pessoal && doFoodTruck ? 'Dados da conta' : 'Ficha de cadastro'}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {pessoal && doFoodTruck && <p><a className="botao" href="/portal/food-truck/ficha">Voltar para Meu cadastro</a></p>}

      <EditorFotoPerfil fotoUrl={conta?.tem_foto ? `/meu-perfil/foto?v=${Date.now()}` : null} iniciais={iniciais} voltar="/meu-perfil" salvar={salvarFotoPerfilAcao} remover={removerFotoPerfilAcao} />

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
        {papeis.length > 0 && (
          <li className="gp-item">
            <span className="gp-item-texto">
              <span className="gp-item-descricao">Perfil de acesso</span>
              <span className="gp-item-titulo">{papeis.join(', ')}</span>
            </span>
          </li>
        )}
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
