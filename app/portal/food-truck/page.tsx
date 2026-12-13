import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { vagasDoDia } from '@/src/servicos/food_truck';
import { agendarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agendar visita · Golden Park Ecolazer Residence' };

const ROTULO = { salgado: 'Salgado (até 2 por dia)', doce: 'Doce (até 1 por dia)', livre: 'Livre: pão, milho, paletas artesanais etc. (até 1 por dia)' } as const;

function proximosDias(quantidade: number): string[] {
  const dias: string[] = [];
  const hoje = new Date();
  for (let i = 1; dias.length < quantidade; i++) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + i));
    if (d.getUTCDay() !== 0) dias.push(d.toISOString().slice(0, 10));
  }
  return dias;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao agendamento de Food Truck.</p>;
    throw e;
  }
  const dias = proximosDias(14);
  const vagas = await Promise.all(dias.map((d) => vagasDoDia(pool, sessao.ctx.organizacaoId, d)));

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Agendar visita</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 4 13c0-4 3-8 9-9 0 6-2 11-2 16Z" /><path d="M4 20c3-4 6-7 10-9" /></svg>
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco" aria-labelledby="disponibilidade">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
          <h2 id="disponibilidade">Vagas nos próximos dias</h2>
        </header>
        <ul className="perfis-lista">
          {dias.map((d, i) => (
            <li className="perfis-linha" key={d}>
              <div className="perfis-dados">
                <span className="perfis-nome">{new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                <span className="perfis-papel">Salgado: {vagas[i].salgado} · Doce: {vagas[i].doce} · Livre: {vagas[i].livre}</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="perfis-corpo"><small>Domingos não têm visita.</small></p>
      </section>
      <section className="perfis-bloco" aria-labelledby="marcar">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v8M8 12h8" /></svg>
          <h2 id="marcar">Marcar visita</h2>
        </header>
        <div className="perfis-corpo">
          <form action={agendarAcao} className="perfis-form">
            <div className="perfis-novo-campos">
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">Data</span>
                <input type="date" name="data" required min={dias[0]} />
              </label>
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">Categoria</span>
                <select name="categoria" required defaultValue="salgado">
                  {(Object.keys(ROTULO) as Array<keyof typeof ROTULO>).map((k) => (
                    <option key={k} value={k}>{ROTULO[k]}</option>
                  ))}
                </select>
              </label>
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">Nome do Food Truck</span>
                <input type="text" name="nome" required maxLength={200} />
              </label>
            </div>
            <button className="perfis-cadastrar" type="submit">Agendar visita</button>
          </form>
        </div>
      </section>
    </div>
  );
}
