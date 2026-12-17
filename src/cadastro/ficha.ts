import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { cifrar, decifrar } from '../seguranca/cripto';

/**
 * Campos coletados por categoria. Só o necessário: qualquer outro campo enviado é descartado.
 * O CPF, a data de nascimento e o sexo do morador são guardados em tabela própria, cifrados (ver SEGURANCA.md).
 */
export const CAMPOS_FICHA = {
  responsavel: ['nome', 'telefone'],
  conjuge: ['nome', 'cpf', 'nascimento', 'sexo', 'telefone', 'email'],
  dependente: ['nome', 'parentesco', 'cpf', 'nascimento', 'sexo', 'telefone', 'email'],
  morador: ['nome', 'telefone', 'papel', 'proprietario', 'cpf', 'nascimento', 'sexo'],
  inquilino: ['nome', 'telefone'],
  contato_emergencia: ['nome', 'parentesco', 'telefone', 'email'],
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
/** Grau de parentesco fixo (dropdown), para respostas uniformes. */
export const PARENTESCOS = [
  'conjuge', 'filho', 'filha', 'enteado', 'enteada', 'pai', 'mae', 'irmao', 'irma',
  'avo', 'neto', 'neta', 'tio', 'tia', 'sobrinho', 'sobrinha', 'primo', 'prima',
  'genro', 'nora', 'amigo', 'outro',
] as const;
export const ROTULOS_PARENTESCO: Record<(typeof PARENTESCOS)[number], string> = {
  conjuge: 'Cônjuge', filho: 'Filho', filha: 'Filha', enteado: 'Enteado', enteada: 'Enteada',
  pai: 'Pai', mae: 'Mãe', irmao: 'Irmão', irma: 'Irmã', avo: 'Avô/Avó', neto: 'Neto', neta: 'Neta',
  tio: 'Tio', tia: 'Tia', sobrinho: 'Sobrinho', sobrinha: 'Sobrinha', primo: 'Primo', prima: 'Prima',
  genro: 'Genro', nora: 'Nora', amigo: 'Amigo(a) / outro vínculo', outro: 'Outro',
};
/** Papel do morador que, ao ser aceito, preenche a ficha da unidade. */
/** Papel de moradia. "nao_mora" = proprietário que não mora na unidade (exige a flag de proprietário). */
export const PAPEIS_MORADOR = ['responsavel', 'inquilino', 'dependente', 'nao_mora'] as const;
export const SEXOS_MORADOR = ['masculino', 'feminino', 'outro', 'nao_informado'] as const;
/** Criança: menor de 12 anos (ECA: até 12 anos incompletos). */
export const IDADE_CRIANCA = 12;

/** Valida CPF pelos dígitos verificadores. Aceita com ou sem pontuação. */
export function validarCpf(bruto: string): string | null {
  const d = bruto.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return null;
  for (const tamanho of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(d[i]) * (tamanho + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(d[tamanho])) return null;
  }
  return d;
}

/** Idade em anos completos na data de referência. */
export function idadeEm(nascimento: string, referencia: Date = new Date()): number {
  const n = new Date(`${nascimento}T00:00:00Z`);
  let idade = referencia.getUTCFullYear() - n.getUTCFullYear();
  const m = referencia.getUTCMonth() - n.getUTCMonth();
  if (m < 0 || (m === 0 && referencia.getUTCDate() < n.getUTCDate())) idade--;
  return idade;
}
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
  if (dados.parentesco && !(PARENTESCOS as readonly string[]).includes(dados.parentesco)) {
    throw new ErroValidacao('Parentesco inválido: escolha uma opção da lista');
  }
  if (cat === 'veiculo') {
    dados.placa = dados.placa.toUpperCase().replace(/\s/g, '');
    if (!PLACA.test(dados.placa)) throw new ErroValidacao('Placa inválida');
  }
  if (cat === 'morador') {
    if (!(PAPEIS_MORADOR as readonly string[]).includes(dados.papel)) throw new ErroValidacao('Informe o papel: responsável, inquilino, dependente ou não mora (só proprietário)');
    // Proprietário é uma condição à parte: pode ser qualquer papel de moradia.
    dados.proprietario = dados.proprietario === 'sim' ? 'sim' : 'nao';
    if (dados.papel === 'nao_mora' && dados.proprietario !== 'sim') throw new ErroValidacao('Quem não mora na unidade precisa ser proprietário');
    // Proprietário que mora é responsável. Não pode ser dependente nem inquilino (inquilino paga aluguel).
    if (dados.papel === 'inquilino' && dados.proprietario === 'sim') throw new ErroValidacao('Proprietário não pode ser cadastrado como inquilino');
    if (dados.papel === 'dependente' && dados.proprietario === 'sim') throw new ErroValidacao('Proprietário que mora na unidade é o responsável, não dependente');
    const cpf = validarCpf(dados.cpf ?? '');
    if (!cpf) throw new ErroValidacao('CPF inválido');
    dados.cpf = cpf;
    const nasc = dados.nascimento ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc) || Number.isNaN(Date.parse(nasc)) || nasc < '1900-01-01' || nasc > new Date().toISOString().slice(0, 10)) {
      throw new ErroValidacao('Data de nascimento inválida');
    }
    if (!(SEXOS_MORADOR as readonly string[]).includes(dados.sexo)) throw new ErroValidacao('Informe o sexo do morador');
  }
  if (cat === 'dependente' || cat === 'conjuge') {
    // Ficha completa de cônjuge e dependentes: nascimento e sexo obrigatórios; CPF obrigatório para o cônjuge.
    const quem = cat === 'conjuge' ? 'do cônjuge' : 'do dependente';
    const nasc = dados.nascimento ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc) || Number.isNaN(Date.parse(nasc)) || nasc < '1900-01-01' || nasc > new Date().toISOString().slice(0, 10)) {
      throw new ErroValidacao(`Data de nascimento ${quem} inválida`);
    }
    if (!(SEXOS_MORADOR as readonly string[]).includes(dados.sexo)) throw new ErroValidacao(`Informe o sexo ${quem}`);
    if (dados.cpf) {
      const cpf = validarCpf(dados.cpf);
      if (!cpf) throw new ErroValidacao(`CPF ${quem} inválido`);
      dados.cpf = cpf;
    } else if (cat === 'conjuge') {
      throw new ErroValidacao('Informe o CPF do cônjuge');
    }
  }
  if (dados.email && (cat === 'dependente' || cat === 'conjuge' || cat === 'contato_emergencia')) {
    // E-mail é opcional: só para quem quer receber os comunicados.
    dados.email = dados.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email)) throw new ErroValidacao('E-mail inválido');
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
    `SELECT (min(inicio)::timestamp AT TIME ZONE 'America/Sao_Paulo') AS desde FROM cadastro.vinculos
      WHERE organizacao_id = $1 AND unidade_id = $2 AND usuario_id = $3 AND fim IS NULL`,
    [ctx.organizacaoId, unidadeId, ctx.usuarioId],
  );
  if (!r.rows[0]?.desde) throw new ErroAutorizacao('Você não tem vínculo ativo com esta unidade');
  return r.rows[0].desde;
}

