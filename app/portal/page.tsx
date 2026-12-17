import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';
import { notFound } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import type { ChaveIcone } from '@/src/site/areas';
import { atalhosDaConta } from '@/src/site/atalhos_portal';
import { LayoutPortal } from '@/src/site/layout-portal';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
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
  const atalhos = await atalhosDaConta(pool, permissoes);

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

  // Morador e Gestor do sistema: mesmo padrão do Painel administrativo (menu lateral, barra superior e cartões por grupo).
  if (temPortal || permissoes.has('sistema.configurar')) {
    const grupos = [
      { id: 'grupo-admin', titulo: 'Administração', icone: 'escudo' as ChaveIcone, itens: atalhos.filter((a) => a.grupo === 'Administração') },
      { id: 'grupo-portal', titulo: 'Portal', icone: 'casa' as ChaveIcone, itens: atalhos.filter((a) => a.grupo === 'Portal') },
    ].filter((g) => g.itens.length > 0);
    return (
      <LayoutPortal ctx={sessao.ctx} permissoes={permissoes}>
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
      </LayoutPortal>
    );
  }
  return (
    <div className="portal-tela inicio">
      <Saudacao nome={nome} />
      {atalhos.length > 0 ? (
        <nav aria-label="Áreas liberadas para você" className="inicio-grade">
          {atalhos.map((a) => (
            <a className="inicio-cartao" href={a.href} key={a.href}>
              <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
              <span className="inicio-cartao-titulo">{a.titulo}</span>
            </a>
          ))}
        </nav>
      ) : (
        <p role="status" className="perfis-aviso">Sua conta ainda não tem áreas liberadas. Fale com a administração.</p>
      )}
    </div>
  );
}
