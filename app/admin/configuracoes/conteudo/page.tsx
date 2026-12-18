import { BLOCOS_CONTEUDO, historico, conteudoPublicado, type BlocoConteudo, type Versao } from '@/src/conteudo/servico';
import { camposDoBloco } from '@/src/conteudo/modelo';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { AbasConfiguracoes } from '@/src/site/admin/abas-configuracoes';
import { enviarAcao, devolverAcao, publicarAcao, salvarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conteúdo do site · Administração' };

const ROTULOS: Record<BlocoConteudo, string> = {
  apresentacao: 'Apresentação (página inicial)',
  contato: 'Contato',
  endereco: 'Endereço',
  estrutura: 'Nossa estrutura (itens)',
  servicos: 'Serviços (itens)',
  galeria: 'Galeria de fotos (estrutura)',
};

const ESTADOS: Record<Versao['estado'], string> = {
  rascunho: 'Rascunho',
  em_revisao: 'Em revisão',
  publicada: 'Publicada',
  arquivada: 'Arquivada',
};

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

function Campos({ chave, valores }: { chave: BlocoConteudo; valores: Record<string, string> }) {
  if (chave === 'contato') {
    return (
      <>
        <p><label>Telefone<br /><input name="telefone" defaultValue={valores.telefone} /></label></p>
        <p><label>E-mail<br /><input name="email" defaultValue={valores.email} /></label></p>
        <p><label>Horário<br /><input name="horario" defaultValue={valores.horario} /></label></p>
      </>
    );
  }
  if (chave === 'galeria') {
    return (
      <p>
        <label>Uma foto por linha, no formato <code>ID da foto | Legenda</code> (IDs em Fotos)<br />
          <textarea name="itens" rows={6} defaultValue={valores.itens} />
        </label>
      </p>
    );
  }
  if (chave === 'estrutura' || chave === 'servicos') {
    return (
      <p>
        <label>Um item por linha, no formato <code>Título | Descrição</code><br />
          <textarea name="itens" rows={6} defaultValue={valores.itens} />
        </label>
      </p>
    );
  }
  return (
    <p><label>Texto<br /><textarea name="texto" rows={4} defaultValue={valores.texto} /></label></p>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('conteudo.ver')) {
    return <p role="alert">Sua conta não tem permissão para ver o conteúdo do site.</p>;
  }
  const podePublicar = permissoes.has('conteudo.publicar');
  const podeEditar = permissoes.has('conteudo.editar');
  const { ok, erro } = await searchParams;

  const blocos = await Promise.all(
    BLOCOS_CONTEUDO.map(async (chave) => {
      const versoes = await historico(pool, ctx, chave);
      const aberta = versoes.find((v) => v.estado === 'rascunho' || v.estado === 'em_revisao');
      const publicada = versoes.find((v) => v.estado === 'publicada');
      return { chave, versoes, aberta, publicada, base: aberta?.dados ?? publicada?.dados ?? (await conteudoPublicado(pool, ctx.organizacaoId, chave)) };
    }),
  );

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Configurações</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18" /><path d="M12 3a14 14 0 0 0 0 18" /></svg>
      </div>
      <AbasConfiguracoes atual="conteudo" podeSite />

      <p><a href="/admin/comunicados">Comunicados do portal</a> · <a href="/admin/unidades">Unidades e moradores</a> · <a href="/admin/servicos">Serviços online</a> · <a href="/admin/configuracoes/conteudo/fotos">Fotos do site</a></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {blocos.map((b) => {
        const autorDoAberta = b.aberta?.autorId === ctx.usuarioId;
        return (
          <details className="perfis-recolher perfis-bloco"><summary>{ROTULOS[b.chave]}</summary>
            <div className="perfis-conteudo">
              <p>
                Situação: {b.aberta ? `${ESTADOS[b.aberta.estado]} (de ${b.aberta.autorId === ctx.usuarioId ? 'você' : 'outro usuário'})` : 'sem alteração pendente'}
                {' · '}Publicada: {b.publicada ? 'sim' : 'não'}
              </p>

              {podeEditar && (
                <form action={salvarAcao}>
                  <input type="hidden" name="chave" value={b.chave} />
                  <Campos chave={b.chave} valores={camposDoBloco(b.chave, b.base)} />
                  <button className="botao" type="submit">Salvar rascunho</button>
                </form>
              )}

              {b.aberta?.estado === 'rascunho' && podeEditar && autorDoAberta && (
                <form action={enviarAcao}>
                  <input type="hidden" name="versao" value={b.aberta.id} />
                  <button className="botao" type="submit">Enviar para revisão</button>
                </form>
              )}

              {b.aberta?.estado === 'em_revisao' && podePublicar && !autorDoAberta && (
                <>
                  <form action={publicarAcao}>
                    <input type="hidden" name="versao" value={b.aberta.id} />
                    <button className="botao" type="submit">Publicar</button>
                  </form>
                  <form action={devolverAcao}>
                    <input type="hidden" name="versao" value={b.aberta.id} />
                    <button className="botao" type="submit">Devolver ao autor</button>
                  </form>
                </>
              )}

              <details>
                <summary>Histórico ({b.versoes.length})</summary>
                <ul>
                  {b.versoes.map((v) => (
                    <li key={v.id}>
                      {new Date(v.criadoEm).toLocaleString('pt-BR')} · {ESTADOS[v.estado]}
                      {v.publicadoEm ? ` · publicada em ${new Date(v.publicadoEm).toLocaleString('pt-BR')}` : ''}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </details>
        );
      })}
    </div>
  );
}
