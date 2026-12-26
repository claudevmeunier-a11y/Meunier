import { notFound } from 'next/navigation';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { comOrganizacao } from '@/src/nucleo/db';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { ACOES_OBRA, detalheProcessoObra, type AcaoObra } from '@/src/obras/processos';
import { ProcessoObraDetalhe } from '@/src/site/processo-obra';
import { exigirAdministracao } from '@/src/site/sessao';
import { agirAcao } from '../acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Processos de obra · Administração' };

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  let processo;
  try {
    processo = await detalheProcessoObra(pool, ctx, id, 'setores');
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para os processos de obra.</p>;
    throw e;
  }
  if (!processo) notFound();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const acoes = (Object.keys(ACOES_OBRA) as AcaoObra[]).filter((a) => {
    const r = ACOES_OBRA[a];
    return r.de === processo.etapa && r.papel !== 'obras.solicitar' && permissoes.has(r.papel);
  });
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Processos de obra</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><a href="/admin/projetos/processos">‹ Voltar</a></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <ProcessoObraDetalhe processo={processo} baseDocumento="/admin/projetos/processos/documento" acoes={acoes} agir={agirAcao} />
    </div>
  );
}
