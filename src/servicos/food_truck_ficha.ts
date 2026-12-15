import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { cifrar, decifrar, cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from './servico';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { CategoriaFoodTruck } from './food_truck';

export type FichaFoodTruck = {
  nome: string;
  tipoComida: CategoriaFoodTruck;
  descricao: string;
  whatsapp: string;
  cardapioUrl: string | null;
  responsavelNome: string;
  cpfFinal: string;
  endereco: string;
  placa: string;
  tipoVeiculo: TipoVeiculo | null;
  marcaVeiculo: string | null;
  modeloVeiculo: string | null;
  documentoNome: string | null;
  situacaoCadastro: 'em_analise' | 'aprovado' | 'correcao';
  motivoCorrecao: string | null;
};

export type DadosFicha = {
  nome: string; tipoComida: CategoriaFoodTruck; descricao: string; whatsapp: string; cardapioUrl: string | null;
  responsavelNome: string; cpf: string; endereco: string; placa: string;
  tipoVeiculo: string; marcaVeiculo: string; modeloVeiculo: string;
};

export const TIPOS_VEICULO = { caminhao: 'Caminhão', van: 'Van', utilitario: 'Utilitário', carro: 'Carro', outro: 'Outro' } as const;
export type TipoVeiculo = keyof typeof TIPOS_VEICULO;

export const MENSAGEM_ACEITE_REGULAMENTO = 'Para concluir o cadastro, leia e aceite o regulamento do Food Truck.';

export const LIMITE_BYTES_DOCUMENTO_FICHA = 5 * 1024 * 1024;

/** Confere os dígitos verificadores do CPF. */
export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(cpf[n])) return false;
  }
  return true;
}

const TIPOS: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];

/** Valida e normaliza os dados da ficha. Lança ErroValidacao com a mensagem para a pessoa. */
export function validarFicha(d: {
  nome: string;
  tipoComida: string;
  descricao: string;
  whatsapp: string;
  cardapioUrl?: string;
  responsavelNome: string;
  cpf: string;
  endereco: string;
  placa: string;
  tipoVeiculo: string;
  marcaVeiculo: string;
  modeloVeiculo: string;
}): DadosFicha {
  const nome = d.nome.trim();
  const descricao = d.descricao.trim();
  const whatsapp = d.whatsapp.replace(/\D/g, '');
  const cardapio = (d.cardapioUrl ?? '').trim();
  if (nome.length < 1 || nome.length > 200) throw new ErroValidacao('Informe o nome do Food Truck');
  if (!TIPOS.includes(d.tipoComida as CategoriaFoodTruck)) throw new ErroValidacao('Escolha o tipo de comida');
  if (descricao.length < 1 || descricao.length > 500) throw new ErroValidacao('Descreva o que vende (até 500 caracteres)');
  if (!/^[0-9]{10,15}$/.test(whatsapp)) throw new ErroValidacao('Informe o WhatsApp com DDD, só números (ex.: 19999990000)');
  if (cardapio && (!cardapio.startsWith('https://') || cardapio.length > 500)) {
    throw new ErroValidacao('O link do cardápio deve começar com https:// (até 500 caracteres)');
  }
  const responsavelNome = d.responsavelNome.trim();
  const cpf = d.cpf.replace(/\D/g, '');
  const endereco = d.endereco.trim();
  const placa = d.placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (responsavelNome.length < 2 || responsavelNome.length > 200) throw new ErroValidacao('Informe o nome do responsável');
  if (!cpfValido(cpf)) throw new ErroValidacao('CPF inválido');
  if (endereco.length < 5 || endereco.length > 300) throw new ErroValidacao('Informe o endereço completo');
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) throw new ErroValidacao('Placa inválida (ex.: ABC1D23 ou ABC1234)');
  const tipoVeiculo = d.tipoVeiculo?.trim() ?? '';
  if (!(tipoVeiculo in TIPOS_VEICULO)) throw new ErroValidacao('Escolha o tipo do veículo');
  const marcaVeiculo = (d.marcaVeiculo ?? '').trim();
  const modeloVeiculo = (d.modeloVeiculo ?? '').trim();
  if (marcaVeiculo.length < 1 || marcaVeiculo.length > 60) throw new ErroValidacao('Informe a marca do veículo');
  if (modeloVeiculo.length < 1 || modeloVeiculo.length > 60) throw new ErroValidacao('Informe o modelo do veículo');
  return {
    nome, tipoComida: d.tipoComida as CategoriaFoodTruck, descricao, whatsapp, cardapioUrl: cardapio || null,
    responsavelNome, cpf, endereco, placa, tipoVeiculo, marcaVeiculo, modeloVeiculo,
  };
}

