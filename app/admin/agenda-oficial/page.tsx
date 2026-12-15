import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { DESCRICAO_TIPO_COR, PALETA_GOOGLE, TIPOS_COR, lerCoresAgenda } from '@/src/servicos/publicacao_agenda/cores';
import { salvarCoresAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda Oficial · Administração · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const podeEditar = permissoes.has('sistema.configurar');
  const cores = await lerCoresAgenda(pool, ctx.organizacaoId);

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
    </>
  );
}
