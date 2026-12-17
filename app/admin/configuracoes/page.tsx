import { TEXTO_REGRA_FALTAS } from '@/src/servicos/food_truck_faltas';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { enviarRegulamentoAcao } from './regulamento-acoes';
import { trocarMarcaAcao } from './marca-acoes';
import { FormularioMarca } from '@/src/site/formulario-marca';
import { exigirAdministracao } from '@/src/site/sessao';
import { matrizDeControle, PERFIL_GESTOR } from '@/src/identidade/controle_perfis';
import { salvarPerfisAcao } from './perfis-acoes';
import { FormularioControlePerfis } from './formulario-controle-perfis';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const dynamic = 'force-dynamic';

/** Configurações do sistema (só o gestor). Novas opções entram aqui. */
const ITENS_SISTEMA: { titulo: string; texto: string }[] = [
  { titulo: 'Agenda', texto: 'Calendários Associação, Restaurante e Food Truck. Só o gestor escolhe o calendário ao cadastrar.' },
  { titulo: 'Food Truck', texto: `Cancelamento até as 16h do dia; falta automática para quem não cancela nem confirma. ${TEXTO_REGRA_FALTAS}` },
];
export const metadata = { title: 'Configurações · Golden Park Ecolazer Residence' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('usuarios.gerenciar') && !permissoes.has('unidades.dados') && !permissoes.has('conteudo.ver') && !permissoes.has('regulamentos.gerenciar')) {
    return <p role="alert">Sua conta não tem permissão para as configurações.</p>;
  }
  const regFoodTruck = permissoes.has('regulamentos.gerenciar') ? await infoRegulamento(obterPool(), ctx.organizacaoId, 'food_truck') : null;
  const podeUnidades = permissoes.has('unidades.dados');
  const podeSite = permissoes.has('conteudo.ver');
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Configurações</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {podeUnidades && (
        <section className="perfis-bloco" aria-labelledby="cfg-unidades">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M3 21V8l9-5 9 5v13" /><path d="M9 21v-6h6v6" /></svg>
            <span id="cfg-unidades">Unidades</span>
          </header>
          <div className="perfis-conteudo">
            <p><a href="/admin/unidades">Base de dados das unidades</a>: cadastro, vínculos e importação.</p>
          </div>
        </section>
      )}
      {permissoes.has('regulamentos.gerenciar') && (
        <section className="perfis-bloco" aria-labelledby="cfg-regulamentos">
              <header className="perfis-faixa"><span id="cfg-regulamentos">Regulamentos (PDF)</span></header>
              <div className="perfis-conteudo">
                <p>
                  <strong>Food Truck:</strong>{' '}
                  {regFoodTruck ? <BotaoVisualizarDocumento className="dv-link" doc={{ url: '/portal/regulamento/food_truck?modo=visualizar', urlDownload: '/portal/regulamento/food_truck', nome: 'Regulamento do Food Truck', categoria: 'Regulamentos', vigente: true, permitirImpressao: true }}>{regFoodTruck.arquivoNome}</BotaoVisualizarDocumento> : 'nenhum enviado'}
                  {regFoodTruck && <small> · atualizado em {regFoodTruck.atualizadoEm}</small>}
                </p>
                <form action={enviarRegulamentoAcao}>
                  <input type="hidden" name="chave" value="food_truck" />
                  <p><label>Enviar novo PDF (até 5 MB)<br /><input name="arquivo" type="file" accept="application/pdf" required /></label></p>
                  <p><small>Ao trocar o PDF, todos os fornecedores precisam aceitar a nova versão antes de novos agendamentos.</small></p>
                  <button className="botao" type="submit">Enviar regulamento</button>
                </form>
              </div>
        </section>
      )}
      {permissoes.has('sistema.configurar') && (
        <section className="perfis-bloco" aria-labelledby="cfg-sistema">
          <header className="perfis-faixa">
            <svg {...ICONE}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
            <span id="cfg-sistema">Sistema (gestor)</span>
          </header>
          <div className="perfis-conteudo">
          <section className="perfis-bloco" aria-labelledby="cfg-seguranca">
            <header className="perfis-faixa">
              <svg {...ICONE}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
              <span id="cfg-seguranca">Segurança</span>
            </header>
            <div className="perfis-conteudo">
              <p><a href="/admin/mfa">Autenticação em dois fatores (MFA)</a>: código do aplicativo autenticador para acessar a administração.</p>
            </div>
          </section>
            {podeSite && (
              <section className="perfis-bloco" aria-labelledby="cfg-site">
                <header className="perfis-faixa"><span id="cfg-site">Conteúdo do site</span></header>
                <div className="perfis-conteudo">
                  <p><a href="/admin/conteudo">Abrir o conteúdo do site</a>: textos, fotos e contatos do site público.</p>
                </div>
              </section>
            )}
            <section className="perfis-bloco" aria-labelledby="cfg-prazos">
              <header className="perfis-faixa"><span id="cfg-prazos">Prazos das solicitações</span></header>
              <div className="perfis-conteudo">
                <p><a href="/admin/prazos">Prazos de atendimento</a>: dias para cada tipo de solicitação, usados na fila do painel administrativo.</p>
              </div>
            </section>
            <section className="perfis-bloco" aria-labelledby="cfg-agenda">
              <header className="perfis-faixa"><span id="cfg-agenda">Agenda Oficial</span></header>
              <div className="perfis-conteudo">
                <p><a href="/admin/agenda-oficial">Identidade visual dos eventos</a>: cor de cada tipo de evento publicado no Google Agenda.</p>
              </div>
            </section>
            <section className="perfis-bloco" aria-labelledby="cfg-marca">
              <header className="perfis-faixa"><span id="cfg-marca">Logomarca e cores</span></header>
              <div className="perfis-conteudo">
                <p><small>Ao trocar a logomarca, as cores do sistema seguem as cores dela.</small></p>
                <FormularioMarca acao={trocarMarcaAcao} />
              </div>
            </section>
            <ul className="perfis-lista">
              {ITENS_SISTEMA.map((i) => (
                <li key={i.titulo} className="ft-linha"><span className="ft-linha-texto"><strong>{i.titulo}</strong>: {i.texto}</span></li>
              ))}
            </ul>
            <section className="perfis-bloco" aria-labelledby="cfg-perfis">
              <header className="perfis-faixa"><span id="cfg-perfis">Painel de controle por perfil</span></header>
              <div className="perfis-conteudo">
                <p><small>Ligue ou desligue, para cada perfil, as áreas do sistema. O perfil do gestor do sistema sempre tem acesso a tudo.</small></p>
                <FormularioControlePerfis matriz={await matrizDeControle(obterPool(), ctx)} />
              </div>
            </section>
          </div>
        </section>
      )}
    </div>
  );
}
