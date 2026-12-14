import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';
import { listarPrazos, TIPOS_PRAZO, type TipoPrazo } from '@/src/painel/prazos';
import { salvarPrazoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Prazos das solicitações · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const podeEditar = permissoes.has('sistema.configurar');
  const podeVer = podeEditar || permissoes.has('servicos.decidir');
  const prazos = podeVer ? await listarPrazos(obterPool(), ctx) : null;
  return (
    <LayoutAdmin ctx={ctx}>
      <h1 className="painel-titulo">Prazos das solicitações</h1>
      <p className="painel-data">Dias corridos a partir da abertura. Sem prazo, a solicitação aparece como “Sem prazo” na fila.</p>
      {ok && <p className="perfis-aviso" role="status">{ok}</p>}
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}
      {!prazos && <p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para ver os prazos.</p>}
      {prazos && (
        <section className="perfis-bloco" aria-labelledby="prazos-titulo">
          <header className="perfis-faixa"><span id="prazos-titulo">Prazo por tipo de solicitação</span></header>
          <ul className="perfis-lista">
            {(Object.keys(TIPOS_PRAZO) as TipoPrazo[]).map((tipo) => (
              <li key={tipo} className="perfis-linha">
                <div className="perfis-dados">
                  <strong>{TIPOS_PRAZO[tipo]}</strong>
                  <small>{prazos[tipo] ? `${prazos[tipo]} dias` : 'Sem prazo cadastrado'}</small>
                </div>
                {podeEditar && (
                  <form action={salvarPrazoAcao} className="prazo-form">
                    <input type="hidden" name="tipo" value={tipo} />
                    <label htmlFor={`dias-${tipo}`} className="sr-only">Dias para {TIPOS_PRAZO[tipo]}</label>
                    <input id={`dias-${tipo}`} name="dias" type="number" min={1} max={180} step={1} defaultValue={prazos[tipo] ?? ''} placeholder="Dias" inputMode="numeric" />
                    <button type="submit">Salvar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {!podeEditar && <p className="perfis-conteudo"><small>Somente o Gestor do Sistema altera os prazos.</small></p>}
          {podeEditar && <p className="perfis-conteudo"><small>Deixe o campo vazio e salve para remover o prazo. Toda alteração fica registrada na auditoria.</small></p>}
        </section>
      )}
    </LayoutAdmin>
  );
}
