import { notFound } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { salvarApelidoAcao, salvarAvisoAniversarioAcao, trocarSenhaAcao } from './acoes';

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

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { erro, ok } = await searchParams;
  const r = await obterPool().query('SELECT nome, email, apelido, avisos_aniversario FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const conta = r.rows[0] as { nome: string; email: string; apelido: string | null; avisos_aniversario: boolean } | undefined;
  const avisosAtivos = conta?.avisos_aniversario !== false;

  return (
    <div className="perfis-tela perfil-compacto">
      <div className="perfis-titulo">
        <h1>Meu perfil</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}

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

      <h2 className="gp-rotulo-secao">Preferências</h2>
      <ul className="gp-lista">
        <li className="gp-editor">
          <details>
            <summary className="gp-item">
              <span className="gp-item-texto">
                <span className="gp-item-descricao">Como deseja ser chamado</span>
                <span className="gp-item-titulo">{conta?.apelido || 'Primeiro nome'}</span>
              </span>
              <span className="gp-lapis"><IconeLapis /></span>
            </summary>
            <form action={salvarApelidoAcao} className="gp-formulario">
              <label>
                Apelido ou nome como prefere
                <input name="apelido" maxLength={40} defaultValue={conta?.apelido ?? ''} placeholder="Ex.: Zé, Dona Lu" />
              </label>
              <small>Esse nome aparece na saudação de boas-vindas. Se ficar vazio, usamos o seu primeiro nome.</small>
              <button className="botao-verde" type="submit">Salvar</button>
            </form>
          </details>
        </li>
        <li className="gp-editor">
          <details>
            <summary className="gp-item">
              <span className="gp-item-texto">
                <span className="gp-item-descricao">Avisos de aniversário</span>
                <span className="gp-item-titulo">{avisosAtivos ? 'Ativado' : 'Desativado'}</span>
              </span>
              <span className="gp-lapis"><IconeLapis /></span>
            </summary>
            <form action={salvarAvisoAniversarioAcao} className="gp-formulario">
              <label><input type="radio" name="avisos" value="sim" defaultChecked={avisosAtivos} /> Quero receber o aviso de aniversário dos moradores da minha unidade</label>
              <label><input type="radio" name="avisos" value="nao" defaultChecked={!avisosAtivos} /> Não quero receber</label>
              <button className="botao-verde" type="submit">Salvar</button>
            </form>
          </details>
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
              <small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small>
              <button className="botao-verde" type="submit">Trocar senha</button>
            </form>
          </details>
        </li>
      </ul>
    </div>
  );
}