/** Categorias com dados pessoais em tabela própria (nascimento, sexo, e-mail e CPF cifrado). */
const COM_DADOS_PESSOAIS = ['conjuge', 'dependente'];

/** O CPF digitado precisa ser confirmado (erro de digitação é comum). */
function conferirConfirmacaoCpf(cpf: string | undefined, bruto: Record<string, unknown>): void {
  if (!cpf) return;
  const confirmacao = String(bruto.cpfConfirmacao ?? '').replace(/\D/g, '');
  if (confirmacao !== cpf) throw new ErroValidacao('Os dois CPF digitados não conferem. Digite o CPF de novo nos dois campos.');
}

/** O mesmo CPF não pode ter dois cadastros ativos na mesma unidade (morador, cônjuge ou dependente). */
async function exigirCpfUnicoNaUnidade(c: pg.PoolClient, organizacaoId: string, unidadeId: string, cpf: string | undefined): Promise<void> {
  if (!cpf) return;
  const r = await c.query(
    `SELECT x.cpf_cifrado FROM (
       SELECT organizacao_id, ficha_item_id, cpf_cifrado FROM cadastro.morador_dados
       UNION ALL
       SELECT organizacao_id, ficha_item_id, cpf_cifrado FROM cadastro.dependente_dados WHERE cpf_cifrado IS NOT NULL
     ) x JOIN cadastro.ficha_itens f ON f.organizacao_id = x.organizacao_id AND f.id = x.ficha_item_id
      WHERE x.organizacao_id = $1 AND f.unidade_id = $2 AND f.encerrado_em IS NULL`,
    [organizacaoId, unidadeId],
  );
  if (r.rows.some((l) => decifrar(l.cpf_cifrado) === cpf)) throw new ErroValidacao('Este CPF já está cadastrado nesta unidade');
}

