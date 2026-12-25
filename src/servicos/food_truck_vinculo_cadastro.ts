import type pg from 'pg';
import { comOrganizacao, transacao } from '../nucleo/db';
import { hashToken, novoToken } from '../seguranca/cripto';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { ErroValidacao } from '../nucleo/erros';

/**
 * Vínculo de um pedido de cadastro novo a uma ficha que já existe.
 *
 * Parte dos fornecedores foi cadastrada a partir do grupo de WhatsApp, sem o e-mail deles: ficaram
 * com um endereço provisório (`pendente.…`). Quando um desses escreve para o endereço do Food Truck,
 * o sistema não reconhece o remetente e cria uma conta nova, separada da ficha que tem o histórico,
 * as visitas futuras e a vaga fixa. O fornecedor passaria a existir duas vezes.
 *
 * Aqui a Administração aponta, no momento da conferência, que o pedido novo é de um fornecedor
 * já cadastrado. O e-mail verdadeiro passa para a ficha existente, que preserva tudo o que tem,
 * e a conta recém-criada é removida. O fornecedor recebe um novo link de primeiro acesso, agora
 * para a conta antiga. A aprovação do cadastro continua manual e separada deste passo.
 */

const VALIDADE_PRIMEIRO_ACESSO_HORAS = 72;

/** Campos que o fornecedor preenche e que a ficha antiga pode ainda não ter. */
const CAMPOS_COPIAVEIS = [
  'tipo_comida', 'descricao', 'cardapio_url', 'responsavel_nome', 'cpf_cifrado', 'endereco', 'placa',
  'documento', 'documento_nome', 'documento_tipo', 'documento_tamanho', 'tipo_veiculo', 'marca_veiculo',
  'modelo_veiculo', 'cor_veiculo', 'especialidade', 'instagram', 'formas_pagamento', 'observacao_comercial',
  'hora_inicio', 'hora_fim', 'tipos_alimento', 'cardapio_pdf', 'cardapio_pdf_nome', 'cardapio_pdf_tamanho',
] as const;

export type CandidatoVinculo = {
  usuarioId: string;
  nome: string;
  whatsapp: string | null;
  tipoComida: string | null;
  /** Visitas já realizadas, visitas futuras e vagas fixas que seriam preservadas pelo vínculo. */
  visitasPassadas: number;
  visitasFuturas: number;
  vagasFixas: number;
  /** O WhatsApp da ficha antiga é igual ao informado no pedido novo. */
  mesmoWhatsapp: boolean;
};

export type PedidoSemFicha = {
  usuarioId: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  criadoEm: string;
};

const soDigitos = (v: string | null | undefined) => (v ?? '').replace(/\D/g, '');

/**
 * Contas de fornecedor criadas pelo pedido por e-mail que ainda não têm histórico.
 * São as candidatas a serem vinculadas a uma ficha antiga, enquanto houver ficha com e-mail provisório.
 */
