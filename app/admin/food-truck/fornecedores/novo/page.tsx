import Link from 'next/link';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { cadastrarFornecedorAcao } from '../acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Novo fornecedor · Food Truck · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para cadastrar fornecedores.</p>;
  const { erro } = await searchParams;

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Novo fornecedor</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fornecedores" />
      <p><Link href="/admin/food-truck/fornecedores">‹ Todos os fornecedores</Link></p>
      {erro && <p className="perfis-aviso" role="alert">{erro.slice(0, 200)}</p>}

      <section className="painel-cartao" aria-labelledby="novo-forn">
        <header className="painel-faixa"><h2 id="novo-forn">Dados do fornecedor</h2></header>
        <div className="perfis-corpo">
          <form action={cadastrarFornecedorAcao} className="perfis-form">
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Nome fantasia</span>
              <input name="nome" required minLength={2} maxLength={200} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Categoria</span>
              <select name="categoria" required defaultValue="">
                <option value="" disabled>Escolha</option><option value="salgado">Salgado</option><option value="doce">Doce</option><option value="livre">Diversos</option>
              </select></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">E-mail (login)</span>
              <input name="email" type="email" required maxLength={200} autoComplete="off" /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">WhatsApp (com DDD)</span>
              <input name="whatsapp" type="tel" required inputMode="numeric" maxLength={20} placeholder="(17) 99999-9999" /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Responsável (opcional)</span>
              <input name="responsavel" maxLength={200} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Descrição (opcional)</span>
              <input name="descricao" maxLength={500} /></label>
            <p><small>O cadastro entra em análise. O fornecedor completa CPF, endereço, veículo e documento pelo portal.</small></p>
            <button className="perfis-cadastrar" type="submit">Cadastrar fornecedor</button>
          </form>
        </div>
      </section>
    </div>
  );
}
