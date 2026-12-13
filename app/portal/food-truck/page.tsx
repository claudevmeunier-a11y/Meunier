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

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Agendar visita</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco" aria-labelledby="disponibilidade">
        <header className="perfis-faixa">
          <h2 id="disponibilidade">Vagas nos próximos dias</h2>
        </header>
        <div className="perfis-corpo">
          <p><small>Domingos não têm visita.</small></p>
          <table>
            <thead>
              <tr><th>Data</th><th>Salgado</th><th>Doce</th><th>Livre</th></tr>
            </thead>
            <tbody>
              {dias.map((d, i) => (
                <tr key={d}>
                  <td>{new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</td>
                  <td>{vagas[i].salgado}</td>
                  <td>{vagas[i].doce}</td>
                  <td>{vagas[i].livre}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="perfis-bloco" aria-labelledby="marcar">
        <header className="perfis-faixa">
          <h2 id="marcar">Marcar visita</h2>
        </header>
        <div className="perfis-corpo">
          <form action={agendarAcao} className="perfis-form">
            <label>Data
              <input type="date" name="data" required min={dias[0]} />
            </label>
            <label>Categoria
              <select name="categoria" required defaultValue="salgado">
                {(Object.keys(ROTULO) as Array<keyof typeof ROTULO>).map((k) => (
                  <option key={k} value={k}>{ROTULO[k]}</option>
                ))}
              </select>
            </label>
            <label>Nome do Food Truck
              <input type="text" name="nome" required maxLength={200} />
            </label>
            <button className="botao" type="submit">Agendar</button>
          </form>
        </div>
      </section>
    </div>
  );
}
