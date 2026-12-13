import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { minhasVisitas, vagasDoDia, vagasDoMes } from '@/src/servicos/food_truck';
import { CalendarioVagas } from './calendario-vagas';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { agendarAcao, cancelarVisitaAcao, salvarFichaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agendar visita · Golden Park Ecolazer Residence' };

const ROTULO = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre (pão, milho, paletas artesanais etc.)' } as const;

function FormularioFicha({ ficha }: { ficha?: { nome: string; tipoComida: 'salgado' | 'doce' | 'livre'; descricao: string; whatsapp: string; cardapioUrl: string | null; responsavelNome: string; cpfFinal: string; endereco: string; placa: string; documentoNome: string | null } }) {
  return (
    <form action={salvarFichaAcao} className="perfis-form">
      <div className="perfis-novo-campos">
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Nome do Food Truck</span>
          <input type="text" name="nome" required maxLength={200} defaultValue={ficha?.nome} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Tipo de comida</span>
          <select name="tipoComida" required defaultValue={ficha?.tipoComida ?? 'salgado'}>
            {(Object.keys(ROTULO) as Array<keyof typeof ROTULO>).map((k) => (
              <option key={k} value={k}>{ROTULO[k]}</option>
            ))}
          </select>
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">O que vende</span>
          <input type="text" name="descricao" required maxLength={500} defaultValue={ficha?.descricao} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">WhatsApp com DDD (só números)</span>
          <input type="tel" name="whatsapp" required maxLength={20} placeholder="19999990000" defaultValue={ficha?.whatsapp} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Link do cardápio (opcional)</span>
          <input type="url" name="cardapioUrl" maxLength={500} placeholder="https://" defaultValue={ficha?.cardapioUrl ?? ''} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Nome do responsável</span>
          <input type="text" name="responsavelNome" required maxLength={200} defaultValue={ficha?.responsavelNome} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">CPF do responsável (só números)</span>
          <input type="text" name="cpf" required inputMode="numeric" maxLength={14} placeholder={ficha ? `Terminado em ${ficha.cpfFinal}, digite para trocar` : ''} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Endereço completo</span>
          <input type="text" name="endereco" required maxLength={300} defaultValue={ficha?.endereco} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Placa do veículo</span>
          <input type="text" name="placa" required maxLength={8} placeholder="ABC1D23" defaultValue={ficha?.placa} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Documento de identificação (PDF, JPEG ou PNG, até 5 MB){ficha?.documentoNome ? ` · anexado: ${ficha.documentoNome}` : ''}</span>
          <input type="file" name="documento" accept="application/pdf,image/jpeg,image/png" required={!ficha?.documentoNome} />
        </label>
      </div>
      <button className="perfis-cadastrar" type="submit">Salvar ficha</button>
    </form>
  );
}

function proximosDias(quantidade: number): string[] {
  const dias: string[] = [];
  const hoje = new Date();
  for (let i = 1; dias.length < quantidade; i++) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + i));
    if (d.getUTCDay() !== 0) dias.push(d.toISOString().slice(0, 10));
  }
  return dias;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string }> }) {
  const { ok, erro, mes: mesParam } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao agendamento de Food Truck.</p>;
    throw e;
  }
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  const cabecalho = (
    <div className="perfis-titulo">
      <h1>Agendar visita</h1>
      <span className="perfis-titulo-linha" aria-hidden="true" />
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
    </div>
  );
  const avisos = (
    <>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
    </>
  );

  if (!ficha) {
    return (
      <div className="perfis-tela">
        {cabecalho}
        {avisos}
        <section className="perfis-bloco portal-bloco" aria-labelledby="ficha">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="ficha">Ficha do Food Truck</h2>
          </header>
          <div className="perfis-corpo">
            <p><small>Preencha uma vez. Depois, ao marcar a visita, você só escolhe a data.</small></p>
            <FormularioFicha />
          </div>
        </section>
      </div>
    );
  }

  const dias = proximosDias(14);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const visitas = await minhasVisitas(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje);
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesPedido = /^\d{4}-\d{2}$/.test(mesParam ?? '') ? mesParam!.split('-').map(Number) : null;
  const ano = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[0] : anoAtual;
  const mes = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[1] : mesAtual;
  const vagasMes = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const vagas = await Promise.all(dias.map((d) => vagasDoDia(pool, sessao.ctx.organizacaoId, d)));
  const tipo = ficha.tipoComida;
  return (
    <div className="perfis-tela portal-tela">
      {cabecalho}
      {avisos}
      <section className="perfis-bloco portal-bloco" aria-labelledby="minhas-visitas">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M8 12l3 3 5-6" /></svg>
          <h2 id="minhas-visitas">Minhas visitas</h2>
        </header>
        <div className="perfis-corpo">
          {visitas.length === 0 && <p className="perfis-vazio">Você não tem visitas marcadas.</p>}
          <ul className="perfis-lista">
            {visitas.map((v) => (
              <li className="perfis-linha" key={v.id}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                  <span className="perfis-papel">{ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria}</span>
                </div>
                <form action={cancelarVisitaAcao}>
                  <input type="hidden" name="id" value={v.id} />
                  <button className="botao botao-perigo" type="submit">Cancelar visita</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-food">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
          <h2 id="agenda-food">Agenda de vagas</h2>
        </header>
        <div className="perfis-corpo">
          <CalendarioVagas ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} />
        </div>
      </section>
      <section className="perfis-bloco portal-bloco" aria-labelledby="data">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 2" /></svg>
          <h2 id="data">Escolher a data</h2>
        </header>
        <div className="perfis-corpo">
          <p><small>Visitas das 18h às 22h. Domingos não têm visita.</small></p>
          <ul className="perfis-lista">
            {dias.map((d, i) => (
              <li className="perfis-linha" key={d}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                  <span className="perfis-papel">Vagas para {ROTULO[tipo].toLowerCase()}: {vagas[i][tipo]}</span>
                </div>
              </li>
            ))}
          </ul>
          <form action={agendarAcao} className="perfis-form">
            <label className="perfis-campo">
              <span className="perfis-campo-rotulo">Data da visita</span>
              <input type="date" name="data" required min={dias[0]} />
            </label>
            <button className="perfis-cadastrar" type="submit">Agendar visita</button>
          </form>
        </div>
      </section>
      <section className="perfis-bloco portal-bloco" aria-labelledby="minha-ficha">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
          <h2 id="minha-ficha">{ficha.nome}</h2>
        </header>
        <div className="perfis-corpo">
          <div className="perfis-dados">
            <span className="perfis-papel">Tipo: {ROTULO[tipo]}</span>
            <span className="perfis-papel">O que vende: {ficha.descricao}</span>
            <span className="perfis-data">WhatsApp: {ficha.whatsapp}</span>
            {ficha.cardapioUrl && <span className="perfis-data">Cardápio: {ficha.cardapioUrl}</span>}
          </div>
          <details>
            <summary>Editar ficha</summary>
            <FormularioFicha ficha={ficha} />
          </details>
        </div>
      </section>
    </div>
  );
}
