import { notFound } from 'next/navigation';
import { listarPublicados } from '@/src/comunicacao/servico';
import { minhasUnidades } from '@/src/cadastro/servico';
import { ROTULOS_CATEGORIA, ROTULOS_TIPO, contagemDetalhadaOcorrencias, contagemOcorrencias, contagemMensalOcorrencias, type TipoOcorrencia } from '@/src/ocorrencias/servico';
import { PainelOcorrencias } from './painel-ocorrencias';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { itensDoMenu } from '@/src/site/areas';
import { Icone } from '@/src/site/icones';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Início · Golden Park Ecolazer Residence' };

const DESCRICAO: Record<string, string> = {
  '/portal/agenda': 'Calendário da associação',
  '/portal/unidade': 'Financeiro, dados e documentos',
  '/portal/encomendas': 'Acompanhe suas encomendas',
  '/portal/reservas': 'Reservas e aulas',
  '/portal/food-truck': 'Agende a visita do food truck',
  '/portal/saida': 'Pedido de saída e mudança',
  '/admin/contratos': 'Contratos vigentes e vencimentos',
  '/admin/projetos': 'Projetos do Setor de Obras',
  '/admin/usuarios': 'Pessoas, perfis e acessos',
  '/admin/configuracoes': 'Unidades, segurança e configurações',
};

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();

  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  // Cartões: só as áreas que este perfil pode usar (o servidor confere de novo em cada tela).
  const atalhos = itensDoMenu(permissoes).filter((i) => i.href !== '/portal');

  // Dados do portal só para quem tem acesso ao portal do morador.
  let temPortal = permissoes.has('portal.acessar');
  let nome = '';
  let unidade: string | null = null;
  let comunicados: Awaited<ReturnType<typeof listarPublicados>> = [];
  let contagem: Record<TipoOcorrencia, number> | null = null;
  let mensal: Awaited<ReturnType<typeof contagemMensalOcorrencias>> = [];
  let detalhada: Awaited<ReturnType<typeof contagemDetalhadaOcorrencias>> = [];
  if (temPortal) {
    try {
      const pessoa = await pool.query('SELECT nome FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
      nome = ((pessoa.rows[0]?.nome as string | undefined) ?? '').split(' ')[0];
      unidade = (await minhasUnidades(pool, sessao.ctx).catch(() => []))[0]?.unidade.identificador ?? null;
      comunicados = await listarPublicados(pool, sessao.ctx);
      contagem = await contagemOcorrencias(pool, sessao.ctx);
      mensal = await contagemMensalOcorrencias(pool, sessao.ctx);
      detalhada = await contagemDetalhadaOcorrencias(pool, sessao.ctx);
    } catch (erro) {
      if (!(erro instanceof ErroAutorizacao)) throw erro;
      temPortal = false;
    }
  }

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="portal-tela inicio">
      <section className="inicio-topo" aria-label="Saudação">
        <p className="inicio-saudacao">{nome ? `Olá, ${nome}!` : 'Olá!'}</p>
        {unidade && <p className="inicio-unidade">Unidade {unidade}</p>}
      </section>

      {temPortal && (
        <a className="inicio-banner" href="#comunicados">
          <span className="inicio-banner-icone"><Icone chave="megafone" /></span>
          <span className="inicio-banner-texto"><strong>Comunicados</strong><small>Avisos e novidades da Associação</small></span>
        </a>
      )}

      {atalhos.length > 0 ? (
        <nav aria-label="Áreas liberadas para você" className="inicio-grade">
          {atalhos.map((a) => (
            <a className="inicio-cartao" href={a.href} key={a.href}>
              <span className="inicio-cartao-icone"><Icone chave={a.icone} /></span>
              <span className="inicio-cartao-titulo">{a.titulo}</span>
              {DESCRICAO[a.href] && <span className="inicio-cartao-descricao">{DESCRICAO[a.href]}</span>}
            </a>
          ))}
        </nav>
      ) : (
        <p role="status" className="perfis-aviso">Sua conta ainda não tem áreas liberadas. Fale com a administração.</p>
      )}

      {temPortal && contagem && (
        <section className="perfis-bloco portal-bloco" aria-labelledby="indices">
          <header className="perfis-faixa">
            <h2 id="indices">Serviços online · índices</h2>
          </header>
          <ul className="perfis-lista">
            {(Object.keys(ROTULOS_TIPO) as TipoOcorrencia[]).map((t) => (
              <li className="perfis-linha" key={t}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{ROTULOS_TIPO[t]}</span>
                  <span className="perfis-data">{contagem![t]} registro(s)</span>
                </div>
              </li>
            ))}
          </ul>
          {(() => {
            const max = Math.max(...Object.values(contagem!));
            const lider = (Object.keys(contagem!) as TipoOcorrencia[]).find((t) => contagem![t] === max && max > 0);
            return <p className="perfis-corpo">{lider ? `Mais registrado: ${ROTULOS_TIPO[lider]} (${max}).` : 'Ainda não há registros.'}</p>;
          })()}
          <div className="perfis-corpo">
            <PainelOcorrencias
              linhas={detalhada}
              meses={mensal.map((m) => m.mes)}
              rotulosTipo={ROTULOS_TIPO}
              rotulosCategoria={ROTULOS_CATEGORIA}
            />
          </div>
        </section>
      )}

      {temPortal && (
        <section className="perfis-bloco portal-bloco" id="comunicados" aria-labelledby="comunicados">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M4 4h16v12H5.2L4 17.2Z" /><path d="M8 9h8M8 12h5" /></svg>
            <h2 id="comunicados">Comunicados</h2>
          </header>
          {comunicados.length === 0 && <p className="perfis-corpo">Nenhum comunicado publicado no momento.</p>}
          <ul className="perfis-lista">
            {comunicados.map((c) => (
              <li className="perfis-linha" key={c.id}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{c.titulo}</span>
                  <span className="perfis-papel" style={{ whiteSpace: 'pre-line' }}>{c.corpo}</span>
                  {c.publicadoEm && <span className="perfis-data">Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <a className="inicio-banner inicio-banner-servicos" href="/servicos-online">
        <span className="inicio-banner-icone"><Icone chave="site" /></span>
        <span className="inicio-banner-texto"><strong>Serviços da Associação</strong><small>Telefones úteis, documentos e outras informações</small></span>
      </a>
    </div>
  );
}
