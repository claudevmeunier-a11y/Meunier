import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarDocumentos, resumoPorCompetencia } from '@/src/fiscal/servico';
import { buscarNotasAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notas fiscais · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '—');
const NOME_TIPO: Record<string, string> = {
  nfe: 'NF-e', nfse: 'NFS-e', fatura: 'Fatura', boleto: 'Boleto', recibo: 'Recibo', outro: 'Documento',
};
/** CNPJ só é legível pontuado. */
const cnpj = (d: string) =>
  d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : '—';

export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const busca = await searchParams;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('fiscal.ver')) {
    return (
      <div className="perfis-tela">
        <p role="alert" className="perfis-aviso">
          Esta área é restrita. Sua conta não tem acesso aos documentos fiscais da associação.
        </p>
      </div>
    );
  }

  const [documentos, resumo] = await Promise.all([
    listarDocumentos(pool, ctx, { limite: 300 }),
    resumoPorCompetencia(pool, ctx),
  ]);

  const podeBuscar = permissoes.has('fiscal.registrar');
  const Busca = () =>
    podeBuscar ? (
      <form action={buscarNotasAcao}>
        <button type="submit" className="botao">Buscar notas no e-mail</button>
      </form>
    ) : null;
  const Avisos = () => (
    <>
      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      {busca.erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{busca.erro}</p>}
    </>
  );

  if (documentos.length === 0) {
    return (
      <div className="perfis-tela">
        <h1>Notas fiscais</h1>
        <Avisos />
        <p className="ctb-vazio">
          Ainda não há documentos guardados. Eles entram aqui conforme chegam por e-mail.
        </p>
        <Busca />
      </div>
    );
  }

  const pendentes = documentos.filter((d) => d.pendencia !== '');
  const total = documentos.reduce((s, d) => s + (d.valor ?? 0), 0);

  return (
    <div className="perfis-tela">
      <header className="ctb-cabecalho">
        <h1>Notas fiscais</h1>
        <p className="ctb-subtitulo">O que os fornecedores enviaram, guardado na associação</p>
      </header>

      <Avisos />
      <Busca />

      <dl className="ctb-linhas">
        <div><dt>Documentos guardados</dt><dd>{documentos.length.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Soma dos valores lidos</dt><dd>{reais.format(total)}</dd></div>
        <div>
          <dt>Esperando conferência</dt>
          <dd>{pendentes.length === 0 ? 'nenhum' : `${pendentes.length} documento${pendentes.length > 1 ? 's' : ''}`}</dd>
        </div>
      </dl>

      {resumo.length > 0 && (
        <section>
          <h2>Por competência</h2>
          <div className="ig-tabela-rolavel">
            <table className="ctb-tabela">
              <thead>
                <tr><th scope="col">Competência</th><th scope="col">Documentos</th><th scope="col">Valor</th><th scope="col">A conferir</th></tr>
              </thead>
              <tbody>
                {resumo.map((r) => (
                  <tr key={r.competencia}>
                    <th scope="row">{nomeMes(r.competencia)}</th>
                    <td>{r.documentos}</td>
                    <td>{reais.format(r.total)}</td>
                    <td>{r.pendentes === 0 ? '—' : r.pendentes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h2>Documentos recebidos</h2>
        <div className="ig-tabela-rolavel">
          <table className="ctb-tabela">
            <thead>
              <tr>
                <th scope="col">Emitente</th><th scope="col">Documento</th><th scope="col">Emissão</th>
                <th scope="col">Vencimento</th><th scope="col">Valor</th><th scope="col">Contabilidade</th>
              </tr>
            </thead>
            <tbody>
              {documentos.map((d) => (
                <tr key={d.id}>
                  <th scope="row">
                    {d.emitenteNome || 'Emitente não identificado'}
                    <small className="ctb-nota">{cnpj(d.emitenteCnpj)}</small>
                  </th>
                  <td>
                    {NOME_TIPO[d.tipo] ?? d.tipo}
                    {d.numero ? ` nº ${d.numero}` : ''}
                    {d.pendencia ? <small className="ctb-nota">{d.pendencia}</small> : null}
                  </td>
                  <td>{dia(d.emissao)}</td>
                  <td>{dia(d.vencimento)}</td>
                  <td>{d.valor === null ? '—' : reais.format(d.valor)}</td>
                  <td>{d.repassadoEm ? `Enviado em ${dia(d.repassadoEm)}` : 'Sem envio visto'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="ctb-rodape">
        A leitura é automática e pode errar. O documento original continua na caixa de
        e-mail da administração, e a prestação de contas oficial é a da administradora.
      </p>
    </div>
  );
}
