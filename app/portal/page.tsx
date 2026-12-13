import { nomeDeBoasVindas } from '@/src/identidade/nomes';
import { notFound, redirect } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { funcionalidadesDaConta } from '@/src/identidade/funcionalidades';
import type { ChaveIcone } from '@/src/site/areas';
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
  // Food truck é terceirizado, não é morador: a conta só enxerga a área dele.
  if (!permissoes.has('portal.acessar') && permissoes.has('food_truck.agendar')) redirect('/portal/food-truck');
  // Cartões: só as áreas que este perfil pode usar (o servidor confere de novo em cada tela).
  const atalhos = (await funcionalidadesDaConta(pool, permissoes)).filter((i) => i.href !== '/portal');

  // Dados do portal só para quem tem acesso ao portal do morador.
  let temPortal = permissoes.has('portal.acessar');
  let nome = '';
  let unidade: string | null = null;
  if (temPortal) {
    try {
      const pessoa = await pool.query('SELECT nome, apelido FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
      nome = nomeDeBoasVindas(pessoa.rows[0]?.nome as string | undefined, pessoa.rows[0]?.apelido as string | undefined);
      unidade = (await minhasUnidades(pool, sessao.ctx).catch(() => []))[0]?.unidade.identificador ?? null;
    } catch (erro) {
      if (!(erro instanceof ErroAutorizacao)) throw erro;
      temPortal = false;
    }
  }

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="portal-tela inicio">
      <section className="inicio-topo" aria-label="Saudação">
        <div className="inicio-saudacao-linha">
          <img className="inicio-olivia" src="/marca/olivia-arvore.png" alt="Olivia" width={64} height={64} />
          <p className="inicio-saudacao">{nome ? `Olá, ${nome}!` : 'Olá!'}</p>
        </div>
        {unidade && <p className="inicio-unidade">Unidade {unidade}</p>}
      </section>


      {atalhos.length > 0 || temPortal ? (
        <nav aria-label="Áreas liberadas para você" className="inicio-grade">
          {/* Pedido de saída fica sempre por último: é quando o morador deixa a associação. */}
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
        </nav>
      ) : (
        <p role="status" className="perfis-aviso">Sua conta ainda não tem áreas liberadas. Fale com a administração.</p>
      )}

    </div>
  );
}
