import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';
import { notFound } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { funcionalidadesDaConta, type Funcionalidade } from '@/src/identidade/funcionalidades';
import type { ChaveIcone } from '@/src/site/areas';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
import { BuscaFaq } from '@/src/site/busca-faq';
import { Icone } from '@/src/site/icones';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Início · Golden Park Ecolazer Residence' };


export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();

  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  // Food truck é terceirizado, não é morador: sem portal do morador, a página mostra só os cartões das áreas dele.
  // Cartões: só as áreas que este perfil pode usar (o servidor confere de novo em cada tela).
  const atalhos = (await funcionalidadesDaConta(pool, permissoes)).filter((i) => i.href !== '/portal');

  // Dados do portal só para quem tem acesso ao portal do morador.
  let temPortal = permissoes.has('portal.acessar');
  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  let unidade: string | null = null;
  if (temPortal) {
    try {
      unidade = (await minhasUnidades(pool, sessao.ctx).catch(() => []))[0]?.unidade.identificador ?? null;
    } catch (erro) {
      if (!(erro instanceof ErroAutorizacao)) throw erro;
      temPortal = false;
    }
  }

  const informacoes = { href: '/portal/informacoes', titulo: 'Informações', descricao: 'Índices dos serviços online', icone: 'grafico' };
  const faq = { href: '/portal/faq', titulo: 'FAQ', descricao: 'Perguntas frequentes', icone: 'livro' };

  // Gestor do sistema: mesmo padrão do Painel administrativo (menu lateral, barra superior e cartões por grupo).
  if (permissoes.has('sistema.configurar')) {
    const doGrupo = (g: Funcionalidade['grupo']) => atalhos.filter((a) => a.grupo === g);
    const grupos = [
      { id: 'grupo-admin', titulo: 'Administração', icone: 'escudo' as ChaveIcone, itens: doGrupo('Administração') },
      { id: 'grupo-portal', titulo: 'Portal', icone: 'casa' as ChaveIcone, itens: [...doGrupo('Portal'), ...(temPortal ? [informacoes, faq] : [])] },
    ].filter((g) => g.itens.length > 0);
    return (
      <LayoutAdmin ctx={sessao.ctx}>
        <div className="painel-topo">
          <div>
            <h1 className="painel-titulo">{nome ? `Olá, ${nome}!` : 'Olá!'}</h1>
            <p className="painel-data">{dataPorExtenso(hojeSaoPaulo())}{unidade ? ` · Unidade ${unidade}` : ''}</p>
          </div>
        </div>
        {grupos.map((g) => (
          <section className="painel-cartao painel-atalhos" aria-labelledby={g.id} key={g.id}>
            <header className="painel-faixa"><Icone chave={g.icone} /><h2 id={g.id}>{g.titulo}</h2></header>
            <nav className="inicio-grade" aria-labelledby={g.id}>
              {g.itens.map((a) => (
                <a className="inicio-cartao" href={a.href} key={a.href}>
                  <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
                  <span className="inicio-cartao-titulo">{a.titulo}</span>
                </a>
              ))}
            </nav>
          </section>
        ))}
      </LayoutAdmin>
    );
  }
  return (
    <div className="portal-tela inicio">
      <Saudacao nome={nome}>
        {unidade && <p className="inicio-unidade">Unidade {unidade}</p>}
      </Saudacao>
      {temPortal && <BuscaFaq />}


      {atalhos.length > 0 || temPortal ? (
        <nav aria-label="Áreas liberadas para você" className="inicio-grade">
          {/* Pedido de saída fica depois das demais áreas: é quando o morador deixa a associação. O FAQ fecha a lista. */}
          {atalhos.filter((a) => a.href !== '/portal/saida').map((a) => (
            <a className="inicio-cartao" href={a.href} key={a.href}>
              <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
              <span className="inicio-cartao-titulo">{a.titulo}</span>
              {a.descricao && <span className="inicio-cartao-descricao">{a.descricao}</span>}
            </a>
          ))}
          {temPortal && (
            <a className="inicio-cartao" href="/portal/informacoes">
              <span className="inicio-cartao-icone"><Icone chave="grafico" /></span>
              <span className="inicio-cartao-titulo">Informações</span>
              <span className="inicio-cartao-descricao">Índices dos serviços online</span>
            </a>
          )}
          {atalhos.filter((a) => a.href === '/portal/saida').map((a) => (
            <a className="inicio-cartao" href={a.href} key={a.href}>
              <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
              <span className="inicio-cartao-titulo">{a.titulo}</span>
              {a.descricao && <span className="inicio-cartao-descricao">{a.descricao}</span>}
            </a>
          ))}
          {temPortal && (
            <a className="inicio-cartao" href={faq.href}>
              <span className="inicio-cartao-icone"><Icone chave="livro" /></span>
              <span className="inicio-cartao-titulo">{faq.titulo}</span>
              <span className="inicio-cartao-descricao">{faq.descricao}</span>
            </a>
          )}
        </nav>
      ) : (
        <p role="status" className="perfis-aviso">Sua conta ainda não tem áreas liberadas. Fale com a administração.</p>
      )}

    </div>
  );
}
