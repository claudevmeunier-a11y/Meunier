import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Configurações · Golden Park Ecolazer Residence' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('usuarios.gerenciar') && !permissoes.has('cadastro.gerenciar') && !permissoes.has('conteudo.ver')) {
    return <p role="alert">Sua conta não tem permissão para as configurações.</p>;
  }
  const podeSeguranca = permissoes.has('usuarios.gerenciar');
  const podeUnidades = permissoes.has('cadastro.gerenciar');
  const podeSite = permissoes.has('conteudo.ver');
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Configurações</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
      </div>

      {podeUnidades && (
        <section className="perfis-bloco" aria-labelledby="cfg-unidades">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M3 21V8l9-5 9 5v13" /><path d="M9 21v-6h6v6" /></svg>
            <span id="cfg-unidades">Unidades</span>
          </header>
          <div className="perfis-conteudo">
            <p><a href="/admin/unidades">Base de dados das unidades</a>: cadastro, vínculos e importação.</p>
          </div>
        </section>
      )}
      {podeSite && (
        <section className="perfis-bloco" aria-labelledby="cfg-site">
          <header className="perfis-faixa">
            <svg {...ICONE}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /></svg>
            <span id="cfg-site">Site</span>
          </header>
          <div className="perfis-conteudo">
            <p><a href="/admin/conteudo">Conteúdo do site</a>: textos, fotos e contatos do site público.</p>
          </div>
        </section>
      )}
      {podeSeguranca && (
        <section className="perfis-bloco" aria-labelledby="cfg-seguranca">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            <span id="cfg-seguranca">Segurança</span>
          </header>
          <div className="perfis-conteudo">
            <p><a href="/admin/mfa">Autenticação em dois fatores (MFA)</a>: código do aplicativo autenticador para acessar a administração.</p>
          </div>
        </section>
      )}
      <section className="perfis-bloco" aria-labelledby="cfg-perfis">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.1-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /></svg>
          <span id="cfg-perfis">Permissões por perfil</span>
        </header>
        <div className="perfis-conteudo">
          <p>Em breve, aqui será possível definir o que cada perfil pode fazer no sistema.</p>
        </div>
      </section>
    </div>
  );
}
