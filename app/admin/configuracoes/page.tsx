import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Configurações · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('usuarios.gerenciar') && !permissoes.has('cadastro.gerenciar')) {
    return <p role="alert">Sua conta não tem permissão para as configurações.</p>;
  }
  const podeSeguranca = permissoes.has('usuarios.gerenciar');
  const podeUnidades = permissoes.has('cadastro.gerenciar');
  return (
    <div className="tela-admin">
      <h1>Configurações</h1>
      {podeUnidades && (
        <section>
          <h2>Unidades</h2>
          <p><a href="/admin/unidades">Base de dados das unidades</a>: cadastro, vínculos e importação.</p>
        </section>
      )}
      {podeSeguranca && (
        <section>
          <h2>Segurança</h2>
          <p><a href="/admin/mfa">Autenticação em dois fatores (MFA)</a>: código do aplicativo autenticador para acessar a administração.</p>
        </section>
      )}
      <section>
        <h2>Permissões por perfil</h2>
        <p>Em breve, aqui será possível definir o que cada perfil pode fazer no sistema.</p>
      </section>
    </div>
  );
}
