import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { infoRegulamento, regulamentoPendente } from '@/src/servicos/regulamentos';
import { emailDoUsuario } from '@/src/identidade/servico';
import { EditarFicha } from './editar-ficha';
import { EditorFotoPerfil } from '@/src/site/editor-foto-perfil';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { removerFotoPerfilAcao, salvarFotoPerfilAcao } from '@/app/meu-perfil/acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { AceiteRegulamento, FormularioFicha, ICONE, ROTULO } from '../componentes';
import { trocarSenhaAcao } from '../../../meu-perfil/acoes';
import { TIPOS_VEICULO, type FichaFoodTruck } from '@/src/servicos/food_truck_ficha';

function Linhas({ ficha, email }: { ficha: FichaFoodTruck; email: string | null }) {
  const linhas: Array<[string, string]> = [
    ['Nome do Food Truck', ficha.nome],
    ['E-mail', email || '—'],
    ['Tipo de comida', ROTULO[ficha.tipoComida as keyof typeof ROTULO] ?? ficha.tipoComida],
    ['O que vende', ficha.descricao],
    ['WhatsApp', ficha.whatsapp],
    ['Cardápio', ficha.cardapioUrl || '—'],
    ['Responsável', ficha.responsavelNome],
    ['CPF do responsável', ficha.cpfMascarado || `***.***.***-${ficha.cpfFinal}`],
    ['Endereço', ficha.endereco.split(' | ').join(', ')],
    ['Tipo de veículo', ficha.tipoVeiculo ? TIPOS_VEICULO[ficha.tipoVeiculo] : '—'],
    ['Marca e modelo', ficha.marcaVeiculo && ficha.modeloVeiculo ? `${ficha.marcaVeiculo} ${ficha.modeloVeiculo}` : '—'],
    ['Cor do veículo', ficha.corVeiculo || '—'],
    ['Placa do veículo', ficha.placa],
    ['Documento', ficha.documentoNome || 'não anexado'],
  ];
  return (
    <ul className="perfis-lista ficha-respostas">
      {linhas.map(([rotulo, valor]) => (
        <li className="perfis-linha" key={rotulo}>
          <span className="perfis-papel">{rotulo}</span>
          <span className="ficha-caixa">{valor}</span>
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
  const versaoPendente = ficha ? await regulamentoPendente(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId) : null;
  const regulamento = await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck');

  return (
    <div className="perfis-tela portal-tela ft-campos">
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {versaoPendente && <AceiteRegulamento versao={versaoPendente} />}
      {ficha ? (
        <section className="perfis-bloco portal-bloco" aria-labelledby="dados-ficha">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="dados-ficha">Ficha de cadastro</h2>
          </header>
          <div className="perfis-corpo">
            {ficha.situacaoCadastro === 'em_analise' && <p className="perfis-aviso" role="status">Seu cadastro está em análise pela Administração. Você poderá agendar visitas assim que ele for aprovado.</p>}
            {ficha.situacaoCadastro === 'correcao' && (
              <div className="perfis-aviso perfis-aviso-erro" role="alert">
                <p><strong>A Administração pediu correções no seu cadastro:</strong></p>
                {ficha.motivoCorrecao && <p>{ficha.motivoCorrecao}</p>}
                <p>Use “Editar dados” para corrigir. Depois de salvar, o cadastro volta para análise.</p>
              </div>
            )}
            <EditorFotoPerfil fotoUrl={await urlFotoPerfil(pool, sessao.ctx.usuarioId).catch(() => null)} iniciais={ficha.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?'} voltar="/portal/food-truck/ficha" salvar={salvarFotoPerfilAcao} remover={removerFotoPerfilAcao} />
            <Linhas ficha={ficha} email={await emailDoUsuario(pool, sessao.ctx.usuarioId).catch(() => null)} />
            {regulamento && (
              <p className="ft-ficha-regulamento">
                <BotaoVisualizarDocumento className="dv-link" doc={{ url: '/portal/regulamento/food_truck?modo=visualizar', urlDownload: '/portal/regulamento/food_truck', nome: 'Regulamento do Food Truck', categoria: 'Regulamentos', vigente: true, permitirImpressao: true }}>Consultar o Regulamento do Food Truck</BotaoVisualizarDocumento>
              </p>
            )}
            <p className="ft-ficha-regulamento"><a href="/meu-perfil?pessoal=1">Senha e dados da conta</a></p>
            <EditarFicha>
              <FormularioFicha ficha={ficha} temRegulamento={Boolean(regulamento)} />
            </EditarFicha>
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
