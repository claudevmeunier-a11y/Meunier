import { listarUnidadesAdmin } from '@/src/cadastro/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import FichaDaUnidade from '../unidades/[id]/page';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cadastros · Administração' };

/** Cadastros: escolhe uma unidade no dropdown e mostra a ficha dela. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ unidade?: string; ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para a ficha das unidades.</p>;
  const busca = await searchParams;
  const unidades = await listarUnidadesAdmin(pool, ctx);
  const escolhida = unidades.find((u) => u.unidade.id === busca.unidade)?.unidade.id;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Cadastros</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {permissoes.has('veiculos.ver') && <p><a className="botao-discreto" href="/admin/veiculos">Veículos dos moradores</a></p>}
      <form method="get" action="/admin/cadastros" className="perfis-bloco">
        <div className="perfis-conteudo">
          <label htmlFor="cad-unidade">Unidade</label>{' '}
          <select id="cad-unidade" name="unidade" required defaultValue={escolhida ?? ''}>
            <option value="" disabled>Selecione a unidade…</option>
            {unidades.map((u) => <option key={u.unidade.id} value={u.unidade.id}>{u.unidade.identificador}</option>)}
          </select>{' '}
          <button type="submit" className="botao">Ver ficha</button>
        </div>
      </form>
      {escolhida
        ? <FichaDaUnidade params={Promise.resolve({ id: escolhida })} searchParams={Promise.resolve({ ok: busca.ok, erro: busca.erro })} />
        : <p className="perfis-aviso" role="status">Selecione uma unidade para ver a ficha de cadastro.</p>}
    </div>
  );
}
