import Link from 'next/link';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFornecedores, type FiltrosFornecedores } from '@/src/servicos/food_truck_fornecedores';
import { TIPOS_ALIMENTO, rotulosTiposAlimento, type TipoAlimento } from '@/src/servicos/food_truck_ficha';
import { ROTULO_SITUACAO_CADASTRO } from '@/src/servicos/food_truck_aprovacao';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { FotoFornecedor } from '@/src/site/admin/foto_fornecedor';
import { fornecedoresComFoto } from '@/src/servicos/food_truck_central';
import { pedidosAguardandoVinculo } from '@/src/servicos/food_truck_vinculo_cadastro';
import { CATEGORIA_FT, OPERACIONAL_FT, dataBrFt, telefoneFt } from '@/src/site/admin/rotulos_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fornecedores · Food Truck · Administração' };

type Busca = { ok?: string; q?: string; categoria?: string; tipoAlimento?: string; cadastro?: string; documento?: string; operacional?: string; analise?: string; atividade?: string; email?: string };

function filtrosDe(b: Busca): FiltrosFornecedores {
  return {
    busca: b.q?.slice(0, 100) || undefined,
    categoria: ['salgado', 'doce', 'livre'].includes(b.categoria ?? '') ? (b.categoria as FiltrosFornecedores['categoria']) : undefined,
    tipoAlimento: b.tipoAlimento === 'nao_classificado' ? 'nao_classificado' : Object.hasOwn(TIPOS_ALIMENTO, b.tipoAlimento ?? '') ? (b.tipoAlimento as TipoAlimento) : undefined,
    cadastro: b.cadastro === 'completo' || b.cadastro === 'incompleto' ? b.cadastro : undefined,
    documento: b.documento === 'pendente' || b.documento === 'enviado' ? b.documento : undefined,
    operacional: ['liberado', 'bloqueado'].includes(b.operacional ?? '') ? (b.operacional as FiltrosFornecedores['operacional']) : undefined,
    analise: ['em_analise', 'aprovado', 'correcao'].includes(b.analise ?? '') ? (b.analise as FiltrosFornecedores['analise']) : undefined,
    atividade: b.atividade === 'ativo' || b.atividade === 'inativo' ? b.atividade : undefined,
    semEmail: b.email === 'sem' || undefined,
  };
}

