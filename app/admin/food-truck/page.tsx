import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFichasAdmin, visitasMarcadasAdmin, visitasParaFaltaAdmin } from '@/src/servicos/food_truck_admin';
import { cancelarVisitaAdminAcao, marcarFaltaAdminAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Food Truck · Administração' };

const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre' };
const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const visitas = await visitasMarcadasAdmin(pool, ctx, hoje);
  const confirmadasPassadas = await visitasParaFaltaAdmin(pool, ctx, hoje);
  const fichas = await listarFichasAdmin(pool, ctx);
  const podeDocumento = permissoes.has('food_truck.documentos');

  return (
    <div className="perfis-tela ft-compacto ft-campos">
      <div className="perfis-titulo">
        <h1>Food Truck</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
      </div>
      <p><a href="/admin/food-truck/fila">Fila de espera e parametrização</a></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="faltas-adm">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M12 9v4M12 17h.01" /><circle cx="12" cy="12" r="9" /></svg>
          <span id="faltas-adm">Confirmadas que não compareceram</span>
        </header>
        {confirmadasPassadas.length === 0 && <p className="perfis-vazio">Nenhuma visita confirmada pendente de falta.</p>}
        <ul className="perfis-lista">
          {confirmadasPassadas.map((v) => (
            <li key={v.id} className="ft-linha">
              <span className="ft-linha-texto">{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} · {v.nome} · {ROTULO[v.categoria]}</span>
              <form action={marcarFaltaAdminAcao}>
                <input type="hidden" name="id" value={v.id} />
                <button className="botao botao-perigo" type="submit">Marcar falta</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="visitas-adm">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18" /></svg>
          <span id="visitas-adm">Visitas marcadas</span>
        </header>
        {visitas.length === 0 && <p className="perfis-vazio">Nenhuma visita marcada a partir de hoje.</p>}
        <ul className="perfis-lista">
          {visitas.map((v) => (
            <li key={v.id} className="ft-linha">
              <span className="ft-linha-texto">
                <strong>{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong> · {v.nome} · {ROTULO[v.categoria]}
              </span>
              <form action={cancelarVisitaAdminAcao}>
                <input type="hidden" name="id" value={v.id} />
                <button className="botao botao-perigo" type="submit">Cancelar</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="fichas-adm">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
          <span id="fichas-adm">Food trucks cadastrados</span>
        </header>
        {fichas.length === 0 && <p className="perfis-vazio">Nenhum Food Truck cadastrado.</p>}
        <ul className="perfis-lista">
          {fichas.map((f) => (
            <li key={f.usuarioId} className="ft-linha">
              <span className="ft-linha-texto">
                <strong>{f.nome}</strong> · {ROTULO[f.tipoComida]} · {f.responsavelNome} · {f.whatsapp} · placa {f.placa}
              </span>
              {podeDocumento && f.temDocumento && (
                <a className="botao" href={`/admin/food-truck/documento/${f.usuarioId}`}>Documento</a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
