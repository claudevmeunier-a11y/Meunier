import { InputSenha } from '@/src/site/input-senha';
import './foto-food-truck.css';
import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { primeiroAgendamentoFornecedor } from '@/src/servicos/food_truck';
import { infoRegulamento, regulamentoPendente } from '@/src/servicos/regulamentos';
import { emailDoUsuario } from '@/src/identidade/servico';
import { EditarFicha } from './editar-ficha';
import { formatarTelefone } from '@/src/site/telefone';
import { EditorFotoPerfil } from '@/src/site/editor-foto-perfil';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { removerFotoPerfilAcao, salvarFotoPerfilAcao } from '@/app/meu-perfil/acoes';
import { AceiteRegulamento, FormularioFicha, ICONE, ROTULO } from '../componentes';
import { trocarSenhaAcao, trocarEmailAcao } from '../../../meu-perfil/acoes';
import { parametrosFoodTruck } from '@/src/servicos/food_truck_parametros';
import { TIPOS_VEICULO, rotulosTiposAlimento, FORMAS_PAGAMENTO, horarioPadraoFornecedor, type FichaFoodTruck } from '@/src/servicos/food_truck_ficha';

function Linhas({ ficha, email, horario }: { ficha: FichaFoodTruck; email: string | null; horario: { inicio: string; fim: string } }) {
  // Pares curtos ocupam a mesma linha. Respostas longas conservam a largura total.
  const linhas: Array<[string, string, 'curto'?]> = [
    ['Nome do Food Truck', ficha.nome],
    ['E-mail', email || '—'],
    ['Categoria', ROTULO[ficha.tipoComida as keyof typeof ROTULO] ?? ficha.tipoComida, 'curto'],
    ['Número de telefone (WhatsApp)', formatarTelefone(ficha.whatsapp), 'curto'],
    ['Tipos de comida', rotulosTiposAlimento(ficha.tiposAlimento)],
    ['Cardápio', ficha.cardapioUrl || '—'],
    ['Responsável', ficha.responsavelNome, 'curto'],
    ['CPF do responsável', ficha.cpfMascarado || `***.***.***-${ficha.cpfFinal}`, 'curto'],
    ['Endereço', ficha.endereco.split(' | ').join(', ')],
    ['Tipo de veículo', ficha.tipoVeiculo ? TIPOS_VEICULO[ficha.tipoVeiculo] : '—', 'curto'],
    ['Marca e modelo', ficha.marcaVeiculo && ficha.modeloVeiculo ? `${ficha.marcaVeiculo} ${ficha.modeloVeiculo}` : '—', 'curto'],
    ['Cor do veículo', ficha.corVeiculo || '—', 'curto'],
    ['Placa do veículo', ficha.placa, 'curto'],
    ['Documento', ficha.documentoNome || 'não anexado'],
    ['Início do atendimento', horario.inicio, 'curto'],
    ['Término do atendimento', horario.fim, 'curto'],
    ['Instagram', ficha.comercial.instagram ? '@' + ficha.comercial.instagram : '—', 'curto'],
    ['Autoriza divulgar WhatsApp na agenda', ficha.comercial.whatsappDivulgacao ? 'Sim' : 'Não', 'curto'],
    ['Formas de pagamento', ficha.comercial.formasPagamento.map((v) => FORMAS_PAGAMENTO[v as keyof typeof FORMAS_PAGAMENTO]).filter(Boolean).join(', ') || '—'],
  ];
  return (
    <ul className="perfis-lista ficha-respostas ficha-respostas-pareadas">
      {linhas.map(([rotulo, valor, tamanho]) => (
        <li className={`perfis-linha${tamanho === 'curto' ? ' ficha-resposta-curta' : ''}`} key={rotulo}>
          <span className="perfis-papel">{rotulo}</span>
          <span className="ficha-caixa">{valor}</span>
        </li>
      ))}
    </ul>
  );
}

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Meu perfil · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  // Sem sessão (ex.: link do e-mail aberto no celular): vai para o login e volta para esta tela.
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/ficha');
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const cadastroDesde = ficha ? await primeiroAgendamentoFornecedor(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId) : null;
  const versaoPendente = ficha ? await regulamentoPendente(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId) : null;
  const regulamento = await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck');
  const faixa = await parametrosFoodTruck(pool, sessao.ctx.organizacaoId);
  const email = await emailDoUsuario(pool, sessao.ctx.usuarioId).catch(() => null);
  const horario = ficha?.horario ?? horarioPadraoFornecedor(faixa);

  return (
    <div className="perfis-tela portal-tela ft-campos ft-ficha-compacta">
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
            <div className="ft-ficha-identificacao">
              <EditorFotoPerfil modoFoodTruck fotoUrl={await urlFotoPerfil(pool, sessao.ctx.usuarioId).catch(() => null)} iniciais={ficha.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?'} voltar="/portal/food-truck/ficha" salvar={salvarFotoPerfilAcao} remover={removerFotoPerfilAcao} />
              <p className="ft-cadastro-desde">
                <span>Cadastro desde: </span>
                {cadastroDesde ? <time dateTime={cadastroDesde}>{cadastroDesde.split('-').reverse().join('/')}</time> : <span>Sem agendamentos</span>}
              </p>
            </div>
            <EditarFicha leitura={<Linhas ficha={ficha} email={email} horario={horario} />} senha={<div className="ft-senha-quadro">
                <h3 className="ft-senha-titulo">Trocar senha</h3>
                <form action={trocarSenhaAcao} className="gp-formulario ft-senha-form">
                  <label>Senha atual<InputSenha name="senhaAtual" required autoComplete="current-password" /></label>
                  <label>Nova senha (mínimo 6 caracteres, com letras e números)<InputSenha name="novaSenha" required minLength={6} autoComplete="new-password" /></label>
                  <label>Repita a nova senha<InputSenha name="confirmacao" required minLength={6} autoComplete="new-password" /></label>
                  <div className="acao-com-nota">
                    <button className="ft-acao-btn ft-acao-verde" type="submit">Trocar senha</button>
                    <small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small>
                  </div>
                </form>
              </div>} email={<div className="ft-senha-quadro">
                <h3 className="ft-senha-titulo">Trocar e-mail de acesso</h3>
                <form action={trocarEmailAcao} className="gp-formulario ft-senha-form">
                  <input type="hidden" name="voltar" value="/portal/food-truck/ficha" />
                  <label>Novo e-mail<input name="novoEmail" type="email" required maxLength={200} autoComplete="email" /></label>
                  <label>Repita o novo e-mail<input name="confirmacaoEmail" type="email" required maxLength={200} autoComplete="off" /></label>
                  <label>Senha atual<InputSenha name="senhaAtual" required autoComplete="current-password" /></label>
                  <div className="acao-com-nota">
                    <button className="ft-acao-btn ft-acao-verde" type="submit">Trocar e-mail</button>
                    <small>O novo e-mail passa a ser o seu login. Você sai de todos os dispositivos e o e-mail anterior recebe um aviso.</small>
                  </div>
                </form>
              </div>}>
              <FormularioFicha ficha={ficha} temRegulamento={Boolean(regulamento)} faixa={faixa} email={email} />
            </EditarFicha>
          </div>
        </section>
      ) : null}
      {!ficha && (
        <section className="perfis-bloco portal-bloco" aria-labelledby="dados-ficha">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="dados-ficha">Cadastro do Food Truck</h2>
          </header>
          <div className="perfis-corpo">
            <FormularioFicha temRegulamento={Boolean(regulamento)} faixa={faixa} email={email} />
          </div>
        </section>
      )}
    </div>
  );
}