async function gravarDadosPessoais(c: pg.PoolClient, organizacaoId: string, itemId: string, d: { nascimento: string; sexo: string; email?: string; cpf?: string }): Promise<void> {
  await c.query(
    'INSERT INTO cadastro.dependente_dados (organizacao_id, ficha_item_id, data_nascimento, sexo, email, cpf_cifrado, cpf_final) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [organizacaoId, itemId, d.nascimento, d.sexo, d.email || null, d.cpf ? cifrar(d.cpf) : null, d.cpf ? d.cpf.slice(-2) : null],
  );
}

/** Administração inclui um item; ele fica pendente até OUTRA pessoa da administração validar. Exige cadastro.gerenciar. */
export async function incluirItemFicha(pool: pg.Pool, ctx: Contexto, unidadeId: string, categoria: string, bruto: Record<string, unknown>): Promise<string> {
  const { cpf, nascimento, sexo, email, ...dados } = validarItemFicha(categoria, bruto) as Record<string, string>;
  // Erro de digitação do CPF é comum: o CPF precisa ser digitado duas vezes e as duas devem bater.
  conferirConfirmacaoCpf(cpf, bruto);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    if (COM_DADOS_PESSOAIS.includes(categoria)) await exigirCpfUnicoNaUnidade(c, ctx.organizacaoId, unidadeId, cpf);
    if (categoria === 'morador') {
      // O mesmo CPF não pode ter dois cadastros ativos na mesma unidade. Em outra unidade é permitido (proprietário de mais de uma).
      const mesmaUnidade = await c.query(
        `SELECT m.cpf_cifrado FROM cadastro.morador_dados m
           JOIN cadastro.ficha_itens f ON f.organizacao_id = m.organizacao_id AND f.id = m.ficha_item_id
          WHERE m.organizacao_id = $1 AND f.unidade_id = $2 AND f.encerrado_em IS NULL`,
        [ctx.organizacaoId, unidadeId],
      );
      if (mesmaUnidade.rows.some((r) => decifrar(r.cpf_cifrado) === cpf)) throw new ErroValidacao('Este CPF já está cadastrado como morador desta unidade');
      // Regra: o primeiro morador da unidade (sem cadastro ativo ou pendente) é sempre o responsável.
      const moradoresAtivos = await c.query(
        `SELECT count(*)::int AS total FROM cadastro.ficha_itens
          WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'morador' AND encerrado_em IS NULL`,
        [ctx.organizacaoId, unidadeId],
      );
      if (moradoresAtivos.rows[0].total === 0 && dados.papel !== 'responsavel' && dados.proprietario !== 'sim') {
        throw new ErroValidacao('O primeiro cadastro da unidade deve ser o responsável ou o proprietário');
      }
    }
    const id = (await c.query(
      `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por)
       VALUES ($1, $2, $3, $4, 'pendente', $5) RETURNING id`,
      [ctx.organizacaoId, unidadeId, categoria, JSON.stringify(dados), ctx.usuarioId],
    )).rows[0].id;
    if (COM_DADOS_PESSOAIS.includes(categoria)) await gravarDadosPessoais(c, ctx.organizacaoId, id, { nascimento, sexo, email, cpf });
    if (categoria === 'morador') {
      // CPF cifrado; data e sexo em tabela própria. Nada disso vai para o campo de dados.
      await c.query(
        'INSERT INTO cadastro.morador_dados (organizacao_id, ficha_item_id, cpf_cifrado, cpf_final, data_nascimento, sexo) VALUES ($1, $2, $3, $4, $5, $6)',
        [ctx.organizacaoId, id, cifrar(cpf), cpf.slice(-2), nascimento, sexo],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_item_incluido', alvoTipo: 'ficha_item', alvoId: id, dados: { categoria } });
    return id;
  });
}

