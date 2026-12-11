import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

/**
 * Campos coletados por categoria. Só o necessário: qualquer outro campo enviado é descartado.
 * CPF, RG e data de nascimento não são coletados nesta versão (ver SEGURANCA.md).
 */
export const CAMPOS_FICHA = {
  responsavel: ['nome', 'telefone'],
  conjuge: ['nome'],
  dependente: ['nome', 'parentesco'],
  morador: ['nome', 'telefone', 'papel'],
  inquilino: ['nome', 'telefone'],
  contato_emergencia: ['nome', 'parentesco', 'telefone'],
  pet: ['nome', 'especie', 'raca', 'porte'],
  veiculo: ['placa', 'marca', 'modelo', 'cor'],
} as const;
export type CategoriaFicha = keyof typeof CAMPOS_FICHA;
const ROTULO_CATEGORIA: Record<CategoriaFicha, string> = {
  responsavel: 'Responsável', conjuge: 'Cônjuge', dependente: 'Dependente', morador: 'Morador', inquilino: 'Inquilino',
  contato_emergencia: 'Contato de emergência', pet: 'Pet', veiculo: 'Veículo',
};
export const CATEGORIAS_FICHA = Object.keys(CAMPOS_FICHA) as CategoriaFicha[];
export const ROTULOS_CATEGORIA = ROTULO_CATEGORIA;
const PORTES = ['pequeno', 'medio', 'grande'];
/** Papel do morador que, ao ser aceito, preenche a ficha da unidade. */
export const PAPEIS_MORADOR = ['responsavel', 'inquilino', 'dependente'] as const;
const PLACA = /^([A-Z]{3}-?\d{4}|[A-Z]{3}\d[A-Z]\d{2})$/;

export function validarItemFicha(categoria: string, bruto: Record<string, unknown>): Record<string, string> {
  if (!(CATEGORIAS_FICHA as string[]).includes(categoria)) throw new ErroValidacao('Categoria inválida');
  const cat = categoria as CategoriaFicha;
  const dados: Record<string, string> = {};
  for (const campo of CAMPOS_FICHA[cat]) {
    const valor = typeof bruto[campo] === 'string' ? (bruto[campo] as string).trim() : '';
    if (valor.length > 100) throw new ErroValidacao(`${campo} com mais de 100 caracteres`);
    if (valor) dados[campo] = valor;
  }
  const obrigatorio = cat === 'veiculo' ? 'placa' : 'nome';
  if (!dados[obrigatorio]) throw new ErroValidacao(`Informe ${obrigatorio} (${ROTULO_CATEGORIA[cat]})`);
  if (cat === 'veiculo') {
    dados.placa = dados.placa.toUpperCase().replace(/\s/g, '');
    if (!PLACA.test(dados.placa)) throw new ErroValidacao('Placa inválida');
  }
  if (cat === 'morador' && !(PAPEIS_MORADOR as readonly string[]).includes(dados.papel)) {
    throw new ErroValidacao('Informe o papel: responsável, inquilino ou dependente');
  }
  if (cat === 'pet' && dados.porte && !PORTES.includes(dados.porte)) throw new ErroValidacao('Porte deve ser pequeno, médio ou grande');
  return dados;
}

const linha = (l: Record<string, any>) => ({
  id: l.id as string,
  unidadeId: l.unidade_id as string,
  categoria: l.categoria as CategoriaFicha,
  dados: l.dados as Record<string, string>,
  estado: l.estado as 'pendente' | 'validado',
  solicitadoPor: l.solicitado_por as string,
  criadoEm: l.criado_em as Date,
  saidaSolicitadaEm: (l.saida_solicitada_em ?? null) as Date | null,
  cicloId: (l.ciclo_id ?? null) as string | null,
  encerradoEm: (l.encerrado_em ?? null) as Date | null,
});
export type ItemFicha = ReturnType<typeof linha>;

