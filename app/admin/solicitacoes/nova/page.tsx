import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { novaSolicitacaoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nova solicitação · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { erro } = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) return <p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para registrar solicitações.</p>;
  return (
    <>
      <p className="processo-voltar"><Link href="/admin/solicitacoes">‹ Voltar às solicitações</Link></p>
      <h1 className="painel-titulo">Nova solicitação</h1>
      <p className="painel-data">Registre um pedido em nome do solicitante. Ele fica identificado como aberto pela administração, com o seu nome.</p>
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}
      <section className="painel-cartao nova-solicitacao" aria-labelledby="ns-titulo">
        <header className="painel-faixa"><h2 id="ns-titulo">Autorização de mudança</h2></header>
        <form action={novaSolicitacaoAcao} className="perfis-conteudo processo-form">
          <label htmlFor="ns-nome">Nome completo do solicitante *</label>
          <input id="ns-nome" name="nome" required minLength={2} maxLength={120} autoComplete="off" />
          <label htmlFor="ns-email">E-mail do solicitante *</label>
          <input id="ns-email" name="email" type="email" required maxLength={254} autoComplete="off" />
          <small>O solicitante recebe um código neste e-mail para confirmar o pedido e enviar os documentos (PDF digitalizado, até 10 MB).</small>
          <label htmlFor="ns-tel">Telefone</label>
          <input id="ns-tel" name="telefone" type="tel" maxLength={30} autoComplete="off" />
          <label htmlFor="ns-cpf">CPF do solicitante *</label>
          <input id="ns-cpf" name="cpf" required inputMode="numeric" maxLength={14} autoComplete="off" />
          <label htmlFor="ns-unidade">Unidade *</label>
          <input id="ns-unidade" name="unidade" required maxLength={40} placeholder="Ex.: Q12-L08" />
          <label htmlFor="ns-data">Data prevista da mudança *</label>
          <input id="ns-data" name="dataPrevista" type="date" required />
          <label htmlFor="ns-cond">Condição *</label>
          <select id="ns-cond" name="condicao" required defaultValue="">
            <option value="" disabled>Escolha</option>
            <option value="proprietario">Proprietário (apresentará contrato de compra e venda)</option>
            <option value="inquilino">Inquilino (apresentará contrato de aluguel)</option>
            <option value="morador">Morador (apresentará documento de identificação e comprovante de endereço)</option>
          </select>
          <button type="submit" className="botao">Registrar solicitação</button>
          <small>O pedido segue o fluxo normal e nunca é aprovado automaticamente.</small>
        </form>
      </section>
    </>
  );
}
