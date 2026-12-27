import Link from 'next/link';
import { Icone } from '@/src/site/icones';
import { dataPorExtenso, somarDias } from '@/src/painel/datas';
import { ROTULO_ESTADO, type AgendaDoMapa } from '@/src/painel/mapa_gestao';
import type { modulosDoInicio } from '@/src/painel/inicio_administrativo';
import type { ChaveIcone } from '@/src/site/areas';

export type PendenciaInicio = { rotulo: string; href: string; valor: number | null; icone: ChaveIcone; critica?: boolean };

export function InicioAdministrativo({ hoje, nome, saudacao, modulos, agenda, pendencias }: {
  hoje: string; nome: string; saudacao: string;
  modulos: ReturnType<typeof modulosDoInicio>;
  // undefined: sem permissão; null: consulta falhou. Nenhum dos dois é uma agenda vazia.
  agenda: AgendaDoMapa | null | undefined;
  pendencias: PendenciaInicio[];
}) {
  const positivas = pendencias.filter((p) => p.valor !== null && p.valor > 0);
  const erro = pendencias.some((p) => p.valor === null);
  return <div className="painel-inicio">
    <header className="painel-inicio-saudacao">
      <p>{saudacao}{nome ? `, ${nome}!` : '!'}</p>
      <time dateTime={hoje}>{dataPorExtenso(hoje)}</time>
    </header>
    {(pendencias.length > 0 || agenda !== undefined) && <div className="painel-inicio-resumos">
      {pendencias.length > 0 && <section className="painel-inicio-bloco" aria-labelledby="inicio-pendencias">
        <h2 id="inicio-pendencias"><Icone chave="relogio" /> Precisa da sua atenção</h2>
        {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">Algumas pendências não puderam ser consultadas.</p>}
        {positivas.length ? <ul className="painel-inicio-lista">
          {positivas.map((p) => <li key={p.href}><Link href={p.href}><span className="painel-inicio-icone"><Icone chave={p.icone} /></span><span>{p.rotulo}</span><strong className={p.critica ? 'status-pendencia' : 'status-andamento'}>{p.valor}</strong><span aria-hidden="true">›</span></Link></li>)}
        </ul> : !erro && <p className="painel-inicio-vazio"><Icone chave="confirmar" /> Nenhuma pendência nestes controles.</p>}
      </section>}
      {agenda !== undefined && <section className="painel-inicio-bloco" aria-labelledby="inicio-agenda">
        <div className="painel-inicio-secao-topo"><h2 id="inicio-agenda"><Icone chave="calendario" /> Agenda</h2><Link href={`/admin/agenda?modo=lista&data=${hoje}`}>Ver agenda completa ›</Link></div>
        {agenda === null ? <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível consultar a agenda.</p> : <>
          <p className="painel-inicio-nota">Eventos registrados no sistema.</p>
          {[{ data: hoje, rotulo: 'Hoje' }, { data: somarDias(hoje, 1), rotulo: 'Amanhã' }].map(({ data, rotulo }) => {
            const compromissos = agenda.proximos.filter((c) => c.data === data);
            return <div key={data} className="painel-inicio-dia">
              <h3>{rotulo}</h3>
              {compromissos.length ? <ul>{compromissos.slice(0, 2).map((c, i) => <li key={`${c.data}-${c.titulo}-${i}`}>{c.titulo}</li>)}</ul> : <p>Nenhum evento no sistema.</p>}
              {compromissos.length > 2 && <Link href={`/admin/agenda?modo=lista&data=${data}`}>+ {compromissos.length - 2} compromisso(s)</Link>}
            </div>;
          })}
        </>}
      </section>}
    </div>}
    <section aria-labelledby="inicio-modulos">
      <h2 id="inicio-modulos" className="painel-inicio-titulo-secao">Módulos de trabalho</h2>
      {modulos.ativos.length ? <nav aria-labelledby="inicio-modulos"><ul className="painel-inicio-grade">
        {modulos.ativos.map((m) => <li key={m.id}><Link href={m.href} className="painel-inicio-cartao"><span className="painel-inicio-icone"><Icone chave={m.icone} /></span><strong>{m.rotulo}</strong><span aria-hidden="true">›</span></Link></li>)}
      </ul></nav> : <p className="painel-inicio-vazio">Nenhum módulo de trabalho disponível para esta conta.</p>}
    </section>
    {modulos.previstos.length > 0 && <details className="painel-inicio-outros">
      <summary>Outros setores <span>{modulos.previstos.length}</span></summary>
      <ul>{modulos.previstos.map((m) => <li key={m.id}>{m.nome} <small>{ROTULO_ESTADO[m.estado]}</small></li>)}</ul>
    </details>}
  </div>;
}
