import { beforeAll, describe, expect, it } from 'vitest';
import { bancos, novaOrganizacao } from './apoio';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { carregarCaixa, definirAbertura, importarCaixa, type LinhaImportada } from '../src/financeiro/caixa-servico';
import type { Contexto } from '../src/autorizacao/permissoes';

/** Importação do caixa: o que não duplica, o que é recusado e quem pode ver. */

let ctx: Contexto;
let deFora: Contexto;

const linha = (
  data: string,
  { debito = 0, credito = 0, situacao = 'movimento', numero = '1', nota = '' }: Partial<
    Pick<LinhaImportada, 'debito' | 'credito' | 'situacao' | 'numero' | 'nota'>
  > = {},
): LinhaImportada => ({
  data, situacao, debito, credito, numero,
  contaContabil: '1000', contaPlano: '14', historico: 'Pagamento de teste',
  nota, parcela: '',
});

beforeAll(async () => {
  const org = await novaOrganizacao();
  const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
  await criarLicenca(bancos.plataforma, {
    organizacaoId: org.id, tipo: 'especial', modulos, validaDe: '2020-01-01',
  });
  for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
  ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const outra = await novaOrganizacao();
  deFora = { organizacaoId: org.id, usuarioId: outra.admin.id };
});

describe('importação', () => {
  it('grava o movimento e devolve quantos entraram', async () => {
    const r = await importarCaixa(bancos.app, ctx, [
      linha('2026-01-10', { credito: 500, numero: '1001' }),
      linha('2026-01-20', { debito: 300, numero: '1002' }),
    ]);
    expect(r).toEqual({ gravados: 2, repetidos: 0 });
  });

  it('reimportar as mesmas linhas não duplica', async () => {
    const mesmas = [linha('2026-02-05', { credito: 400, numero: '2001' })];
    await importarCaixa(bancos.app, ctx, mesmas);
    const r = await importarCaixa(bancos.app, ctx, mesmas);
    expect(r).toEqual({ gravados: 0, repetidos: 1 });
  });

  it('recusa lançamento com débito e crédito ao mesmo tempo', async () => {
    await expect(
      importarCaixa(bancos.app, ctx, [linha('2026-03-01', { debito: 10, credito: 10, numero: '3001' })]),
    ).rejects.toThrow('ao mesmo tempo');
  });

  it('recusa lançamento sem valor', async () => {
    await expect(
      importarCaixa(bancos.app, ctx, [linha('2026-03-02', { numero: '3002' })]),
    ).rejects.toThrow('não tem valor');
  });

  it('nada é gravado quando uma linha do lote é inválida', async () => {
    const antes = await carregarCaixa(bancos.app, ctx, { exercicio: 2026 });
    await expect(
      importarCaixa(bancos.app, ctx, [
        linha('2026-04-01', { debito: 100, numero: '4001' }),
        linha('2026-04-02', { numero: '4002' }),
      ]),
    ).rejects.toThrow();
    const depois = await carregarCaixa(bancos.app, ctx, { exercicio: 2026 });
    expect(depois?.saldoAtual).toBe(antes?.saldoAtual);
  });

  it('registra a importação na auditoria', async () => {
    await importarCaixa(bancos.app, ctx, [linha('2026-05-01', { debito: 70, numero: '5001' })]);
    const ev = await bancos.dono.query(
      `SELECT acao FROM auditoria.eventos WHERE acao = 'caixa_importado' AND organizacao_id = $1`,
      [ctx.organizacaoId],
    );
    expect(ev.rowCount).toBeGreaterThan(0);
  });
});

describe('leitura', () => {
  it('parte do saldo de abertura declarado', async () => {
    await definirAbertura(bancos.app, ctx, { contaContabil: '1000', exercicio: 2026, saldo: 1000 });
    const c = await carregarCaixa(bancos.app, ctx, { exercicio: 2026 });
    // 1000 de abertura + 500 + 400 de entradas - 300 - 70 de saídas.
    expect(c?.abertura).toBe(1000);
    expect(c?.saldoAtual).toBe(1530);
  });

  it('separa o que ainda não saiu do que já saiu', async () => {
    await importarCaixa(bancos.app, ctx, [
      linha('2026-06-10', { debito: 200, situacao: 'cheque', numero: '6001' }),
      linha('2026-06-11', { debito: 80, situacao: 'compromisso', numero: '6002' }),
    ]);
    const c = await carregarCaixa(bancos.app, ctx, { exercicio: 2026 });
    expect(c?.saldoAtual).toBe(1530);
    expect(c?.aPagar).toBe(280);
    expect(c?.saldoLivre).toBe(1250);
  });

  it('devolve nulo quando o exercício não tem movimento', async () => {
    expect(await carregarCaixa(bancos.app, ctx, { exercicio: 2019 })).toBeNull();
  });
});

describe('acesso', () => {
  it('quem não participa da organização não importa', async () => {
    await expect(
      importarCaixa(bancos.app, deFora, [linha('2026-07-01', { debito: 1, numero: '7001' })]),
    ).rejects.toThrow();
  });

  it('quem não participa da organização não lê', async () => {
    await expect(carregarCaixa(bancos.app, deFora, { exercicio: 2026 })).rejects.toThrow();
  });
});