async function exigirVinculoAtivo(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<Date> {
  const r = await c.query(
    `SELECT min(inicio)::timestamptz AS desde FROM cadastro.vinculos
      WHERE organizacao_id = $1 AND unidade_id = $2 AND usuario_id = $3 AND fim IS NULL`,
    [ctx.organizacaoId, unidadeId, ctx.usuarioId],
  );
  if (!r.rows[0]?.desde) throw new ErroAutorizacao('Você não tem vínculo ativo com esta unidade');
  return r.rows[0].desde;
}

/** Administração inclui um item; ele fica pendente até OUTRA pessoa da administração validar. Exige cadastro.gerenciar. */
export async function incluirItemFicha(pool: pg.Pool, ctx: Contexto, unidadeId: string, categoria: string, bruto: Record<string, unknown>): Promise<string> {
  const dados = validarItemFicha(categoria, bruto);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const id = (await c.query(
      `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por)
       VALUES ($1, $2, $3, $4, 'pendente', $5) RETURNING id`,
      [ctx.organizacaoId, unidadeId, categoria, JSON.stringify(dados), ctx.usuarioId],
    )).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_item_incluido', alvoTipo: 'ficha_item', alvoId: id, dados: { categoria } });
    return id;
  });
}

/** Morador solicita inclusão (fica pendente até validação). Exige vínculo ativo com a unidade. */
export async function solicitarItemFicha(pool: pg.Pool, ctx: Contexto, unidadeId: string, categoria: string, bruto: Record<string, unknown>): Promise<string> {
  const dados = validarItemFicha(categoria, bruto);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    await exigirVinculoAtivo(c, ctx, unidadeId);
    const id = (await c.query(
      `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por)
       VALUES ($1, $2, $3, $4, 'pendente', $5) RETURNING id`,
      [ctx.organizacaoId, unidadeId, categoria, JSON.stringify(dados), ctx.usuarioId],
    )).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_item_solicitado', alvoTipo: 'ficha_item', alvoId: id, dados: { categoria } });
    return id;
  });
}

/** Morador pede a saída de um item (dependente, pet, veículo etc.). A administração valida. */
export async function solicitarSaidaItemFicha(pool: pg.Pool, ctx: Contexto, itemId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const it = (await c.query('SELECT unidade_id FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND id = $2 AND estado = $3 AND encerrado_em IS NULL', [ctx.organizacaoId, itemId, 'validado'])).rows[0];
    if (!it) throw new ErroValidacao('Item não encontrado');
    await exigirVinculoAtivo(c, ctx, it.unidade_id);
    await c.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, itemId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_saida_solicitada', alvoTipo: 'ficha_item', alvoId: itemId });
  });
}

