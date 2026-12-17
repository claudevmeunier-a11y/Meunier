import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { ESTADOS_OS, LIMITE_FOTOS_OS, PRIORIDADES_OS, SETORES_OS, acessoOrdens, obterOrdem, type OrdemDetalhe } from '@/src/ordens_servico/servico';
import { dataCurta } from '@/src/painel/datas';
import { cancelarAcao, concluirAcao, iniciarAcao } from '../acoes';
import { FormularioOs } from '../formulario';
import { CLASSE_ESTADO } from '../rotulos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ordem de serviço · Administração' };

const ACAO = { aberta: 'Ordem aberta', em_execucao: 'Execução iniciada', concluida: 'Ordem concluída', cancelada: 'Ordem cancelada' } as const;

function Fotos({ o, momento, titulo }: { o: OrdemDetalhe; momento: 'pedido' | 'execucao'; titulo: string }) {
  const fotos = o.fotos.filter((f) => f.momento === momento);
  if (!fotos.length) return null;
  return (
    <><h3>{titulo}</h3><div className="os-fotos">{fotos.map((f, i) => (
      <a key={f.id} href={`/admin/ordens-servico/foto/${f.id}?modo=visualizar`} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto protegida por sessão, sem cache do otimizador */}
        <img src={`/admin/ordens-servico/foto/${f.id}?modo=visualizar`} alt={`${titulo}: foto ${i + 1}`} loading="lazy" />
      </a>))}</div></>
  );
}

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const [{ id }, { ok }] = await Promise.all([params, searchParams]);
  let o: OrdemDetalhe | null;
  let acesso: Awaited<ReturnType<typeof acessoOrdens>>;
  try {
    [o, acesso] = await Promise.all([obterOrdem(obterPool(), ctx, id), acessoOrdens(obterPool(), ctx)]);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return <p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não tem permissão para ver as ordens de serviço.</p>;
    throw erro;
  }
  if (!o) notFound();
  const executa = acesso.executa.includes(o.setor);
  const pendente = o.estado === 'aberta' || o.estado === 'em_execucao';
  const campos: [string, string][] = [
    ['Setor', SETORES_OS[o.setor]], ['Local', o.local], ['Prioridade', PRIORIDADES_OS[o.prioridade]], ['Responsável', o.responsavel ?? 'Não definido'],
    ['Prazo', o.prazo ? dataCurta(o.prazo) : 'Sem prazo'], ['Aberta em', dataCurta(o.criadaEm)],
    ...(o.ocorrenciaSentinel ? [['Ocorrência no Sentinel', `nº ${o.ocorrenciaSentinel}`] as [string, string]] : []),
  ];
  return (
    <div className="perfis-tela">
      <p><Link href="/admin/ordens-servico">‹ Ordens de serviço</Link></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      <section className="perfis-bloco" aria-labelledby="os-titulo">
        <header className="perfis-faixa"><h1 id="os-titulo">{o.numero}</h1></header>
        <div className="perfis-conteudo">
          <h2>{o.titulo}</h2>
          <p><span className={`status ${CLASSE_ESTADO[o.estado]}`}>{ESTADOS_OS[o.estado]}</span></p>
          <p className="perfis-texto-linhas">{o.descricao}</p>
          <dl className="os-dados">{campos.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>
          <Fotos o={o} momento="pedido" titulo="Fotos do pedido" />
          {o.estado === 'concluida' && <><h3>Serviço realizado</h3><p className="perfis-texto-linhas">{o.servicoRealizado}</p><p>Executado por {o.executadoPor}.</p></>}
          <Fotos o={o} momento="execucao" titulo="Fotos do serviço" />
          {o.estado === 'cancelada' && <><h3>Motivo do cancelamento</h3><p className="perfis-texto-linhas">{o.motivoCancelamento}</p></>}
        </div>
      </section>

      {executa && o.estado === 'aberta' && (
        <section className="perfis-bloco" aria-labelledby="os-iniciar">
          <header className="perfis-faixa"><h2 id="os-iniciar">Iniciar o serviço</h2></header>
          <FormularioOs acao={iniciarAcao} rotulo="Iniciar execução"><input type="hidden" name="id" value={o.id} /></FormularioOs>
        </section>
      )}
      {executa && o.estado === 'em_execucao' && (
        <section className="perfis-bloco" aria-labelledby="os-concluir">
          <header className="perfis-faixa"><h2 id="os-concluir">Concluir o serviço</h2></header>
          <FormularioOs acao={concluirAcao} rotulo="Concluir ordem">
            <input type="hidden" name="id" value={o.id} />
            <label>Executado por<input name="executado_por" required maxLength={200} defaultValue={o.responsavel ?? ''} /></label>
            <label>O que foi feito<textarea name="servico_realizado" required maxLength={3000} rows={4} /></label>
            <label>Fotos do serviço (opcional, até {LIMITE_FOTOS_OS}, 5 MB cada)<input type="file" name="fotos" accept="image/jpeg,image/png,image/webp" multiple /></label>
          </FormularioOs>
        </section>
      )}
      {acesso.gerencia && pendente && (
        <details className="perfis-bloco os-cancelar">
          <summary>Cancelar esta ordem</summary>
          <FormularioOs acao={cancelarAcao} rotulo="Confirmar cancelamento">
            <input type="hidden" name="id" value={o.id} />
            <label>Motivo<textarea name="motivo" required maxLength={1000} rows={3} /></label>
          </FormularioOs>
        </details>
      )}

      <section className="perfis-bloco" aria-labelledby="os-historico">
        <header className="perfis-faixa"><h2 id="os-historico">Histórico</h2></header>
        <ol className="perfis-lista">{o.movimentos.map((m, i) => (
          <li className="perfis-linha" key={i}><div className="perfis-dados"><span className="perfis-nome">{ACAO[m.acao]}</span><span className="perfis-data">{m.em} · {m.autor}</span></div></li>
        ))}</ol>
      </section>
    </div>
  );
}