/** Morador solicita inclusão (fica pendente até validação). Exige vínculo ativo com a unidade. */
export async function solicitarItemFicha(pool: pg.Pool, ctx: Contexto, unidadeId: string, categoria: string, bruto: Record<string, unknown>): Promise<string> {
  if (categoria === 'morador') throw new ErroValidacao('O cadastro de morador é feito pela administração');
  const { cpf, nascimento, sexo, email, ...dados } = validarItemFicha(categoria, bruto) as Record<string, string>;
  conferirConfirmacaoCpf(cpf, bruto);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    await exigirVinculoAtivo(c, ctx, unidadeId);
    if (COM_DADOS_PESSOAIS.includes(categoria)) await exigirCpfUnicoNaUnidade(c, ctx.organizacaoId, unidadeId, cpf);
    const id = (await c.query(
      `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por)
       VALUES ($1, $2, $3, $4, 'pendente', $5) RETURNING id`,
      [ctx.organizacaoId, unidadeId, categoria, JSON.stringify(dados), ctx.usuarioId],
    )).rows[0].id;
    if (COM_DADOS_PESSOAIS.includes(categoria)) await gravarDadosPessoais(c, ctx.organizacaoId, id, { nascimento, sexo, email, cpf });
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
/** Responsáveis validados e não encerrados da unidade (item de unidade), exceto o indicado. */
async function responsaveisAtivos(c: pg.PoolClient, ctx: Contexto, unidadeId: string, excetoId: string | null, vinculoExcluido: string | null = null): Promise<number> {
  // vinculoExcluido: responsáveis derivados de um inquilino que está saindo não contam.
  const r = await c.query(
    `SELECT count(*)::int AS total FROM cadastro.ficha_itens
      WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'responsavel'
        AND estado = 'validado' AND encerrado_em IS NULL AND ($3::uuid IS NULL OR id <> $3::uuid)
        AND ($4::text IS NULL OR dados->>'vinculo' IS DISTINCT FROM $4::text)`,
    [ctx.organizacaoId, unidadeId, excetoId, vinculoExcluido],
  );
  return r.rows[0].total;
}

/** Proprietário validado e não encerrado da unidade, se houver. */
async function proprietarioAtivo(c: pg.PoolClient, ctx: Contexto, unidadeId: string, excetoInquilinoId: string | null = null): Promise<{ id: string; nome: string; solicitanteId: string } | null> {
  // Proprietário só assume se não houver inquilino morando (exceto o que está saindo).
  const r = await c.query(
    `SELECT id, dados->>'nome' AS nome, solicitado_por FROM cadastro.ficha_itens
      WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'morador' AND dados->>'proprietario' = 'sim'
        AND estado = 'validado' AND encerrado_em IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM cadastro.ficha_itens i
           WHERE i.organizacao_id = $1 AND i.unidade_id = $2 AND i.categoria = 'inquilino'
             AND i.estado = 'validado' AND i.encerrado_em IS NULL
             AND ($3::uuid IS NULL OR i.id <> $3::uuid)
        )
      ORDER BY validado_em LIMIT 1`,
    [ctx.organizacaoId, unidadeId, excetoInquilinoId],
  );
  return r.rows[0] ? { id: r.rows[0].id, nome: r.rows[0].nome, solicitanteId: r.rows[0].solicitado_por } : null;
}

/** Define o responsável da unidade (automático). Fica no histórico com o motivo. Sem ciclo: o proprietário não é morador. */
async function definirResponsavelUnidade(c: pg.PoolClient, ctx: Contexto, unidadeId: string, nome: string, origemId: string, motivo: string, solicitanteId: string, vinculoId: string | null = null): Promise<void> {
  // Quem cadastrou figura como solicitante; quem valida a troca é o administrador que decide.
  // vinculoId: quando o responsável é um inquilino, guarda o item do inquilino (sai com ele).
  const dados = vinculoId ? { nome, vinculo: vinculoId } : { nome };
  const id = (await c.query(
    `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por, validado_por, validado_em)
     VALUES ($1, $2, 'responsavel', $3, 'validado', $4, $5, now()) RETURNING id`,
    [ctx.organizacaoId, unidadeId, JSON.stringify(dados), solicitanteId, ctx.usuarioId],
  )).rows[0].id;
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'responsavel_definido', alvoTipo: 'unidade', alvoId: unidadeId, dados: { motivo, origem: origemId, item: id } });
}