/** Decisão da administração sobre um item (incluir ou encerrar). Quem solicitou não valida. */
/** Ciclo de ocupação aberto da unidade, se houver. */
async function cicloAberto(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<string | null> {
  const r = await c.query(
    'SELECT id FROM cadastro.ciclos_ocupacao WHERE organizacao_id = $1 AND unidade_id = $2 AND encerrado_em IS NULL',
    [ctx.organizacaoId, unidadeId],
  );
  return r.rows[0]?.id ?? null;
}

export async function decidirItemFicha(pool: pg.Pool, ctx: Contexto, itemId: string, acao: 'incluir' | 'encerrar'): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const it = (await c.query(
      'SELECT unidade_id, categoria, dados, solicitado_por, estado, saida_solicitada_em, ciclo_id FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND id = $2',
      [ctx.organizacaoId, itemId],
    )).rows[0];
    if (!it) throw new ErroValidacao('Item não encontrado');
    if (acao === 'incluir') {
      if (it.estado !== 'pendente') throw new ErroValidacao('Item já validado');
      if (it.solicitado_por === ctx.usuarioId) throw new ErroAutorizacao('Quem solicitou não pode validar');
      let ciclo: string | null = null;
      if (it.categoria === 'morador') {
        const papel = it.dados.papel as (typeof PAPEIS_MORADOR)[number];
        ciclo = await cicloAberto(c, ctx, it.unidade_id);
        if (!ciclo) {
          if (papel === 'dependente') throw new ErroValidacao('Não há ocupação aberta nesta unidade: aceite primeiro o responsável ou o inquilino');
          ciclo = (await c.query(
            'INSERT INTO cadastro.ciclos_ocupacao (organizacao_id, unidade_id) VALUES ($1, $2) RETURNING id',
            [ctx.organizacaoId, it.unidade_id],
          )).rows[0].id;
          await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ciclo_aberto', alvoTipo: 'unidade', alvoId: it.unidade_id, dados: { ciclo } });
        }
      }
      await c.query(
        'UPDATE cadastro.ficha_itens SET estado = $3, validado_por = $4, validado_em = now(), ciclo_id = COALESCE($5, ciclo_id) WHERE organizacao_id = $1 AND id = $2',
        [ctx.organizacaoId, itemId, 'validado', ctx.usuarioId, ciclo],
      );
      if (it.categoria === 'morador') {
        // Ao aceitar o cadastro do morador, preenche a ficha da unidade conforme o papel escolhido.
        const papel = it.dados.papel as (typeof PAPEIS_MORADOR)[number];
        const dadosUnidade: Record<string, string> = { nome: it.dados.nome };
        if (papel !== 'dependente' && it.dados.telefone) dadosUnidade.telefone = it.dados.telefone;
        await c.query(
          `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por, validado_por, validado_em, ciclo_id)
           VALUES ($1, $2, $3, $4, 'validado', $5, $6, now(), $7)`,
          [ctx.organizacaoId, it.unidade_id, papel, JSON.stringify(dadosUnidade), it.solicitado_por, ctx.usuarioId, ciclo],
        );
        await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_morador_aplicado', alvoTipo: 'ficha_item', alvoId: itemId, dados: { papel } });
      }
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_incluir_validado', alvoTipo: 'ficha_item', alvoId: itemId });
      return;
    }
    // encerrar: comunicado de saída aceito
    if (!it.saida_solicitada_em) throw new ErroValidacao('Não há pedido de saída para este item');
    await c.query('UPDATE cadastro.ficha_itens SET encerrado_em = now() WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, itemId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_encerrar_validado', alvoTipo: 'ficha_item', alvoId: itemId });
    // Saída do responsável ou do inquilino fecha o ciclo: todos os itens do ciclo são encerrados, sem apagar nada.
    if ((it.categoria === 'responsavel' || it.categoria === 'inquilino') && it.ciclo_id) {
      await c.query('UPDATE cadastro.ciclos_ocupacao SET encerrado_em = now() WHERE organizacao_id = $1 AND id = $2 AND encerrado_em IS NULL', [ctx.organizacaoId, it.ciclo_id]);
      await c.query('UPDATE cadastro.ficha_itens SET encerrado_em = COALESCE(encerrado_em, now()) WHERE organizacao_id = $1 AND ciclo_id = $2', [ctx.organizacaoId, it.ciclo_id]);
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ciclo_encerrado', alvoTipo: 'unidade', alvoId: it.unidade_id, dados: { ciclo: it.ciclo_id } });
    }
  });
}

/** Histórico de ciclos de ocupação da unidade (abertos e encerrados), com os itens de cada ciclo. Exige cadastro.gerenciar. */
export async function ciclosDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const ciclos = (await c.query(
      'SELECT id, aberto_em, encerrado_em FROM cadastro.ciclos_ocupacao WHERE organizacao_id = $1 AND unidade_id = $2 ORDER BY aberto_em DESC',
      [ctx.organizacaoId, unidadeId],
    )).rows;
    const itens = (await c.query(
      'SELECT * FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND unidade_id = $2 AND ciclo_id IS NOT NULL ORDER BY criado_em',
      [ctx.organizacaoId, unidadeId],
    )).rows.map(linha);
    return ciclos.map((ci) => ({
      id: ci.id as string,
      abertoEm: ci.aberto_em as Date,
      encerradoEm: (ci.encerrado_em ?? null) as Date | null,
      itens: itens.filter((i) => i.cicloId === ci.id),
    }));
  });
}

/** Ficha completa da unidade para a administração (inclui pendentes). Exige cadastro.gerenciar. */
export async function fichaDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<ItemFicha[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT * FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND unidade_id = $2 AND encerrado_em IS NULL ORDER BY categoria, criado_em`,
      [ctx.organizacaoId, unidadeId],
    );
    return r.rows.map(linha);
  });
}

/**
 * Ficha para o morador: só itens validados (e os pedidos dele) criados depois do início do próprio vínculo.
 * Assim, um novo ocupante não vê dados de quem morou antes.
 */
export async function minhaFicha(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<ItemFicha[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const desde = await exigirVinculoAtivo(c, ctx, unidadeId);
    const r = await c.query(
      `SELECT * FROM cadastro.ficha_itens
        WHERE organizacao_id = $1 AND unidade_id = $2 AND encerrado_em IS NULL
          AND criado_em >= $3
          AND (estado = 'validado' OR solicitado_por = $4)
        ORDER BY categoria, criado_em`,
      [ctx.organizacaoId, unidadeId, desde, ctx.usuarioId],
    );
    return r.rows.map(linha);
  });
}
