import { notFound } from 'next/navigation';
import { listarBiblioteca, type CategoriaBiblioteca } from '@/src/biblioteca/servico';
import { APRESENTACAO_CATEGORIA, ORDEM_CATEGORIAS } from '@/src/biblioteca/apresentacao';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { Icone } from '@/src/site/icones';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Biblioteca · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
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
  const categoriasComDocumento = new Set(documentos.map((d) => d.categoria as CategoriaBiblioteca));
  const tipos = ORDEM_CATEGORIAS.filter((c) => categoriasComDocumento.has(c));

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Biblioteca</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <nav aria-label="Tipos de documento" className="inicio-grade">
        {areas && (
          <a className="inicio-cartao" href="/portal/regulamento/areas_comuns" target="_blank" rel="noopener">
            <span className="inicio-cartao-icone"><Icone chave="predio" /></span>
            <span className="inicio-cartao-titulo">Regulamento das áreas comuns</span>
            <span className="inicio-cartao-descricao">PDF · atualizado em {areas.atualizadoEm}</span>
          </a>
        )}
        {tipos.map((c) => (
          <a className="inicio-cartao" href={`/portal/documentos/tipo/${c}`} key={c}>
            <span className="inicio-cartao-icone"><Icone chave={APRESENTACAO_CATEGORIA[c].icone} /></span>
            <span className="inicio-cartao-titulo">{APRESENTACAO_CATEGORIA[c].rotulo}</span>
            <span className="inicio-cartao-descricao">{APRESENTACAO_CATEGORIA[c].descricao}</span>
          </a>
        ))}
      </nav>
      {!areas && tipos.length === 0 && (
        <p role="status" className="perfis-aviso">Ainda não há documentos publicados.</p>
      )}
    </div>
  );
}
