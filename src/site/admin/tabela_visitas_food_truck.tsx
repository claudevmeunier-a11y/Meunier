import Link from 'next/link';
import type { VisitaAcompanhamento, SituacaoVisita } from '../../servicos/food_truck_visitas';
import { BotaoConfirmar } from '../botao-confirmar';
import { CATEGORIA_FT, dataBrFt, dataHoraBrFt } from './rotulos_food_truck';
import { marcarFaltaAdminAcao, registrarPresencaAdminAcao } from '@/app/admin/food-truck/acoes';

export const SITUACAO_ACOMPANHAMENTO: Record<SituacaoVisita, { rotulo: string; classe: string }> = {
  agendada: { rotulo: 'Agendada · aguardando confirmação', classe: 'status-info' },
  confirmada: { rotulo: 'Visita confirmada', classe: 'status-ok' },
  aguardando: { rotulo: 'Aguardando tratamento', classe: 'status-andamento' },
  realizada: { rotulo: 'Realizada', classe: 'status-ok' },
  falta: { rotulo: 'Falta registrada', classe: 'status-pendencia' },
  cancelada: { rotulo: 'Visita cancelada', classe: 'status-inicio' },
};

/** Tabela de visitas compartilhada por Comparecimento e Histórico. */
export function TabelaVisitasFoodTruck({ itens, retorno }: { itens: VisitaAcompanhamento[]; retorno: string }) {
  return (
    <div className="ft-tabela-rolagem">
      <table className="painel-tabela">
        <thead><tr><th scope="col">Data</th><th scope="col">Food Truck</th><th scope="col">Situação</th><th scope="col">Solicitada em</th><th scope="col"><span className="sr-only">Ação</span></th></tr></thead>
        <tbody>
          {itens.map((v) => (
            <tr key={v.id}>
              <td data-rotulo="Data"><Link href={`/admin/food-truck?mes=${v.data.slice(0, 7)}&data=${v.data}&visita=${v.id}#detalhe`}><strong>{dataBrFt(v.data)}</strong></Link><small>18h às 22h</small></td>
              <td data-rotulo="Food Truck"><Link href={`/admin/food-truck/fornecedores/${v.usuarioId}`}>{v.nome}</Link><small>{CATEGORIA_FT[v.categoria]}</small></td>
              <td data-rotulo="Situação">
                <span className={`status ft-situacao ${SITUACAO_ACOMPANHAMENTO[v.situacao].classe}`}>{SITUACAO_ACOMPANHAMENTO[v.situacao].rotulo}</span>
                {v.estadoEm && (v.situacao === 'falta' || v.situacao === 'cancelada') && <small>em {dataHoraBrFt(v.estadoEm)}</small>}
              </td>
              <td data-rotulo="Solicitada em">{dataHoraBrFt(v.solicitadoEm)}</td>
              <td>
                {v.situacao === 'aguardando' && (
                  <div className="ft-comparecimento-acoes">
                    <form action={registrarPresencaAdminAcao}>
                      <input type="hidden" name="id" value={v.id} />
                      <input type="hidden" name="retorno" value={retorno} />
                      <button type="submit" className="botao ft-btn-presenca">Confirmar presença</button>
                    </form>
                    <form action={marcarFaltaAdminAcao}>
                      <input type="hidden" name="id" value={v.id} />
                      <input type="hidden" name="retorno" value={retorno} />
                      <BotaoConfirmar className="botao botao-perigo" mensagem={`Registrar falta de ${v.nome} em ${dataBrFt(v.data)}? O fornecedor fica bloqueado; conforme as regras em Parametrização, as visitas do período podem ser canceladas.`}>Registrar falta</BotaoConfirmar>
                    </form>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
