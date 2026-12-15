import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { LinhaDoTempo } from '@/src/site/linha_do_tempo';
import { MensagensAdministracao } from '@/src/site/mensagens_administracao';
import { montarAcompanhamento } from '@/src/servicos/acompanhamento';
import { meuPedidoMudanca } from '@/src/servicos/acompanhamento_pedido';
import { emailDoUsuario } from '@/src/identidade/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { FormularioCandidato } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Acompanhamento do pedido · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) {
    return (
      <main>
        <CabecalhoPagina titulo="Acompanhamento do pedido" subtitulo="Entre com o e-mail e a senha cadastrados." />
        <section className="secao">
          <FormularioCandidato />
        </section>
        <p><a href="/acompanhamento/cadastro">Ainda não tenho conta: criar conta</a></p>
      </main>
    );
  }

  let conteudo;
  try {
    const email = await emailDoUsuario(obterPool(), sessao.ctx.usuarioId);
    const pedido = email ? await meuPedidoMudanca(obterPool(), sessao.ctx, email) : null;
    conteudo = pedido ? (
      <>
        <section className="secao cartao" aria-label="Seu pedido">
          <p>Protocolo: <strong>{pedido.protocolo}</strong></p>
        </section>
        <LinhaDoTempo acompanhamento={montarAcompanhamento(pedido)} />
        <MensagensAdministracao mensagens={pedido.mensagens} />
      </>
    ) : (
      <p>Você ainda não tem um pedido de mudança.</p>
    );
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao)) throw erro;
    conteudo = <p className="mensagem mensagem-erro" role="alert">Sua conta não tem acesso a este acompanhamento.</p>;
  }

  return (
    <main>
      <CabecalhoPagina titulo="Acompanhamento do pedido" subtitulo="Situação das etapas do seu processo." />
      {conteudo}
    </main>
  );
}
