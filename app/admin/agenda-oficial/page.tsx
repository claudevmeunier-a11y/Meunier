import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { DESCRICAO_TIPO_COR, PALETA_GOOGLE, TIPOS_COR, lerCoresAgenda } from '@/src/servicos/publicacao_agenda/cores';
import { aplicarPadronizacaoAcao, desfazerPadronizacaoAcao, periodoPadronizacao, salvarCoresAcao } from './acoes';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { AGENDA_ASSOCIACAO_ID, listarEventosAgenda } from '@/src/servicos/agenda_google';
import { classificarEvento, dadosParaClassificar, type Proposta } from '@/src/servicos/publicacao_agenda/padronizacao_cores';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda Oficial · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; padronizar?: string; lote?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro, padronizar, lote } = await searchParams;
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const podeEditar = permissoes.has('sistema.configurar');
  const cores = await lerCoresAgenda(pool, ctx.organizacaoId);
  let previa: { propostas: Proposta[]; total: number; pendentes: Proposta[] } | null = null;
  let erroPrevia: string | null = null;
  if (podeEditar && padronizar === '1') {
    try {
      const dados = await dadosParaClassificar(pool, ctx);
      const eventos = await listarEventosAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, ...(await periodoPadronizacao()) });
      const todas = eventos.map((e) => classificarEvento(e, dados.fornecedores, dados.cores));
      previa = { propostas: todas.filter((x) => x.mudar), total: todas.length, pendentes: todas.filter((x) => x.pendente) };
    } catch (e) {
      erroPrevia = `Não foi possível consultar o Google Agenda: ${(e as Error).message}`;
    }
  }

  return (
    <>
      <h1 className="painel-titulo">Agenda Oficial</h1>
      <p className="painel-data">Configurações das publicações automáticas no Google Agenda da associação.</p>
      {ok && <p className="perfis-aviso" role="status">{ok}</p>}
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}

      <section className="painel-cartao" aria-labelledby="identidade-eventos">
        <header className="painel-faixa"><h2 id="identidade-eventos">Identidade visual dos eventos</h2></header>
        <form action={salvarCoresAcao} className="cores-agenda">
          <p className="cores-agenda-nota">A cor é aplicada automaticamente conforme o módulo de origem e a categoria. No Food Truck, vale a categoria cadastrada do fornecedor, mesmo quando ele ocupa a vaga livre.</p>
          <ul className="cores-agenda-lista">
            {TIPOS_COR.map((t) => {
              const d = DESCRICAO_TIPO_COR[t];
              const cor = PALETA_GOOGLE[cores[t]]!;
              return (
                <li key={t} className="cores-agenda-item">
                  <div className="cores-agenda-origem">
                    <strong>{d.modulo}</strong>
                    <span>{d.categoria}</span>
                    {!d.publica && <small>Ainda não publica na Agenda Oficial. A cor será usada quando o módulo publicar.</small>}
                  </div>
                  <div className="cores-agenda-previa" style={{ borderLeftColor: cor.hex, background: `${cor.hex}1f` }} aria-label={`Pré-visualização em ${cor.nome}`}>
                    <span className="cores-agenda-hora">18:00</span>
                    <span>{d.exemplo}</span>
                  </div>
                  {podeEditar ? (
                    <label className="cores-agenda-escolha">
                      <span className="sr-only">Cor de {d.modulo} · {d.categoria}</span>
                      <span className="cores-agenda-amostra" style={{ background: cor.hex }} aria-hidden="true" />
                      <select name={t} defaultValue={cores[t]}>
                        {Object.entries(PALETA_GOOGLE).map(([id, c]) => <option key={id} value={id}>{c.nome}</option>)}
                      </select>
                    </label>
                  ) : (
                    <span className="cores-agenda-escolha"><span className="cores-agenda-amostra" style={{ background: cor.hex }} aria-hidden="true" />{cor.nome}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {podeEditar
            ? <div className="cores-agenda-rodape"><small>Somente o Gestor do Sistema altera as cores. Toda alteração fica registrada na auditoria.</small><button type="submit" className="botao">Salvar cores</button></div>
            : <p className="cores-agenda-nota"><small>Somente o Gestor do Sistema altera as cores.</small></p>}
        </form>
      </section>

      {podeEditar && (
        <section className="painel-cartao" id="padronizar" aria-labelledby="padronizar-t">
          <header className="painel-faixa"><h2 id="padronizar-t">Padronizar eventos existentes</h2></header>
          <div className="cores-agenda">
            <p className="cores-agenda-nota">Aplica as cores acima aos eventos que já estão na Agenda Oficial (dois anos para trás e dois para frente), inclusive os lançados à mão. Muda somente a cor: título, data, descrição e participantes continuam iguais, e ninguém é notificado. Eventos de Food Truck (com nome de fornecedor cadastrado ou emoji de comida no título) ficam laranja (salgado) ou rosa (doce); os que mencionam o restaurante ficam com a cor do Restaurante; os demais, com a cor da Associação.</p>
            {lote && (
              <form action={desfazerPadronizacaoAcao} className="cores-agenda-rodape">
                <input type="hidden" name="lote" value={lote} />
                <small>Se algo não ficou como esperado, dá para voltar às cores anteriores.</small>
                <BotaoConfirmar className="botao botao-secundario" mensagem="Restaurar as cores anteriores dos eventos alterados nesta padronização?">Desfazer esta padronização</BotaoConfirmar>
              </form>
            )}
            {erroPrevia && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erroPrevia}</p>}
            {!previa && !erroPrevia && <a className="botao" href="/admin/agenda-oficial?padronizar=1#padronizar">Ver o que será alterado</a>}
            {previa && (
              <>
                <p><strong>{previa.propostas.length}</strong> de {previa.total} eventos vão mudar de cor. Os demais já estão no padrão.</p>
                {previa.pendentes.length > 0 && <p className="ft-param-nota">{previa.pendentes.length} eventos de Food Truck sem emoji de comida que indique doce ou salgado ficam como estão: {previa.pendentes.slice(0, 8).map((x) => x.titulo).join(', ')}{previa.pendentes.length > 8 ? '…' : ''}. Ajuste a cor deles no Google Agenda.</p>}
                {previa.propostas.length > 0 && (
                  <div className="ft-tabela-rolagem">
                    <table className="painel-tabela">
                      <thead><tr><th scope="col">Evento</th><th scope="col">Data</th><th scope="col">Origem</th><th scope="col">Cor atual</th><th scope="col">Nova cor</th></tr></thead>
                      <tbody>
                        {previa.propostas.map((x) => (
                          <tr key={x.id}>
                            <td data-rotulo="Evento">{x.titulo || '(sem título)'}{x.recorrente && <small>Evento recorrente</small>}</td>
                            <td data-rotulo="Data">{x.inicio.split('-').reverse().join('/')}</td>
                            <td data-rotulo="Origem">{x.motivo}</td>
                            <td data-rotulo="Cor atual"><Amostra id={x.colorId} /></td>
                            <td data-rotulo="Nova cor"><Amostra id={x.corNova} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {previa.propostas.length > 0 && (
                  <form action={aplicarPadronizacaoAcao} className="cores-agenda-rodape">
                    <small>Cada alteração fica registrada na auditoria.</small>
                    <BotaoConfirmar className="botao" mensagem={`Aplicar as novas cores em ${previa.propostas.length} eventos da Agenda Oficial?`}>Aplicar padronização</BotaoConfirmar>
                  </form>
                )}
              </>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function Amostra({ id }: { id: string | null }) {
  const c = id ? PALETA_GOOGLE[id] : null;
  return <span className="cores-agenda-escolha"><span className="cores-agenda-amostra" style={{ background: c?.hex ?? '#ffffff', boxShadow: 'inset 0 0 0 1px #c9c2b0' }} aria-hidden="true" />{c?.nome ?? 'Cor da agenda'}</span>;
}
