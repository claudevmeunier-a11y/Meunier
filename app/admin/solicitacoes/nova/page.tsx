import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { novaSaidaAcao, novaSolicitacaoAcao } from './acoes';
import { vinculosAtivosDaUnidade } from '@/src/painel/saida';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Registrar pedido · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string; tipo?: string; unidade?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { erro, tipo: tipoBusca, unidade } = await searchParams;
  const tipo = tipoBusca === 'saida' ? 'saida' : 'mudanca';
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) return <p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para registrar solicitações.</p>;
  const vinculos = tipo === 'saida' && unidade ? await vinculosAtivosDaUnidade(obterPool(), ctx, unidade) : [];
  return (
    <>
      <p className="processo-voltar"><Link href="/admin/painel#ocorrencias">‹ Voltar às ocorrências</Link></p>
      <h1 className="painel-titulo">Registrar pedido</h1>
      <p className="painel-data">Registre um pedido em nome do solicitante. Ele fica identificado como aberto pela administração, com o seu nome.</p>
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}
      <nav className="lista-filtros" aria-label="Tipo de solicitação">
        <Link href="/admin/solicitacoes/nova" aria-current={tipo === 'mudanca' ? 'page' : undefined}>Autorização de mudança</Link>
        <Link href="/admin/solicitacoes/nova?tipo=saida" aria-current={tipo === 'saida' ? 'page' : undefined}>Comunicado de saída</Link>
      </nav>
      {tipo === 'saida' && (
        <section className="painel-cartao nova-solicitacao" aria-labelledby="nsa-titulo">
          <header className="painel-faixa"><h2 id="nsa-titulo">Comunicado de saída</h2></header>
          <form action="/admin/solicitacoes/nova" className="perfis-conteudo processo-form">
            <input type="hidden" name="tipo" value="saida" />
            <label htmlFor="nsa-unidade">Unidade *</label>
            <input id="nsa-unidade" name="unidade" required maxLength={40} defaultValue={unidade ?? ''} placeholder="Ex.: Q12-L08" />
            <button type="submit" className="botao botao-secundario-contorno">Buscar pessoas da unidade</button>
          </form>
          {unidade && vinculos.length === 0 && <p className="perfis-vazio">Nenhuma pessoa com vínculo ativo na unidade “{unidade}”.</p>}
          {vinculos.length > 0 && (
            <form action={novaSaidaAcao} className="perfis-conteudo processo-form">
              <input type="hidden" name="unidade" value={unidade} />
              <fieldset className="nsa-pessoas">
                <legend>Quem está saindo? *</legend>
                {vinculos.map((v) => (
                  <label key={v.id}><input type="radio" name="vinculoId" value={v.id} required /> {v.nome} · {v.tipo}</label>
                ))}
              </fieldset>
              <label htmlFor="nsa-data">Data de saída *</label>
              <input id="nsa-data" name="dataSaida" type="date" required />
              <button type="submit" className="botao">Registrar comunicado</button>
              <small>O comunicado fica aguardando validação. Ao validar, o vínculo de morador ou inquilino é encerrado na data de saída.</small>
            </form>
          )}
        </section>
      )}
      {tipo === 'mudanca' && (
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
      )}
    </>
  );
}