export async function lerFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<FichaFoodTruck | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT nome, tipo_comida, descricao, whatsapp, cardapio_url, responsavel_nome, cpf_cifrado, endereco, placa, documento_nome,
              tipo_veiculo, marca_veiculo, modelo_veiculo, situacao_cadastro, motivo_correcao
         FROM servicos.fichas_food_truck WHERE usuario_id = $1`,
      [usuarioId],
    ),
  );
  const l = r.rows[0];
  if (!l) return null;
  const cpf = l.cpf_cifrado ? decifrar(l.cpf_cifrado) : '';
  return {
    nome: l.nome,
    tipoComida: l.tipo_comida,
    descricao: l.descricao,
    whatsapp: l.whatsapp,
    cardapioUrl: l.cardapio_url,
    responsavelNome: l.responsavel_nome ?? '',
    cpfFinal: cpf.slice(-2),
    endereco: l.endereco ?? '',
    placa: l.placa ?? '',
    tipoVeiculo: (l.tipo_veiculo as TipoVeiculo | null) ?? null,
    marcaVeiculo: l.marca_veiculo ?? null,
    modeloVeiculo: l.modelo_veiculo ?? null,
    documentoNome: l.documento_nome,
    situacaoCadastro: l.situacao_cadastro,
    motivoCorrecao: l.motivo_correcao ?? null,
  };
}

export async function salvarFicha(
  pool: pg.Pool,
  organizacaoId: string,
  usuarioId: string,
  dados: {
    nome: string; tipoComida: string; descricao: string; whatsapp: string; cardapioUrl?: string;
    responsavelNome: string; cpf: string; endereco: string; placa: string;
    tipoVeiculo: string; marcaVeiculo: string; modeloVeiculo: string;
    /** Aceite do regulamento do Food Truck. Obrigatório na criação da ficha. */
    aceiteRegulamento?: boolean;
  },
  documento?: { nome: string; dados: Buffer },
): Promise<void> {
  const f = validarFicha(dados);
  // O aceite do regulamento é obrigatório só na criação da ficha.
  const aceite = dados.aceiteRegulamento === true;
  let tipoDoc: string | null = null;
  if (documento) {
    if (documento.dados.length === 0 || documento.dados.length > LIMITE_BYTES_DOCUMENTO_FICHA) {
      throw new ErroValidacao('O documento deve ter até 5 MB');
    }
    tipoDoc = tipoDocumentoReal(documento.dados);
    if (!tipoDoc) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG ou PNG');
  }
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const existente = await c.query(
      'SELECT 1 FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2',
      [organizacaoId, usuarioId],
    );
    if (!existente.rows[0] && !aceite) throw new ErroValidacao(MENSAGEM_ACEITE_REGULAMENTO);
    await c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, cardapio_url,
                                                responsavel_nome, cpf_cifrado, endereco, placa, regulamento_aceito_em,
                                                tipo_veiculo, marca_veiculo, modelo_veiculo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CASE WHEN $12::boolean THEN now() END, $13, $14, $15)
       ON CONFLICT (organizacao_id, usuario_id)
       DO UPDATE SET nome = EXCLUDED.nome, tipo_comida = EXCLUDED.tipo_comida, descricao = EXCLUDED.descricao,
                     whatsapp = EXCLUDED.whatsapp, cardapio_url = EXCLUDED.cardapio_url,
                     responsavel_nome = EXCLUDED.responsavel_nome, cpf_cifrado = EXCLUDED.cpf_cifrado,
                     endereco = EXCLUDED.endereco, placa = EXCLUDED.placa, tipo_veiculo = EXCLUDED.tipo_veiculo,
                     marca_veiculo = EXCLUDED.marca_veiculo, modelo_veiculo = EXCLUDED.modelo_veiculo, atualizado_em = now(),
                     -- Correção enviada pelo fornecedor volta para análise da Administração.
                     situacao_cadastro = CASE WHEN fichas_food_truck.situacao_cadastro = 'correcao' THEN 'em_analise' ELSE fichas_food_truck.situacao_cadastro END`,
      [organizacaoId, usuarioId, f.nome, f.tipoComida, f.descricao, f.whatsapp, f.cardapioUrl,
        f.responsavelNome, cifrar(f.cpf), f.endereco, f.placa, aceite, f.tipoVeiculo, f.marcaVeiculo, f.modeloVeiculo],
    );
    if (documento && tipoDoc) {
      await c.query(
        `UPDATE servicos.fichas_food_truck SET documento = $3, documento_nome = $4, documento_tipo = $5, documento_tamanho = $6
          WHERE organizacao_id = $1 AND usuario_id = $2`,
        [organizacaoId, usuarioId, cifrarBytes(documento.dados), documento.nome.trim().slice(0, 200) || 'documento', tipoDoc, documento.dados.length],
      );
    }
    await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_salva', alvoTipo: 'pessoa', alvoId: usuarioId, dados: { documento: Boolean(documento), aceiteRegulamento: aceite } });
  });
}

