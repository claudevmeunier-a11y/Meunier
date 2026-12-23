import Link from 'next/link';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Controle de estoque · Administração' };

const ABAS = [
  { chave: 'almoxarifado', rotulo: 'Almoxarifado', nome: 'Almoxarifado' },
  { chave: 'dml', rotulo: 'DML', nome: 'Depósito de Material de Limpeza' },
] as const;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('estoque.ver')) return <p role="alert">Sua conta não tem permissão para o estoque.</p>;
  const { aba } = await searchParams;
  const atual = ABAS.find((a) => a.chave === aba) ?? ABAS[0];

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Controle de estoque</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>

      <nav aria-label="Áreas do estoque" className="perfis-abas">
        {ABAS.map((a) => (
          <Link key={a.chave} href={`/admin/estoque?aba=${a.chave}`} aria-current={a.chave === atual.chave ? 'page' : undefined}>
            {a.rotulo}
          </Link>
        ))}
      </nav>

      <section className="perfis-bloco" aria-labelledby="aba-estoque">
        <header className="perfis-faixa"><span id="aba-estoque">{atual.nome}</span></header>
        <p>Nenhum item cadastrado ainda.</p>
      </section>
    </div>
  );
}
