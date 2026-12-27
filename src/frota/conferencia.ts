import { ErroValidacao } from '../nucleo/erros';
import type { LancamentoImportado } from './drivvo';

// Os campos do CSV não incluem um ID estável. Compare os campos armazenados, nas escalas do banco,
// e a quantidade de ocorrências: é possível existirem dois lançamentos legítimos iguais no mesmo dia.
// PostgreSQL arredonda numeric na escala da coluna. Use dígitos decimais, não o produto de floats
// (por exemplo, 10.075 * 100 pode ficar abaixo de 1007.5 no JavaScript).
function escala(n: number, casas: number): string {
  const [mantissa, expoente = '0'] = n.toString().split('e');
  const [inteira, fracao = ''] = mantissa.split('.');
  const digitos = BigInt(inteira + fracao);
  const deslocamento = Number(expoente) + casas - fracao.length;
  if (deslocamento >= 0) return (digitos * 10n ** BigInt(deslocamento)).toString();
  const divisor = 10n ** BigInt(-deslocamento);
  return ((digitos + divisor / 2n) / divisor).toString();
}

const chave = (l: LancamentoImportado) => JSON.stringify([
  l.tipo, l.data, escala(l.medicao, 1),
  escala(l.valor, 2), l.parcelas, l.primeiraParcela, l.descricao,
]);

export function novosLancamentos(existentes: LancamentoImportado[], recebidos: LancamentoImportado[], nome: string): LancamentoImportado[] {
  const faltantes = new Map<string, number>();
  for (const l of existentes) {
    const k = chave(l);
    faltantes.set(k, (faltantes.get(k) ?? 0) + 1);
  }
  const novos: LancamentoImportado[] = [];
  for (const l of recebidos) {
    const k = chave(l);
    const n = faltantes.get(k) ?? 0;
    if (n > 0) faltantes.set(k, n - 1);
    else novos.push(l);
  }
  const ausentes = [...faltantes.values()].reduce((total, n) => total + n, 0);
  if (ausentes) throw new ErroValidacao(`${nome}: ${ausentes} lançamento(s) anterior(es) ausente(s) ou divergente(s). Nenhum dado alterado. Exporte todo o histórico, sem filtro de datas. Se houve correção no Drivvo, confira a divergência com a administração.`);
  return novos;
}
