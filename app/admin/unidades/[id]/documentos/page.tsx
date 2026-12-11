import { listarDocumentosUnidade, SETORES_UNIDADE } from '@/src/cadastro/documentos_unidade';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { anexarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Documentos da unidade · Administração' };

const ROTULO_SETOR: Record<string, string> = { administrativo: 'Setor administrativo', obras: 'Setor de obras', juridico: 'Setor jurídico' };
const UUID = /^[0-9a-f-]{36}$/i;

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  if (!UUID.test(id)) return <p role="alert">Unidade não encontrada.</p>;
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const setoresPermitidos = SETORES_UNIDADE.filter((s) => permissoes.has(`documentos_unidade.${s}`));
  if (setoresPermitidos.length === 0) return <p role="alert">Sua conta não tem permissão para os documentos de nenhum setor.</p>;
  const { ok, erro } = await searchParams;
  const documentos = await listarDocumentosUnidade(pool, ctx, id);

  return (
    <>
      <h1>Documentos da unidade</h1>
      <p><a href={`/admin/unidades/${id}`}>Voltar à ficha da unidade</a></p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}
      {setoresPermitidos.map((setor) => (
        <section key={setor} aria-labelledby={`setor-${setor}`}>
          <h2 id={`setor-${setor}`}>{ROTULO_SETOR[setor]}</h2>
          {documentos.filter((d) => d.setor === setor).length === 0 && <p>Nenhum documento anexado.</p>}
          <ul>
            {documentos.filter((d) => d.setor === setor).map((d) => (
              <li key={d.id}>
                <a href={`/admin/unidades/documentos/${d.id}`}>{d.nome_arquivo}</a> · {new Date(d.enviado_em).toLocaleDateString('pt-BR')}
              </li>
            ))}
          </ul>
          <form action={anexarAcao} encType="multipart/form-data" className="cartao">
            <input type="hidden" name="unidade" value={id} />
            <input type="hidden" name="setor" value={setor} />
            <label>Anexar arquivo (PDF, JPEG, PNG ou WebP, até 20 MB)
              <input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
            </label>{' '}
            <button className="botao" type="submit">Anexar</button>
          </form>
        </section>
      ))}
    </>
  );
}
