import { notFound } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { salvarApelidoAcao, salvarAvisoAniversarioAcao, trocarSenhaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Meu perfil · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { erro, ok } = await searchParams;
  const r = await obterPool().query('SELECT nome, email, apelido, avisos_aniversario FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const conta = r.rows[0] as { nome: string; email: string; apelido: string | null; avisos_aniversario: boolean } | undefined;

  return (
    <div className="perfis-tela perfil-compacto">
      <div className="perfis-titulo">
        <h1>Meu perfil</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}

      <section className="perfis-bloco" aria-labelledby="dados-conta">
        <header className="perfis-faixa">
          <span id="dados-conta">Dados da conta</span>
        </header>
        <div className="perfis-conteudo">
          <p><strong>Nome:</strong> {conta?.nome ?? '—'}</p>
          <p><strong>E-mail:</strong> {conta?.email ?? '—'}</p>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="apelido-titulo">
        <header className="perfis-faixa">
          <span id="apelido-titulo">Como deseja ser chamado</span>
        </header>
        <form action={salvarApelidoAcao} className="perfis-conteudo">
          <p><label>Apelido ou nome como prefere<br /><input name="apelido" maxLength={40} defaultValue={conta?.apelido ?? ''} placeholder="Ex.: Zé, Dona Lu" /></label></p>
          <p><small>Esse nome aparece na saudação de boas-vindas. Se ficar vazio, usamos o seu primeiro nome.</small></p>
          <button className="botao" type="submit">Salvar</button>
        </form>
      </section>

      <section className="perfis-bloco" aria-labelledby="aniversario-titulo">
        <header className="perfis-faixa">
          <span id="aniversario-titulo">Aviso de aniversário</span>
        </header>
        <form action={salvarAvisoAniversarioAcao} className="perfis-conteudo">
          <p>
            <label><input type="radio" name="avisos" value="sim" defaultChecked={conta?.avisos_aniversario !== false} /> Quero receber o aviso de aniversário dos moradores da minha unidade</label><br />
            <label><input type="radio" name="avisos" value="nao" defaultChecked={conta?.avisos_aniversario === false} /> Não quero receber</label>
          </p>
          <button className="botao" type="submit">Salvar</button>
        </form>
      </section>

      <section className="perfis-bloco" aria-labelledby="senha-titulo">
        <header className="perfis-faixa">
          <span id="senha-titulo">Trocar senha</span>
        </header>
        <form action={trocarSenhaAcao} className="perfis-conteudo">
          <p><label>Senha atual<br /><input name="senhaAtual" type="password" required autoComplete="current-password" /></label></p>
          <p><label>Nova senha (mínimo 8 caracteres)<br /><input name="novaSenha" type="password" required minLength={8} autoComplete="new-password" /></label></p>
          <p><label>Repita a nova senha<br /><input name="confirmacao" type="password" required minLength={8} autoComplete="new-password" /></label></p>
          <p><small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small></p>
          <button className="botao" type="submit">Trocar senha</button>
        </form>
      </section>
    </div>
  );
}
