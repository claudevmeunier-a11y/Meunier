import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administração · Golden Park Ecolazer Residence' };

/** Cada área aparece só para quem tem a permissão correspondente. A tela também confere no servidor. */
const ATALHOS = [
  { href: '/admin/usuarios', titulo: 'Perfis e acessos', texto: 'Cadastrar pessoas, definir perfis e excluir acessos.', permissao: 'usuarios.ver' },
  { href: '/admin/conteudo', titulo: 'Conteúdo do site', texto: 'Textos, fotos e contatos do site público.', permissao: 'conteudo.ver' },
  { href: '/admin/mfa', titulo: 'Segurança (MFA)', texto: 'Configurar a verificação em duas etapas.', permissao: 'usuarios.gerenciar' },
  { href: '/admin/servicos', titulo: 'Serviços online', texto: 'Autorização de mudança e comunicado de saída.', permissao: 'servicos.decidir' },
  { href: '/admin/posse', titulo: 'Documentação de posse', texto: 'Documentos de posse dos moradores, junto à administradora.', permissao: 'posse.verificar' },
];

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const visiveis = ATALHOS.filter((a) => permissoes.has(a.permissao));
  return (
    <div className="tela-admin">
      <header className="pagina-cabecalho">
        <div className="pagina-cabecalho-texto">
          <h1>Administração</h1>
          <p>Escolha uma área. Cada tela confere, no servidor, se a sua conta tem permissão.</p>
        </div>
      </header>
      <ul className="lista-cartoes" style={{ listStyle: 'none', padding: 0 }}>
        {visiveis.map((a) => (
          <li key={a.href} className="cartao">
            <a href={a.href}><strong>{a.titulo}</strong></a>
            <p style={{ margin: '4px 0 0' }}>{a.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