export async function pedidosAguardandoVinculo(pool: pg.Pool, ctx: Contexto): Promise<PedidoSemFicha[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT p.usuario_id, u.email, coalesce(f.nome, p.remetente_nome, u.nome) AS nome, f.whatsapp,
              to_char(p.recebido_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS criado_em
         FROM servicos.pedidos_cadastro_food_truck_email p
         JOIN identidade.usuarios u ON u.id = p.usuario_id
         JOIN identidade.participacoes v ON v.organizacao_id = p.organizacao_id AND v.usuario_id = p.usuario_id AND v.excluido_em IS NULL
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = p.organizacao_id AND f.usuario_id = p.usuario_id
        WHERE p.organizacao_id = $1 AND p.resultado = 'conta_criada'
          AND NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a WHERE a.organizacao_id = $1 AND a.agendado_por = p.usuario_id)
          AND NOT EXISTS (SELECT 1 FROM servicos.vagas_fixas_food_truck x WHERE x.organizacao_id = $1 AND x.usuario_id = p.usuario_id)
          AND EXISTS (SELECT 1 FROM servicos.fichas_food_truck g JOIN identidade.usuarios w ON w.id = g.usuario_id
                       WHERE g.organizacao_id = $1 AND w.email LIKE 'pendente.%')
        ORDER BY p.recebido_em DESC`,
      [ctx.organizacaoId],
    );
    return r.rows.map((l) => ({
      usuarioId: l.usuario_id, nome: l.nome ?? '', email: l.email, whatsapp: l.whatsapp ?? null, criadoEm: l.criado_em,
    }));
  });
}

/**
 * Fichas com e-mail provisório, ordenadas pela chance de serem o mesmo fornecedor do pedido:
 * primeiro o WhatsApp igual, depois as demais em ordem alfabética. A escolha é sempre da Administração.
 */
export async function candidatosParaVinculo(pool: pg.Pool, ctx: Contexto, novoUsuarioId: string): Promise<CandidatoVinculo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const novo = (await c.query(
      'SELECT whatsapp FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2',
      [ctx.organizacaoId, novoUsuarioId],
    )).rows[0];
    const whatsNovo = soDigitos(novo?.whatsapp);
    const r = await c.query(
      `SELECT f.usuario_id, f.nome, f.whatsapp, f.tipo_comida,
              (SELECT count(*)::int FROM servicos.agendamentos_food_truck a
                WHERE a.organizacao_id = $1 AND a.agendado_por = f.usuario_id AND a.data < current_date) AS passadas,
              (SELECT count(*)::int FROM servicos.agendamentos_food_truck a
                WHERE a.organizacao_id = $1 AND a.agendado_por = f.usuario_id AND a.data >= current_date) AS futuras,
              (SELECT count(*)::int FROM servicos.vagas_fixas_food_truck x
                WHERE x.organizacao_id = $1 AND x.usuario_id = f.usuario_id) AS fixas
         FROM servicos.fichas_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND u.email LIKE 'pendente.%' AND f.usuario_id <> $2
        ORDER BY f.nome`,
      [ctx.organizacaoId, novoUsuarioId],
    );
    const lista = r.rows.map((l) => ({
      usuarioId: l.usuario_id,
      nome: l.nome ?? '',
      whatsapp: l.whatsapp ?? null,
      tipoComida: l.tipo_comida ?? null,
      visitasPassadas: l.passadas,
      visitasFuturas: l.futuras,
      vagasFixas: l.fixas,
      mesmoWhatsapp: whatsNovo.length >= 10 && soDigitos(l.whatsapp) === whatsNovo,
    }));
    return [...lista].sort((a, b) => Number(b.mesmoWhatsapp) - Number(a.mesmoWhatsapp) || a.nome.localeCompare(b.nome, 'pt-BR'));
  });
}

export type ResultadoVinculo = { nome: string; email: string; link: string };

/**
 * Passa o e-mail verdadeiro do pedido novo para a ficha existente e remove a conta recém-criada.
 * A ficha antiga mantém histórico, visitas futuras e vaga fixa; recebe os campos que o fornecedor
 * tenha preenchido e que ela ainda não tinha. Devolve o link de primeiro acesso para a conta antiga.
 */
export async function vincularPedidoAFicha(
  pool: pg.Pool,
  ctx: Contexto,
  p: { novoUsuarioId: string; fichaUsuarioId: string },
): Promise<ResultadoVinculo> {
  if (p.novoUsuarioId === p.fichaUsuarioId) throw new ErroValidacao('Escolha uma ficha diferente da conta do pedido.');
  const dados = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const novo = (await c.query(
      `SELECT u.email, u.nome FROM identidade.usuarios u
         JOIN identidade.participacoes v ON v.usuario_id = u.id AND v.organizacao_id = $1 AND v.excluido_em IS NULL
        WHERE u.id = $2`,
      [ctx.organizacaoId, p.novoUsuarioId],
    )).rows[0];
    if (!novo) throw new ErroValidacao('Pedido não encontrado nesta organização.');
    if (String(novo.email).startsWith('pendente.')) throw new ErroValidacao('A conta do pedido ainda está com e-mail provisório.');

    const antiga = (await c.query(
      `SELECT f.nome, u.email AS email_antigo FROM servicos.fichas_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2`,
      [ctx.organizacaoId, p.fichaUsuarioId],
    )).rows[0];
    if (!antiga) throw new ErroValidacao('Ficha de destino não encontrada.');

    // A conta do pedido não pode ter histórico: o vínculo a remove.
    const uso = (await c.query(
      `SELECT (SELECT count(*) FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND agendado_por = $2)
            + (SELECT count(*) FROM servicos.fila_espera_food_truck WHERE organizacao_id = $1 AND usuario_id = $2)
            + (SELECT count(*) FROM servicos.vagas_fixas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2) AS n`,
      [ctx.organizacaoId, p.novoUsuarioId],
    )).rows[0];
    if (Number(uso.n) > 0) throw new ErroValidacao('A conta do pedido já tem histórico e não pode ser vinculada a outra ficha.');

    // Campos preenchidos no pedido completam a ficha antiga, sem apagar o que ela já tem.
    const copia = CAMPOS_COPIAVEIS.map((col) => `${col} = coalesce(a.${col}, n.${col})`).join(', ');
    await c.query(
      `UPDATE servicos.fichas_food_truck a SET ${copia}, atualizado_em = now()
         FROM servicos.fichas_food_truck n
        WHERE a.organizacao_id = $1 AND a.usuario_id = $2 AND n.organizacao_id = $1 AND n.usuario_id = $3`,
      [ctx.organizacaoId, p.fichaUsuarioId, p.novoUsuarioId],
    );

    // O endereço é único em identidade.usuarios: libera o da conta do pedido antes de passá-lo à ficha antiga.
    await c.query("UPDATE identidade.usuarios SET email = 'removido.' || id || '@invalido.local' WHERE id = $1", [p.novoUsuarioId]);
    await c.query('UPDATE identidade.usuarios SET email = $2 WHERE id = $1', [p.fichaUsuarioId, novo.email]);

    await c.query('DELETE FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, p.novoUsuarioId]);
    await c.query(
      'UPDATE identidade.participacoes SET ativo = false, excluido_em = now() WHERE organizacao_id = $1 AND usuario_id = $2 AND excluido_em IS NULL',
      [ctx.organizacaoId, p.novoUsuarioId],
    );
    // O registro do pedido é só de inclusão e fica como está: ele conta o que aconteceu na época.
    // O vínculo sai da lista por outro caminho — a participação da conta removida deixa de estar ativa.
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'pedido_food_truck_vinculado_a_ficha',
      alvoTipo: 'pessoa', alvoId: p.fichaUsuarioId,
      dados: { contaRemovida: p.novoUsuarioId, nomeFicha: antiga.nome },
    });
    return { nome: antiga.nome as string, email: novo.email as string };
  });

  // Link de primeiro acesso para a conta antiga, que agora responde pelo e-mail verdadeiro.
  const token = novoToken();
  await transacao(pool, async (c) => {
    await c.query(
      `INSERT INTO identidade.redefinicoes_senha (usuario_id, token_hash, expira_em)
       VALUES ($1, $2, now() + make_interval(hours => $3::int))`,
      [p.fichaUsuarioId, hashToken(token), VALIDADE_PRIMEIRO_ACESSO_HORAS],
    );
    await registrar(c, { usuarioId: p.fichaUsuarioId, acao: 'primeiro_acesso_gerado' });
  });
  return { ...dados, link: token };
}