/** Ciclo de ocupação aberto da unidade, se houver. */
async function cicloAberto(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<string | null> {
  const r = await c.query(
    'SELECT id FROM cadastro.ciclos_ocupacao WHERE organizacao_id = $1 AND unidade_id = $2 AND encerrado_em IS NULL',
    [ctx.organizacaoId, unidadeId],
  );
  return r.rows[0]?.id ?? null;
}

/**
 * Responsável da unidade = quem mora nela agora. Ordem: responsável morador, inquilino, dependente sozinho;
 * sem moradores, o proprietário da matrícula. Mantém no máximo um responsável derivado (sem ciclo).
 */
async function sincronizarResponsavel(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<void> {
  const moradorResponsavel = await c.query(
    `SELECT 1 FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND unidade_id = $2
       AND categoria = 'responsavel' AND ciclo_id IS NOT NULL AND estado = 'validado' AND encerrado_em IS NULL LIMIT 1`,
    [ctx.organizacaoId, unidadeId],
  );
  const derivados = (await c.query(
    `SELECT id, dados->>'vinculo' AS vinculo FROM cadastro.ficha_itens
      WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'responsavel' AND ciclo_id IS NULL
        AND estado = 'validado' AND encerrado_em IS NULL`,
    [ctx.organizacaoId, unidadeId],
  )).rows as { id: string; vinculo: string | null }[];

  let fonte: { vinculo: string | null; origem: string; nome: string; solicitante: string; motivo: string } | null = null;
  if (!moradorResponsavel.rows.length) {
    for (const [categoria, motivo] of [['inquilino', 'inquilino_assumiu'], ['dependente', 'dependente_assumiu']] as const) {
      const r = await c.query(
        `SELECT id, dados->>'nome' AS nome, solicitado_por FROM cadastro.ficha_itens
          WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = $3 AND estado = 'validado' AND encerrado_em IS NULL
          ORDER BY validado_em LIMIT 1`,
        [ctx.organizacaoId, unidadeId, categoria],
      );
      if (r.rows[0]) {
        fonte = { vinculo: r.rows[0].id, origem: r.rows[0].id, nome: r.rows[0].nome, solicitante: r.rows[0].solicitado_por, motivo };
        break;
      }
    }
    if (!fonte) {
      const dono = await proprietarioAtivo(c, ctx, unidadeId, null);
      if (dono) fonte = { vinculo: null, origem: dono.id, nome: dono.nome, solicitante: dono.solicitanteId, motivo: 'proprietario_assumiu' };
    }
  }

  // Mantém o derivado que já é a fonte atual; encerra os demais.
  let mantido = false;
  for (const d of derivados) {
    if (fonte && !mantido && d.vinculo === fonte.vinculo) { mantido = true; continue; }
    await c.query('UPDATE cadastro.ficha_itens SET encerrado_em = now() WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, d.id]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'responsavel_substituido', alvoTipo: 'unidade', alvoId: unidadeId, dados: { anterior: d.id } });
  }
  if (fonte && !mantido) {
    await definirResponsavelUnidade(c, ctx, unidadeId, fonte.nome, fonte.origem, fonte.motivo, fonte.solicitante, fonte.vinculo);
  }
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
      // Proprietário que não mora não abre ocupação. Quem mora (qualquer papel) abre a ocupação se ela estiver fechada.
      if (it.categoria === 'morador' && it.dados.papel !== 'nao_mora') {
        ciclo = await cicloAberto(c, ctx, it.unidade_id);
        if (!ciclo) {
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
        const papel = it.dados.papel as (typeof PAPEIS_MORADOR)[number];
        if (papel !== 'nao_mora') {
          // Preenche a ficha da unidade conforme o papel de moradia.
          const dadosUnidade: Record<string, string> = { nome: it.dados.nome };
          if (papel !== 'dependente' && it.dados.telefone) dadosUnidade.telefone = it.dados.telefone;
          await c.query(
            `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por, validado_por, validado_em, ciclo_id)
             VALUES ($1, $2, $3, $4, 'validado', $5, $6, now(), $7)`,
            [ctx.organizacaoId, it.unidade_id, papel, JSON.stringify(dadosUnidade), it.solicitado_por, ctx.usuarioId, ciclo],
          );
        }
        await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_morador_aplicado', alvoTipo: 'ficha_item', alvoId: itemId, dados: { papel } });
        await sincronizarResponsavel(c, ctx, it.unidade_id);
      }
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_incluir_validado', alvoTipo: 'ficha_item', alvoId: itemId });
      return;
    }
    // encerrar: comunicado de saída aceito
    if (!it.saida_solicitada_em) throw new ErroValidacao('Não há pedido de saída para este item');
    await c.query('UPDATE cadastro.ficha_itens SET encerrado_em = now() WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, itemId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_encerrar_validado', alvoTipo: 'ficha_item', alvoId: itemId });
    // Quem sai como inquilino ou dependente leva junto a responsabilidade que recebeu.
    if (it.categoria === 'inquilino' || it.categoria === 'dependente') {
      await c.query(
        `UPDATE cadastro.ficha_itens SET encerrado_em = now()
          WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'responsavel' AND dados->>'vinculo' = $3 AND encerrado_em IS NULL`,
        [ctx.organizacaoId, it.unidade_id, itemId],
      );
    }
    // Só a saída de quem mora muda o responsável. Pet, veículo e demais itens não entram nessa regra.
    if (['responsavel', 'inquilino', 'dependente'].includes(it.categoria)) {
      await sincronizarResponsavel(c, ctx, it.unidade_id);
      // Regra: a unidade sempre tem um responsável. Se não sobrou ninguém para assumir, a saída é desfeita.
      const restantes = await c.query(
        `SELECT count(*)::int AS total FROM cadastro.ficha_itens
          WHERE organizacao_id = $1 AND unidade_id = $2 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL`,
        [ctx.organizacaoId, it.unidade_id],
      );
      if (restantes.rows[0].total === 0) {
        throw new ErroValidacao('A unidade precisa de um responsável: cadastre o proprietário ou aceite o novo responsável antes desta saída');
      }
    }
    // O ciclo fecha só quando não resta nenhum morador (responsável, inquilino ou dependente) aberto nele.
    if (['responsavel', 'inquilino', 'dependente'].includes(it.categoria) && it.ciclo_id) {
      const abertos = await c.query(
        `SELECT count(*)::int AS total FROM cadastro.ficha_itens
          WHERE organizacao_id = $1 AND ciclo_id = $2 AND categoria IN ('responsavel', 'inquilino', 'dependente') AND encerrado_em IS NULL`,
        [ctx.organizacaoId, it.ciclo_id],
      );
      if (abertos.rows[0].total === 0) {
        await c.query('UPDATE cadastro.ciclos_ocupacao SET encerrado_em = now() WHERE organizacao_id = $1 AND id = $2 AND encerrado_em IS NULL', [ctx.organizacaoId, it.ciclo_id]);
        await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ciclo_encerrado', alvoTipo: 'unidade', alvoId: it.unidade_id, dados: { ciclo: it.ciclo_id } });
      }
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

/** Resumo estatístico dos moradores validados em ocupação aberta. Não traz nomes nem CPF. Exige cadastro.gerenciar. */
export async function resumoMoradores(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT to_char(x.data_nascimento, 'YYYY-MM-DD') AS nascimento, x.sexo
         FROM (
           SELECT m.organizacao_id, m.ficha_item_id, m.data_nascimento, m.sexo FROM cadastro.morador_dados m
           UNION ALL
           SELECT d.organizacao_id, d.ficha_item_id, d.data_nascimento, d.sexo FROM cadastro.dependente_dados d
         ) x
         JOIN cadastro.ficha_itens f ON f.organizacao_id = x.organizacao_id AND f.id = x.ficha_item_id
        WHERE f.organizacao_id = $1 AND f.categoria IN ('morador', 'conjuge', 'dependente') AND f.estado = 'validado' AND f.encerrado_em IS NULL`,
      [ctx.organizacaoId],
    );
    const agora = new Date();
    const idades = r.rows.map((x) => idadeEm(x.nascimento, agora));
    const total = idades.length;
    const soma = idades.reduce((a, b) => a + b, 0);
    const contar = (sexo: string) => r.rows.filter((x) => x.sexo === sexo).length;
    return {
      total,
      idadeMedia: total ? Math.round((soma / total) * 10) / 10 : null,
      homens: contar('masculino'),
      mulheres: contar('feminino'),
      outrosOuNaoInformado: contar('outro') + contar('nao_informado'),
      criancas: idades.filter((i) => i < IDADE_CRIANCA).length,
    };
  });
}

/** Dados pessoais mascarados dos moradores da unidade (CPF só com os 2 últimos dígitos). Exige cadastro.gerenciar. */
export async function dadosMoradoresDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<Record<string, { cpfMascarado: string; nascimento: string; sexo: string }>> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT m.ficha_item_id, m.cpf_final, to_char(m.data_nascimento, 'YYYY-MM-DD') AS nascimento, m.sexo
         FROM (
           SELECT organizacao_id, ficha_item_id, cpf_final, data_nascimento, sexo FROM cadastro.morador_dados
           UNION ALL
           SELECT organizacao_id, ficha_item_id, cpf_final, data_nascimento, sexo FROM cadastro.dependente_dados
         ) m
         JOIN cadastro.ficha_itens f ON f.organizacao_id = m.organizacao_id AND f.id = m.ficha_item_id
        WHERE m.organizacao_id = $1 AND f.unidade_id = $2`,
      [ctx.organizacaoId, unidadeId],
    );
    return Object.fromEntries(r.rows.map((x) => [x.ficha_item_id, { cpfMascarado: x.cpf_final ? `***.***.***-${x.cpf_final}` : '', nascimento: x.nascimento, sexo: x.sexo }]));
  });
}

/** Identificadores de OUTRAS unidades em que este CPF já tem cadastro de morador ativo. Exige cadastro.gerenciar. */
export async function outrasUnidadesDoCpf(pool: pg.Pool, ctx: Contexto, cpf: string, unidadeId: string): Promise<string[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT m.cpf_cifrado, u.identificador FROM cadastro.morador_dados m
         JOIN cadastro.ficha_itens f ON f.organizacao_id = m.organizacao_id AND f.id = m.ficha_item_id
         JOIN cadastro.unidades u ON u.organizacao_id = f.organizacao_id AND u.id = f.unidade_id
        WHERE m.organizacao_id = $1 AND f.unidade_id <> $2 AND f.encerrado_em IS NULL
        ORDER BY u.identificador`,
      [ctx.organizacaoId, unidadeId],
    );
    return [...new Set(r.rows.filter((x) => decifrar(x.cpf_cifrado) === cpf).map((x) => x.identificador as string))];
  });
}
