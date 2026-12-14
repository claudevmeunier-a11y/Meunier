import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFichaRestaurante } from '@/src/servicos/restaurante';
import { salvarFichaRestauranteAcao } from '../acoes';
import { MenuRestaurante } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha ficha · Restaurante · Golden Park Ecolazer Residence' };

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
  const linhas: Array<[string, string]> = ficha ? [
    ['Nome fantasia', ficha.nomeFantasia],
    ['Razão social', ficha.razaoSocial],
    ['CNPJ', ficha.cnpj],
    ['Responsável', ficha.responsavelNome],
    ['Telefone', ficha.telefone ?? '—'],
    ['WhatsApp', ficha.whatsapp],
    ['E-mail', ficha.email ?? '—'],
    ['Horário de funcionamento', ficha.horarioFuncionamento ?? '—'],
  ] : [];

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Minha ficha</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <MenuRestaurante ativo="ficha" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco portal-bloco" aria-labelledby="dados-restaurante">
        <header className="perfis-faixa">
          <h2 id="dados-restaurante">{ficha ? 'Dados do restaurante' : 'Cadastro do restaurante'}</h2>
        </header>
        <div className="perfis-corpo">
          {ficha && (
            <ul className="ft-ficha-linhas">
              {linhas.map(([rotulo, valor]) => (
                <li className="ft-ficha-linha" key={rotulo}>
                  <span className="ft-ficha-rotulo">{rotulo}</span>
                  <span className="ft-ficha-valor">{valor}</span>
                </li>
              ))}
            </ul>
          )}
          <details className="ft-ficha-editar" open={!ficha}>
            <summary>
              <span>{ficha ? 'Editar dados' : 'Preencher cadastro'}</span>
            </summary>
            <form action={salvarFichaRestauranteAcao} className="perfis-form">
              <label className="perfis-campo"><span className="perfis-campo-rotulo">Nome fantasia</span><input name="nomeFantasia" required maxLength={200} defaultValue={ficha?.nomeFantasia} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">Razão social</span><input name="razaoSocial" required maxLength={200} defaultValue={ficha?.razaoSocial} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">CNPJ (só números)</span><input name="cnpj" required inputMode="numeric" maxLength={18} defaultValue={ficha?.cnpj} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">Responsável</span><input name="responsavelNome" required maxLength={200} defaultValue={ficha?.responsavelNome} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">Telefone (opcional, com DDD)</span><input name="telefone" type="tel" maxLength={20} defaultValue={ficha?.telefone ?? ''} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">WhatsApp com DDD (só números)</span><input name="whatsapp" type="tel" required maxLength={20} defaultValue={ficha?.whatsapp} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">E-mail (opcional)</span><input name="email" type="email" maxLength={200} defaultValue={ficha?.email ?? ''} /></label>
              <label className="perfis-campo"><span className="perfis-campo-rotulo">Horário de funcionamento (opcional)</span><input name="horarioFuncionamento" maxLength={300} defaultValue={ficha?.horarioFuncionamento ?? ''} /></label>
              <button className="perfis-cadastrar" type="submit">Salvar cadastro</button>
            </form>
          </details>
        </div>
      </section>
    </div>
  );
}
