import { notFound } from 'next/navigation';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { acoesDe, dataBr, detalheFiscalizacao, ETAPAS_FISCALIZACAO, MEIOS_ENTREGA, reais, type AcaoFiscalizacao } from '@/src/obras/fiscalizacao';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { exigirAdministracao } from '@/src/site/sessao';
import { agirAcao } from '../acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fiscalização de obras · Administração' };

const TITULOS: Record<AcaoFiscalizacao, string> = {
  vistoria: 'Registrar vistoria', receber: 'Protocolar recebimento', notificar: 'Emitir notificação de infração',
  multar: 'Emitir multa', extrajudicial: 'Registrar notificação extrajudicial', regularizar: 'Dar como regularizada',
};

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  let dados;
  try {
    dados = await detalheFiscalizacao(obterPool(), ctx, id);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para a fiscalização.</p>;
    throw e;
  }
  if (!dados) notFound();
  const { caso: f, historico, setores, reincidente } = dados;
  const hoje = hojeSaoPaulo();
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Fiscalização de obras</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><a href="/admin/projetos/fiscalizacao">‹ Voltar</a></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Caso">
        <header className="perfis-faixa"><span>{ETAPAS_FISCALIZACAO[f.etapa]}</span></header>
        <div className="perfis-conteudo">
          <p><strong>{f.unidade} · {f.codigo} {f.titulo}</strong> · {f.protocolo}</p>
          <p>{f.descricao}</p>
          <p>Dispositivo: {f.dispositivo}</p>
          <p>Providência: {f.providencia}</p>
          <p>Prazo: {f.prazo}{f.prazoFim && f.etapa === 'notificada' ? ` (até ${dataBr(f.prazoFim)})` : ''}</p>
          {f.etapa === 'orientacao' && <p>Nova vistoria em {dataBr(f.revisitaEm)}.</p>}
        </div>
      </section>

      {acoesDe(f, setores, hoje).map((acao) => (
        <section className="perfis-bloco" aria-label={TITULOS[acao]} key={acao}>
          <header className="perfis-faixa"><span>{TITULOS[acao]}</span></header>
          <form action={agirAcao} encType="multipart/form-data" className="perfis-conteudo">
            <input type="hidden" name="id" value={f.id} />
            <input type="hidden" name="acao" value={acao} />
            {acao === 'receber' && (
              <>
                <label>Como foi entregue
                  <select name="meio">{Object.entries(MEIOS_ENTREGA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select>
                </label>
                <label>Data do recebimento<input type="date" name="data" required min={f.emitidaEm ?? undefined} max={hoje} defaultValue={hoje} /></label>
                <label>Recebido por<input name="recebidoPor" maxLength={120} /></label>
              </>
            )}
            {acao === 'multar' && (
              <>
                <label>Taxa associativa vigente (R$)<input name="taxa" required inputMode="decimal" placeholder="0,00" /></label>
                <label>Quantas taxas (1 a 10)<input type="number" name="multiplicador" min={1} max={10} required defaultValue={1} /></label>
                <label><input type="checkbox" name="reincidencia" defaultChecked={reincidente} /> Reincidência (valor em dobro)</label>
                <label><input type="checkbox" name="assinada" required /> Assinada pelo Diretor Presidente</label>
              </>
            )}
            <label>Observação<textarea name="mensagem" rows={2} maxLength={3000} /></label>
            <label>Foto ou PDF (opcional)<input type="file" name="anexo" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
            <button type="submit" className="botao">{TITULOS[acao]}</button>
          </form>
        </section>
      ))}

      <section className="perfis-bloco" aria-label="Andamento">
        <header className="perfis-faixa"><span>Andamento</span></header>
        <ul className="perfis-lista">
          {historico.map((h) => (
            <li className="perfis-linha" key={h.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{h.acao}{h.valorCentavos ? ` · ${reais(h.valorCentavos)} · vence ${dataBr(h.vencimento!)}` : ''}</span>
                <span className="perfis-data">{h.quando}{h.autor && ` · ${h.autor}`}</span>
                {h.mensagem && <span className="perfis-papel">{h.mensagem}</span>}
                {h.anexoNome && <a href={`/admin/projetos/fiscalizacao/anexo/${h.id}`}>{h.anexoNome}</a>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