export default async function Pagina({ searchParams }: { searchParams: Promise<Busca> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const busca = await searchParams;
  const filtros = filtrosDe(busca);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const lista = await listarFornecedores(pool, ctx, hoje, filtros);
  const filtrado = Object.values(filtros).some(Boolean);
  const comFoto = await fornecedoresComFoto(pool, ctx, lista.map((f) => f.usuarioId));
  const emAnalise = filtros.analise ? 0 : (await listarFornecedores(pool, ctx, hoje, { analise: 'em_analise' })).length;
  const semEmail = filtros.semEmail ? 0 : (await listarFornecedores(pool, ctx, hoje, { semEmail: true })).length;
  // Pedidos por e-mail que podem ser de fornecedores já cadastrados, com e-mail provisório.
  const aguardandoVinculo = (await pedidosAguardandoVinculo(pool, ctx)).length;

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Fornecedores</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fornecedores" />

      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok.slice(0, 200)}</p>}
      {emAnalise > 0 && <p className="perfis-aviso" role="status"><Link href="/admin/food-truck/fornecedores?analise=em_analise">{emAnalise} {emAnalise === 1 ? 'cadastro aguardando' : 'cadastros aguardando'} análise</Link></p>}
      {semEmail > 0 && <p className="perfis-aviso" role="status"><Link href="/admin/food-truck/fornecedores?email=sem">{semEmail} {semEmail === 1 ? 'fornecedor sem e-mail real' : 'fornecedores sem e-mail real'}</Link>: não conseguem entrar. Abra a ficha para informar o endereço.</p>}
      {aguardandoVinculo > 0 && <p className="perfis-aviso" role="status"><Link href="/admin/food-truck/vinculos">{aguardandoVinculo} {aguardandoVinculo === 1 ? 'pedido por e-mail pode ser de fornecedor' : 'pedidos por e-mail podem ser de fornecedores'} já cadastrado{aguardandoVinculo === 1 ? '' : 's'}</Link></p>}

      <form className="lista-busca ft-filtros" action="/admin/food-truck/fornecedores" role="search">
        <label>Nome fantasia ou responsável<input name="q" type="search" maxLength={100} defaultValue={filtros.busca ?? ''} /></label>
        <label>Categoria
          <select name="categoria" defaultValue={filtros.categoria ?? ''}>
            <option value="">Todas</option><option value="salgado">Salgado</option><option value="doce">Doce</option><option value="livre">Diversos</option>
          </select>
        </label>
        <label>Tipo de comida
          <select name="tipoAlimento" defaultValue={filtros.tipoAlimento ?? ''}>
            <option value="">Todos</option><option value="nao_classificado">Não classificado</option>
            {Object.entries(TIPOS_ALIMENTO).map(([k, rotulo]) => <option key={k} value={k}>{rotulo}</option>)}
          </select>
        </label>
        <label>Análise
          <select name="analise" defaultValue={filtros.analise ?? ''}>
            <option value="">Todas</option><option value="em_analise">Em análise</option><option value="correcao">Correção solicitada</option><option value="aprovado">Aprovado</option>
          </select>
        </label>
        <label>Situação cadastral
          <select name="cadastro" defaultValue={filtros.cadastro ?? ''}>
            <option value="">Todas</option><option value="completo">Cadastro completo</option><option value="incompleto">Cadastro incompleto</option>
          </select>
        </label>
        <label>Documentação
          <select name="documento" defaultValue={filtros.documento ?? ''}>
            <option value="">Todas</option><option value="pendente">Documento pendente</option><option value="enviado">Documento enviado</option>
          </select>
        </label>
        <label>Situação operacional
          <select name="operacional" defaultValue={filtros.operacional ?? ''}>
            <option value="">Todas</option><option value="liberado">Liberado</option><option value="bloqueado">Bloqueado</option>
          </select>
        </label>
        <label>Frequência
          <select name="atividade" defaultValue={filtros.atividade ?? ''}>
            <option value="">Todos</option><option value="ativo">Ativo</option><option value="inativo">Inativo (90 dias sem agendar)</option>
          </select>
        </label>
        <label>E-mail
          <select name="email" defaultValue={filtros.semEmail ? 'sem' : ''}>
            <option value="">Todos</option><option value="sem">Sem e-mail real</option>
          </select>
        </label>
        <div className="ft-filtros-acoes">
          <button type="submit" className="botao">Filtrar</button>
          {filtrado && <Link className="botao botao-secundario" href="/admin/food-truck/fornecedores">Limpar</Link>}
          <Link className="botao" href="/admin/food-truck/fornecedores/novo">Novo fornecedor</Link>
        </div>
      </form>

      <section className="painel-cartao" aria-labelledby="lista-forn">
        <header className="painel-faixa">
          <h2 id="lista-forn">Fornecedores cadastrados</h2>
          <span className="painel-faixa-acao">{lista.length} {lista.length === 1 ? 'fornecedor' : 'fornecedores'}</span>
        </header>
        {lista.length === 0 ? <p className="perfis-vazio">{filtrado ? 'Nenhum fornecedor com esses filtros.' : 'Nenhum Food Truck cadastrado.'}</p> : (
          <table className="painel-tabela ft-tabela-forn">
            <thead><tr><th scope="col">Fornecedor</th><th scope="col">Responsável</th><th scope="col">Cadastro</th><th scope="col">Situação</th><th scope="col">Próxima visita</th><th scope="col"><span className="sr-only">Ação</span></th></tr></thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.usuarioId}>
                  <td data-rotulo="Fornecedor">
                    <span className="ft-forn-identidade">
                      <FotoFornecedor src={comFoto.has(f.usuarioId) ? `/admin/food-truck/foto/${f.usuarioId}` : null} nome={f.nome} tamanho="pequena" />
                      <span className="ft-forn-identidade-texto"><strong>{f.nome}</strong><small>{CATEGORIA_FT[f.categoria]}{f.placa ? ` · placa ${f.placa}` : ''}</small><small>{rotulosTiposAlimento(f.tiposAlimento)}</small></span>
                    </span>
                  </td>
                  <td data-rotulo="Responsável">{f.responsavel ?? 'Não informado'}<small>{telefoneFt(f.whatsapp)}</small></td>
                  <td data-rotulo="Cadastro" className="ft-celula-etiqueta">
                    <span className={`status ft-situacao ${f.situacaoCadastro === 'aprovado' ? 'status-ok' : f.situacaoCadastro === 'correcao' ? 'status-pendencia' : 'status-andamento'}`}>{ROTULO_SITUACAO_CADASTRO[f.situacaoCadastro]}</span>
                    {!f.cadastroCompleto && <small>Dados incompletos</small>}
                    {!f.temDocumento && <small>Documento pendente</small>}
                  </td>
                  <td data-rotulo="Situação">
                    {f.ativo ? <span className={`status ${OPERACIONAL_FT[f.operacional].classe}`}>{OPERACIONAL_FT[f.operacional].rotulo}</span> : <span className="status status-pendencia">Inativo</span>}
                    {!f.ativo && f.operacional === 'bloqueado' && <small>Bloqueado</small>}
                    {f.operacional === 'bloqueado' && f.bloqueadoAte && <small>até {dataBrFt(f.bloqueadoAte)}</small>}
                  </td>
                  <td data-rotulo="Próxima visita">{f.proximaVisita ? dataBrFt(f.proximaVisita) : '—'}</td>
                  <td><Link className="painel-analisar" href={`/admin/food-truck/fornecedores/${f.usuarioId}`}>Ver ficha ›</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
