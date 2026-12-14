import { notFound, redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { CATEGORIAS_RESTAURANTE, lerFichaRestaurante } from '@/src/servicos/restaurante';
import { salvarEventoAcao } from '../acoes';
import { MenuRestaurante } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Novo evento · Restaurante · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'restaurante.gerenciar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao módulo Restaurante.</p>;
    throw e;
  }
  const ficha = await lerFichaRestaurante(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  if (!ficha) redirect('/portal/restaurante/ficha');

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Novo evento</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <MenuRestaurante ativo="novo" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco portal-bloco" aria-labelledby="dados-evento">
        <header className="perfis-faixa">
          <h2 id="dados-evento">Informações do evento</h2>
        </header>
        <div className="perfis-corpo">
          <form action={salvarEventoAcao} className="perfis-form">
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Título do evento</span><input name="titulo" required maxLength={200} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Categoria</span>
              <select name="categoria" required defaultValue="musica_ao_vivo">
                {(Object.keys(CATEGORIAS_RESTAURANTE) as Array<keyof typeof CATEGORIAS_RESTAURANTE>).map((k) => (
                  <option key={k} value={k}>{CATEGORIAS_RESTAURANTE[k]}</option>
                ))}
              </select>
            </label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Descrição</span><input name="descricao" maxLength={1000} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Data</span><input name="data" type="date" required /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Horário de início</span><input name="horaInicio" type="time" required /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Horário de término</span><input name="horaFim" type="time" required /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Local</span><input name="localEvento" maxLength={200} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Atração musical (opcional)</span><input name="atracao" maxLength={200} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Cardápio especial (opcional)</span><input name="cardapio" maxLength={1000} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Valor por pessoa (opcional)</span><input name="valorPessoa" inputMode="decimal" placeholder="0,00" /></label>
            <label className="ft-aceite-linha"><input type="checkbox" name="precisaReserva" /><span>Este evento exige reserva</span></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Contato para reservas (opcional)</span><input name="contatoReserva" maxLength={100} /></label>
            <label className="perfis-campo"><span className="perfis-campo-rotulo">Observações (opcional)</span><input name="observacoes" maxLength={1000} /></label>
            <button className="perfis-cadastrar" type="submit">Salvar rascunho</button>
          </form>
        </div>
      </section>
    </div>
  );
}