/** Abre o documento de identificação. Só a administração (food_truck.documentos). Cada abertura fica na auditoria. */
export async function baixarDocumentoFicha(
  pool: pg.Pool,
  ctx: Contexto,
  usuarioAlvoId: string,
  modo: 'visualizar' | 'baixar' = 'baixar',
): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.documentos');
    const r = await c.query(
      'SELECT documento, documento_nome, documento_tipo FROM servicos.fichas_food_truck WHERE usuario_id = $1',
      [usuarioAlvoId],
    );
    const l = r.rows[0];
    if (!l || !l.documento) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_food_truck_documento_aberto', alvoTipo: 'pessoa', alvoId: usuarioAlvoId, dados: { modo } });
    return { nome: l.documento_nome as string, tipo: l.documento_tipo as string, dados: decifrarBytes(l.documento as Buffer) };
  });
}

/** Texto da descrição do evento, montado a partir da ficha. */
export function descricaoEvento(f: FichaFoodTruck): string {
  const linhas = [
    `Tipo: ${f.tipoComida}`,
    `O que vende: ${f.descricao}`,
    `WhatsApp: https://wa.me/55${f.whatsapp}`,
  ];
  if (f.cardapioUrl) linhas.push(`Cardápio: ${f.cardapioUrl}`);
  linhas.push('Horário: 18h às 22h');
  return linhas.join('\n');
}

/** Remove o documento de identificação anexado à ficha. Só a própria conta; grava auditoria na mesma transação. */
export async function removerDocumentoFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.fichas_food_truck SET documento = NULL, documento_nome = NULL, documento_tipo = NULL, documento_tamanho = NULL
        WHERE organizacao_id = $1 AND usuario_id = $2 AND documento IS NOT NULL`,
      [organizacaoId, usuarioId],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Não há documento anexado para excluir.');
    await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_documento_removido', alvoTipo: 'pessoa', alvoId: usuarioId, dados: {} });
  });
}

/** Endereço guardado em um campo só, com as partes separadas por " | ". */
export const SEPARADOR_ENDERECO = ' | ';

export function montarEndereco(partes: { rua: string; numero: string; bairro: string; cidade: string }): string {
  return [partes.rua, partes.numero, partes.bairro, partes.cidade].map((p) => p.trim()).join(SEPARADOR_ENDERECO);
}

/** Separa o endereço guardado. Cadastros antigos (texto livre) ficam todos em "rua". */
export function partesEndereco(endereco: string | undefined): { rua: string; numero: string; bairro: string; cidade: string } {
  const texto = endereco ?? '';
  const p = texto.split(SEPARADOR_ENDERECO);
  if (p.length !== 4) return { rua: texto, numero: '', bairro: '', cidade: '' };
  return { rua: p[0], numero: p[1], bairro: p[2], cidade: p[3] };
}
