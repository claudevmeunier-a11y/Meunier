import { notFound, redirect } from 'next/navigation';
import { listarBiblioteca, pastasLegiveis } from '@/src/biblioteca/servico';
import { APRESENTACAO_CATEGORIA } from '@/src/biblioteca/apresentacao';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { Icone } from '@/src/site/icones';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Biblioteca · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/documentos');
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('portal.acessar') || !permissoes.has('biblioteca.ver')) notFound();

  let documentos: Awaited<ReturnType<typeof listarBiblioteca>> = [];
  try {
    documentos = await listarBiblioteca(pool, sessao.ctx);
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao)) throw erro;
  }
  const areas = await infoRegulamento(pool, sessao.ctx.organizacaoId, 'areas_comuns');
  // As pastas aprovadas aparecem sempre (mesmo vazias), conforme a leitura liberada para o perfil.
  const tipos = await pastasLegiveis(pool, sessao.ctx).catch(() => []);
  const quantidadePorCategoria = new Map<string, number>();
  for (const d of documentos) quantidadePorCategoria.set(d.categoria, (quantidadePorCategoria.get(d.categoria) ?? 0) + 1);
  // O regulamento das áreas comuns (arquivo próprio do sistema) conta dentro da sua pasta.
  if (areas) quantidadePorCategoria.set('regulamentos_areas_comuns', (quantidadePorCategoria.get('regulamentos_areas_comuns') ?? 0) + 1);
  const rotuloArquivos = (n: number) => (n === 1 ? '1 arquivo' : `${n} arquivos`);

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Biblioteca</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <nav aria-label="Pastas de documentos" className="gp-pastas">
        {tipos.map((c) => (
          <a className="gp-pasta" href={`/portal/documentos/tipo/${c}`} key={c}>
            <span className="gp-pasta-icone"><Icone chave={APRESENTACAO_CATEGORIA[c].icone} /></span>
            <span className="gp-pasta-titulo">{APRESENTACAO_CATEGORIA[c].rotulo}</span>
            <span className="gp-pasta-contagem">{rotuloArquivos(quantidadePorCategoria.get(c) ?? 0)}</span>
          </a>
        ))}
      </nav>
      {tipos.length === 0 && (
        <p role="status" className="perfis-aviso">Ainda não há documentos publicados.</p>
      )}
    </div>
  );
}
