import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { candidatosParaVinculo, pedidosAguardandoVinculo } from '@/src/servicos/food_truck_vinculo_cadastro';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { telefoneFt } from '@/src/site/admin/rotulos_food_truck';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { vincularAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Vincular cadastro · Food Truck · Administração' };

const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };

/** O que a ficha antiga carrega e que seria perdido se o pedido virasse um cadastro separado. */
function resumoHistorico(c: { visitasPassadas: number; visitasFuturas: number; vagasFixas: number }): string {
  const partes: string[] = [];
  if (c.visitasPassadas > 0) partes.push(`${c.visitasPassadas} ${c.visitasPassadas === 1 ? 'visita realizada' : 'visitas realizadas'}`);
  if (c.visitasFuturas > 0) partes.push(`${c.visitasFuturas} ${c.visitasFuturas === 1 ? 'visita futura' : 'visitas futuras'}`);
  if (c.vagasFixas > 0) partes.push(`${c.vagasFixas} ${c.vagasFixas === 1 ? 'vaga fixa' : 'vagas fixas'}`);
  return partes.length ? partes.join(' · ') : 'Sem histórico';
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const pedidos = await pedidosAguardandoVinculo(pool, ctx);
  const comCandidatos = await Promise.all(
    pedidos.map(async (p) => ({ pedido: p, candidatos: await candidatosParaVinculo(pool, ctx, p.usuarioId) })),
  );

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Vincular cadastro</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="vinculos" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <p className="ft-param-nota">
        Fornecedores cadastrados pelo grupo de WhatsApp ficaram sem o e-mail deles. Quando um deles escreve para o
        endereço do Food Truck, o sistema não o reconhece e abre uma conta nova, separada da ficha que tem o histórico,
        as visitas futuras e a vaga fixa. Aqui você aponta a ficha certa: o e-mail passa para ela, a conta nova é
        removida e o fornecedor recebe o link para criar a senha. Se o pedido for mesmo de um fornecedor novo, não
        vincule — basta analisar a ficha em Fornecedores.
      </p>

      {comCandidatos.length === 0 ? (
        <p className="perfis-vazio">Nenhum pedido aguardando vínculo.</p>
      ) : comCandidatos.map(({ pedido, candidatos }) => (
        <section className="painel-cartao" key={pedido.usuarioId} aria-labelledby={`pedido-${pedido.usuarioId}`}>
          <header className="painel-faixa">
            <h2 id={`pedido-${pedido.usuarioId}`}>{pedido.nome || 'Sem nome informado'}</h2>
            <span className="painel-faixa-acao">{pedido.criadoEm}</span>
          </header>
          <dl className="ft-central-dados">
            <div><dt>E-mail do pedido</dt><dd>{pedido.email}</dd></div>
            <div><dt>WhatsApp informado</dt><dd>{pedido.whatsapp ? telefoneFt(pedido.whatsapp) : 'Ainda não preencheu a ficha'}</dd></div>
          </dl>
          {candidatos.length === 0 ? (
            <p className="perfis-vazio">Nenhuma ficha com e-mail provisório para vincular.</p>
          ) : (
            <div className="ft-tabela-rolagem"><table className="painel-tabela">
              <thead><tr>
                <th scope="col">Ficha existente</th><th scope="col">WhatsApp</th><th scope="col">O que será preservado</th>
                <th scope="col"><span className="sr-only">Ação</span></th>
              </tr></thead>
              <tbody>
                {candidatos.map((c) => (
                  <tr key={c.usuarioId}>
                    <td data-rotulo="Ficha existente">
                      <strong>{c.nome}</strong>
                      <small>{c.tipoComida ? ROTULO[c.tipoComida] ?? c.tipoComida : 'Sem categoria'}</small>
                    </td>
                    <td data-rotulo="WhatsApp">
                      {c.whatsapp ? telefoneFt(c.whatsapp) : '—'}
                      {c.mesmoWhatsapp && <small>Mesmo WhatsApp do pedido</small>}
                    </td>
                    <td data-rotulo="O que será preservado">{resumoHistorico(c)}</td>
                    <td data-rotulo="Ação">
                      <form action={vincularAcao}>
                        <input type="hidden" name="novoUsuarioId" value={pedido.usuarioId} />
                        <input type="hidden" name="fichaUsuarioId" value={c.usuarioId} />
                        <BotaoConfirmar
                          className="botao"
                          mensagem={`O e-mail ${pedido.email} passa a responder pela ficha de ${c.nome}, que mantém ${resumoHistorico(c).toLowerCase()}. A conta aberta pelo pedido será removida e o fornecedor receberá o link para criar a senha. Esta ação não pode ser desfeita.`}
                        >Vincular</BotaoConfirmar>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      ))}
    </div>
  );
}
