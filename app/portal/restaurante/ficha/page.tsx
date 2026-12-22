import '../../food-truck/ficha/foto-food-truck.css';
import { notFound } from 'next/navigation';
import { EditorFotoPerfil } from '@/src/site/editor-foto-perfil';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { removerFotoPerfilAcao, salvarFotoPerfilAcao } from '@/app/meu-perfil/acoes';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFichaRestaurante, primeiroCadastroRestaurante } from '@/src/servicos/restaurante';
import { salvarFichaRestauranteAcao } from '../acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha ficha · Restaurante · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; editar?: string }> }) {
  const { ok, erro, editar } = await searchParams;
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
  const nome = ficha?.nomeFantasia || await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  const cadastroDesde = ficha ? await primeiroCadastroRestaurante(pool, sessao.ctx) : null;
  const editando = !ficha || editar === '1' || Boolean(erro && editar !== '0');
  const fotoUrl = await urlFotoPerfil(pool, sessao.ctx.usuarioId).catch(() => null);
  const linhas: Array<[string, string, 'curto'?]> = ficha ? [
    ['Nome fantasia', ficha.nomeFantasia],
    ['Razão social', ficha.razaoSocial],
    ['CNPJ', ficha.cnpj, 'curto'],
    ['Responsável', ficha.responsavelNome, 'curto'],
    ['Telefone', ficha.telefone ?? '—', 'curto'],
    ['WhatsApp', ficha.whatsapp, 'curto'],
    ['E-mail', ficha.email ?? '—'],
    ['Horário de funcionamento', ficha.horarioFuncionamento ?? '—'],
  ] : [];

  const formulario = (
    <form id="form-ficha" action={salvarFichaRestauranteAcao} className="perfis-form gp-formulario">
      <fieldset className="ft-quadro-campos">
        <legend>Dados do restaurante</legend>
        <label className="perfis-campo ft-c6"><span className="perfis-campo-rotulo">Nome fantasia</span><input name="nomeFantasia" required maxLength={200} defaultValue={ficha?.nomeFantasia} /></label>
              <label className="perfis-campo ft-c6"><span className="perfis-campo-rotulo">Razão social</span><input name="razaoSocial" required maxLength={200} defaultValue={ficha?.razaoSocial} /></label>
              <label className="perfis-campo ft-q2"><span className="perfis-campo-rotulo">CNPJ (só números)</span><input name="cnpj" required inputMode="numeric" maxLength={18} defaultValue={ficha?.cnpj} /></label>
              <label className="perfis-campo ft-q2"><span className="perfis-campo-rotulo">Responsável</span><input name="responsavelNome" required maxLength={200} defaultValue={ficha?.responsavelNome} /></label>
              <label className="perfis-campo ft-q2"><span className="perfis-campo-rotulo">Telefone (opcional, com DDD)</span><input name="telefone" type="tel" maxLength={20} defaultValue={ficha?.telefone ?? ''} /></label>
              <label className="perfis-campo ft-q2"><span className="perfis-campo-rotulo">WhatsApp com DDD (só números)</span><input name="whatsapp" type="tel" required maxLength={20} defaultValue={ficha?.whatsapp} /></label>
              <label className="perfis-campo ft-c6"><span className="perfis-campo-rotulo">E-mail (opcional)</span><input name="email" type="email" maxLength={200} defaultValue={ficha?.email ?? ''} /></label>
              <label className="perfis-campo ft-c6"><span className="perfis-campo-rotulo">Horário de funcionamento (opcional)</span><input name="horarioFuncionamento" maxLength={300} defaultValue={ficha?.horarioFuncionamento ?? ''} /></label>
      </fieldset>
      <div className="ft-editar-acoes rest-ficha-acoes">
        <button className="ft-acao-btn ft-acao-azul" type="submit">{ficha ? 'Salvar' : 'Salvar cadastro'}</button>
        {ficha && <a className="ft-acao-btn ft-acao-vermelho" href="/portal/restaurante/ficha">Cancelar</a>}
      </div>
    </form>
  );
  return (
    <div className="perfis-tela portal-tela ft-campos ft-ficha-compacta rest-ficha">
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco portal-bloco" aria-labelledby="dados-restaurante">
        <header className="perfis-faixa">
          <h2 id="dados-restaurante">Ficha de cadastro</h2>
        </header>
        <div className="perfis-corpo">
          <div className="rest-ficha-identificacao">
            <div className="ft-ficha-identificacao">
              <EditorFotoPerfil modoFoodTruck rotuloImagem="Foto de perfil do restaurante" fotoUrl={fotoUrl} iniciais={nome.split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]!.toUpperCase()).join('') || '?'} voltar="/portal/restaurante/ficha" salvar={salvarFotoPerfilAcao} remover={removerFotoPerfilAcao} />
              <p className="ft-cadastro-desde"><span>Cadastro desde: </span>{cadastroDesde ? <time dateTime={cadastroDesde}>{cadastroDesde.split('-').reverse().join('/')}</time> : <span>{ficha ? 'Data não registrada' : 'Cadastro pendente'}</span>}</p>
            </div>
            <strong className="rest-ficha-nome">{nome}</strong>
          </div>
          {editando ? formulario : <div className="ft-ficha-editar">
            <ul className="perfis-lista ficha-respostas ficha-respostas-pareadas">
              {linhas.map(([rotulo,valor,tamanho])=><li className={`perfis-linha${tamanho==='curto'?' ficha-resposta-curta':''}`} key={rotulo}><span className="perfis-papel">{rotulo}</span><span className="ficha-caixa">{valor}</span></li>)}
            </ul>
            <div className="ft-editar-acoes rest-ficha-acoes">
              <a className="ft-acao-btn ft-acao-ouro" href="/portal/restaurante/ficha?editar=1">Editar dados</a>
            </div>
          </div>}
        </div>
      </section>
    </div>
  );
}
