import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { FormularioFicha, ICONE, ROTULO } from '../componentes';
import { trocarSenhaAcao } from '../../../meu-perfil/acoes';
import { TIPOS_VEICULO, type FichaFoodTruck } from '@/src/servicos/food_truck_ficha';

const LAPIS = (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z" /><path d="M14 6l3 3" /></svg>
);

function Linhas({ ficha }: { ficha: FichaFoodTruck }) {
  const linhas: Array<[string, string]> = [
    ['Nome do Food Truck', ficha.nome],
    ['Tipo de comida', ROTULO[ficha.tipoComida as keyof typeof ROTULO] ?? ficha.tipoComida],
    ['O que vende', ficha.descricao],
    ['WhatsApp', ficha.whatsapp],
    ['Cardápio', ficha.cardapioUrl || '—'],
    ['Responsável', ficha.responsavelNome],
    ['CPF do responsável', `terminado em ${ficha.cpfFinal}`],
    ['Endereço', ficha.endereco.split(' | ').join(', ')],
    ['Tipo de veículo', ficha.tipoVeiculo ? TIPOS_VEICULO[ficha.tipoVeiculo] : '—'],
    ['Marca e modelo', ficha.marcaVeiculo && ficha.modeloVeiculo ? `${ficha.marcaVeiculo} ${ficha.modeloVeiculo}` : '—'],
    ['Placa do veículo', ficha.placa],
    ['Documento', ficha.documentoNome || 'não anexado'],
  ];
  return (
    <ul className="ft-ficha-linhas">
      {linhas.map(([rotulo, valor]) => (
        <li className="ft-ficha-linha" key={rotulo}>
          <span className="ft-ficha-rotulo">{rotulo}</span>
          <span className="ft-ficha-valor">{valor}</span>
        </li>
      ))}
    </ul>
  );
}

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha ficha · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Minha ficha</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <p><a className="botao" href="/meu-perfil?pessoal=1">Dados da conta</a></p>
      {ficha ? (
        <section className="perfis-bloco portal-bloco" aria-labelledby="dados-ficha">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="dados-ficha">Dados do Food Truck</h2>
          </header>
          <div className="perfis-corpo">
            <Linhas ficha={ficha} />
            <details className="ft-ficha-editar">
              <summary>
                <span>Editar dados</span>
                {LAPIS}
              </summary>
              <FormularioFicha ficha={ficha} temRegulamento={Boolean(await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck'))} />
            </details>
          </div>
        </section>
      ) : (
        <section className="perfis-bloco portal-bloco" aria-labelledby="dados-ficha">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="dados-ficha">Cadastro do Food Truck</h2>
          </header>
          <div className="perfis-corpo">
            <FormularioFicha temRegulamento={Boolean(await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck'))} />
          </div>
        </section>
      )}
      <section className="perfis-bloco portal-bloco" aria-labelledby="seguranca-ficha">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          <h2 id="seguranca-ficha">Alterar senha</h2>
        </header>
        <div className="perfis-corpo">
          <form action={trocarSenhaAcao} className="gp-formulario">
            <label>Senha atual<input name="senhaAtual" type="password" required autoComplete="current-password" /></label>
            <label>Nova senha (mínimo 8 caracteres)<input name="novaSenha" type="password" required minLength={8} autoComplete="new-password" /></label>
            <label>Repita a nova senha<input name="confirmacao" type="password" required minLength={8} autoComplete="new-password" /></label>
            <small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small>
            <button className="perfis-cadastrar" type="submit">Trocar senha</button>
          </form>
        </div>
      </section>
    </div>
  );
}
