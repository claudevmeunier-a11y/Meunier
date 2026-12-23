import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administração · Golden Park Ecolazer Residence' };

/** Cada área aparece só para quem tem a permissão correspondente. A tela também confere no servidor. */
const ATALHOS = [
  { href: '/admin/painel', titulo: 'Painel administrativo', texto: 'Indicadores, fila de atendimento e agenda do dia.', permissao: ['servicos.decidir', 'agenda.ver'] },
  { href: '/admin/usuarios', titulo: 'Perfis e acessos', texto: 'Cadastrar pessoas, definir perfis e excluir acessos.', permissao: 'usuarios.ver' },
  { href: '/admin/servicos', titulo: 'Serviços online', texto: 'Autorização de mudança e comunicado de saída.', permissao: 'servicos.decidir' },
  { href: '/admin/posse', titulo: 'Verificação de posse', texto: 'Fila de pedidos de proprietário e inquilino aguardando verificação da administradora. Os documentos de cada unidade ficam na ficha da unidade.', permissao: 'posse.verificar' },
  { href: '/admin/configuracoes', titulo: 'Configurações', texto: 'Unidades, conteúdo do site e segurança.', permissao: ['usuarios.gerenciar', 'cadastro.gerenciar', 'conteudo.ver'] },
];

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const nome = await nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId);
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const visiveis = ATALHOS.filter((a) => (Array.isArray(a.permissao) ? a.permissao.some((p) => permissoes.has(p)) : permissoes.has(a.permissao)));
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Administração</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
      </div>

      <Saudacao nome={nome} />

      <section className="perfis-bloco" aria-label="Áreas da administração">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          <span>Escolha uma área. Cada tela confere, no servidor, se a sua conta tem permissão.</span>
        </header>
        {visiveis.length === 0 && <p className="perfis-vazio">Sua conta não tem áreas disponíveis.</p>}
        <ul className="perfis-lista">
          {visiveis.map((a) => (
            <li key={a.href} className="perfis-linha">
              <div className="perfis-dados">
                <a href={a.href} className="perfis-nome">{a.titulo}</a>
                <span className="perfis-papel">{a.texto}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
