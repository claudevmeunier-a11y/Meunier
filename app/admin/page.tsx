import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administração · Golden Park Ecolazer Residence' };

const ATALHOS = [
  { href: '/admin/conteudo', titulo: 'Conteúdo do site', texto: 'Textos, fotos e contatos do site público.' },
  { href: '/admin/usuarios', titulo: 'Pessoas e permissões', texto: 'Adicionar pessoas e definir os papéis de cada uma.' },
  { href: '/admin/comunicados', titulo: 'Comunicados', texto: 'Avisos para os moradores.' },
  { href: '/admin/unidades', titulo: 'Unidades', texto: 'Cadastro de quadras e unidades.' },
  { href: '/admin/servicos', titulo: 'Serviços online', texto: 'Comunicados de saída e autorizações de mudança.' },
  { href: '/admin/posse', titulo: 'Posse e aluguel', texto: 'Verificação do documento de posse ou de aluguel (administradora).' },
  { href: '/admin/biblioteca', titulo: 'Biblioteca de documentos', texto: 'Envio, aprovação e download de documentos.' },
  { href: '/admin/mfa', titulo: 'Segurança (MFA)', texto: 'Configurar a verificação em duas etapas.' },
];

export default async function Pagina() {
  await exigirAdministracao();
  return (
    <>
      <h1>Administração</h1>
      <p>Escolha uma área. Cada tela confere, no servidor, se a sua conta tem permissão.</p>
      <ul>
        {ATALHOS.map((a) => (
          <li key={a.href}><a href={a.href}><strong>{a.titulo}</strong></a> — {a.texto}</li>
        ))}
      </ul>
    </>
  );
}
