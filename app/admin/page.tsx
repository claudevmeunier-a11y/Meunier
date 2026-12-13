import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administração · Golden Park Ecolazer Residence' };

const ATALHOS = [
  { href: '/admin/conteudo', titulo: 'Conteúdo do site', texto: 'Textos, fotos e contatos do site público.' },
  { href: '/admin/mfa', titulo: 'Segurança (MFA)', texto: 'Configurar a verificação em duas etapas.' },
  { href: '/admin/servicos', titulo: 'Serviços online', texto: 'Fila do Setor de Obras e comunicados de saída.' },
  { href: '/admin/posse', titulo: 'Posse e aluguel', texto: 'Verificação de posse dos pedidos de mudança.' },
  { href: '/admin/usuarios', titulo: 'Usuários e perfis', texto: 'Cadastrar pessoas e definir o perfil de cada uma.' },
];

export default async function Pagina() {
  await exigirAdministracao();
  return (
    <div className="tela-admin">
      <header className="pagina-cabecalho">
        <div className="pagina-cabecalho-texto">
          <h1>Administração</h1>
          <p>Escolha uma área. Cada tela confere, no servidor, se a sua conta tem permissão.</p>
        </div>
      </header>
      <ul className="lista-cartoes" style={{ listStyle: 'none', padding: 0 }}>
        {ATALHOS.map((a) => (
          <li key={a.href} className="cartao">
            <a href={a.href}><strong>{a.titulo}</strong></a>
            <p style={{ margin: '4px 0 0' }}>{a.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
