import { dataValida } from '../painel/datas';

/** O primeiro acesso mostra hoje; outros meses ficam sem seleção até o fornecedor escolher um dia. */
export function selecionarDataAgendaFornecedor(hoje: string, mesParam?: string, dataParam?: string) {
  const data = dataValida(dataParam);
  const dataFutura = data && data >= hoje ? data : null;
  // Links de ações e e-mails podem trazer apenas a data: o calendário deve exibir o mês correspondente.
  const mesPedido = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : null;
  const mesExibido = dataFutura?.slice(0, 7) ?? mesPedido ?? hoje.slice(0, 7);
  const [ano, mes] = mesExibido.split('-').map(Number);
  const dataSelecionada = dataFutura ?? (dataParam === undefined && mesExibido === hoje.slice(0, 7) ? hoje : null);
  return { ano, mes, dataSelecionada };
}
