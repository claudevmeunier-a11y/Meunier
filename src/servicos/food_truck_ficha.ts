import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { cifrar, decifrar, cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from './servico';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { DadosPublicacaoFoodTruck } from './publicacao_agenda/food_truck';
import type { CategoriaFoodTruck } from './food_truck';
import { urlCardapioPdf } from './food_truck_cardapio';

export const TIPOS_ALIMENTO = {
  acai: 'Açaí',
  batata: 'Batatas',
  bebidas: 'Bebidas',
  cachorro_quente: 'Cachorro-quente',
  cafes: 'Cafés',
  caldos: 'Caldos e sopas',
  cervejas: 'Cervejas artesanais',
  chocolates: 'Chocolates',
  churros: 'Churros',
  arabe: 'Comida árabe',
  japonesa: 'Comida japonesa',
  mexicana: 'Comida mexicana',
  mineira: 'Comida mineira',
  nordestina: 'Comida nordestina',
  crepe: 'Crepes',
  curau: 'Curau',
  doces: 'Doces, bolos e sobremesas',
  empanadas: 'Empanadas',
  esfiha: 'Esfihas e quibes',
  espetos: 'Espetos e churrasco',
  embutidos: 'Frios e embutidos',
  frutos_mar: 'Frutos do mar',
  hortifruti: 'Hortifruti',
  lanches: 'Lanches e hambúrgueres',
  linguica: 'Linguiça artesanal',
  massas: 'Massas',
  mel: 'Mel e produtos naturais',
  paes: 'Pães',
  pamonha_milho: 'Pamonha e milho',
  pastel: 'Pastéis',
  pipoca: 'Pipoca',
  pizza: 'Pizza',
  pudim: 'Pudins',
  queijos: 'Queijos',
  salgadinhos: 'Salgadinhos',
  sorvete: 'Sorvetes e paletas',
  tapioca: 'Tapioca',
  vinhos: 'Vinhos',
  wraps: 'Wraps',
  outros: 'Outros',
} as const;
export type TipoAlimento = keyof typeof TIPOS_ALIMENTO;

export function validarTiposAlimento(valores: string[]): TipoAlimento[] {
  const unicos = [...new Set(valores)];
  if (unicos.length === 0) throw new ErroValidacao('Selecione pelo menos um tipo de comida.');
  if (unicos.some((v) => !Object.hasOwn(TIPOS_ALIMENTO, v))) throw new ErroValidacao('Selecione tipos de comida válidos.');
  return unicos as TipoAlimento[];
}

/**
 * Tipo principal: o que o Food Truck é, não tudo o que vende. Decide a regra de um tipo por dia.
 * De 1 a 2 — quem é dos dois (churros e pastéis) declara os dois e colide com os dois grupos.
 */
export function validarTiposPrincipais(valores: string[]): TipoAlimento[] {
  const unicos = [...new Set(valores)];
  if (unicos.length === 0) throw new ErroValidacao('Escolha o tipo principal do seu Food Truck.');
  if (unicos.length > 2) throw new ErroValidacao('Escolha no máximo 2 tipos principais. Eles dizem o que o seu Food Truck é, não tudo o que ele vende.');
  if (unicos.some((v) => !Object.hasOwn(TIPOS_ALIMENTO, v))) throw new ErroValidacao('Selecione tipos principais válidos.');
  return unicos as TipoAlimento[];
}

export function rotulosTiposAlimento(valores: readonly TipoAlimento[]): string {
  return valores.map((v) => TIPOS_ALIMENTO[v]).filter(Boolean).join(', ') || 'Não classificado';
}

export type FichaFoodTruck = {
  nome: string;
  tipoComida: CategoriaFoodTruck;
  /** O que o Food Truck é (1 ou 2). Decide a regra de um tipo por dia. */
  tiposPrincipais: TipoAlimento[];
  tiposAlimento: TipoAlimento[];
  descricao: string;
  whatsapp: string;
  cardapioUrl: string | null;
  /** Cardápio em PDF (alternativa ao link): nome do arquivo e link público. */
  cardapioPdfNome: string | null;
  cardapioPdfUrl: string | null;
  responsavelNome: string;
  cpfFinal: string;
  /** CPF mascarado para exibição: 3 primeiros e 2 últimos dígitos (286.***.***-55). */
  cpfMascarado: string;
  endereco: string;
  placa: string;
  tipoVeiculo: TipoVeiculo | null;
  marcaVeiculo: string | null;
  modeloVeiculo: string | null;
  corVeiculo: string | null;
  documentoNome: string | null;
  comercial: DadosComerciais;
  situacaoCadastro: 'em_analise' | 'aprovado' | 'correcao';
  motivoCorrecao: string | null;
  /** Horário de atendimento escolhido pelo fornecedor (HH:MM). Null: usa a faixa da Parametrização. */
  horario: { inicio: string; fim: string } | null;
};

/** Dados comerciais opcionais, usados na publicação da Agenda Oficial (somente os autorizados). */
export type DadosComerciais = {
  especialidade: string | null;
  instagram: string | null;
  formasPagamento: string[];
  aceitaEncomendas: boolean | null;
  fazEntrega: boolean | null;
  observacaoComercial: string | null;
  /** O fornecedor autoriza divulgar o WhatsApp na Agenda Oficial. */
  whatsappDivulgacao: boolean;
};

export const FORMAS_PAGAMENTO = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito', credito: 'Cartão de crédito', vale_refeicao: 'Vale-refeição' } as const;

export const COMERCIAL_VAZIO: DadosComerciais = {
  especialidade: null, instagram: null, formasPagamento: [], aceitaEncomendas: null, fazEntrega: null, observacaoComercial: null, whatsappDivulgacao: false,
};

/** Valida os dados comerciais opcionais. Campo vazio vira null. */
export function validarComercial(d: {
  especialidade?: string; instagram?: string; formasPagamento?: string[]; aceitaEncomendas?: string; fazEntrega?: string;
  observacaoComercial?: string; whatsappDivulgacao?: boolean;
}): DadosComerciais {
  const especialidade = (d.especialidade ?? '').trim();
  if (especialidade.length > 60) throw new ErroValidacao('Especialidade: até 60 caracteres');
  const instagram = (d.instagram ?? '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) throw new ErroValidacao('Instagram inválido (use o @ do perfil, ex.: @meufoodtruck)');
  const formas = [...new Set(d.formasPagamento ?? [])];
  if (formas.some((f) => !(f in FORMAS_PAGAMENTO))) throw new ErroValidacao('Forma de pagamento inválida');
  const simNao = (v?: string) => (v === 'sim' ? true : v === 'nao' ? false : null);
  const observacao = (d.observacaoComercial ?? '').trim();
  if (observacao.length > 200) throw new ErroValidacao('Observação sobre encomendas e entrega: até 200 caracteres');
  return {
    especialidade: especialidade || null,
    instagram: instagram || null,
    formasPagamento: formas,
    aceitaEncomendas: simNao(d.aceitaEncomendas),
    fazEntrega: simNao(d.fazEntrega),
    observacaoComercial: observacao || null,
    whatsappDivulgacao: d.whatsappDivulgacao === true,
  };
}

export type DadosFicha = {
  nome: string; tipoComida: CategoriaFoodTruck; descricao: string; whatsapp: string; cardapioUrl: string | null;
  responsavelNome: string; cpf: string; endereco: string; placa: string;
  tipoVeiculo: string; marcaVeiculo: string; modeloVeiculo: string; corVeiculo: string;
};

export const TIPOS_VEICULO = { caminhao: 'Caminhão', van: 'Van', utilitario: 'Utilitário', carro: 'Carro', outro: 'Outro' } as const;
/** Sugestões do campo cor; outra cor pode ser digitada. */
export const CORES_VEICULO = ['Branco', 'Preto', 'Prata', 'Cinza', 'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Laranja', 'Marrom', 'Bege', 'Rosa', 'Roxo'] as const;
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
  corVeiculo: string;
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
  const corVeiculo = (d.corVeiculo ?? '').trim();
  if (corVeiculo.length < 1 || corVeiculo.length > 30) throw new ErroValidacao('Informe a cor do veículo (até 30 caracteres)');
  return {
    nome, tipoComida: d.tipoComida as CategoriaFoodTruck, descricao, whatsapp, cardapioUrl: cardapio || null,
    responsavelNome, cpf, endereco, placa, tipoVeiculo, marcaVeiculo, modeloVeiculo, corVeiculo,
  };
}

export async function lerFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<FichaFoodTruck | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT nome, tipo_comida, tipos_alimento, tipos_principais, descricao, whatsapp, cardapio_url, cardapio_pdf_nome, responsavel_nome, cpf_cifrado, endereco, placa, documento_nome,
              tipo_veiculo, marca_veiculo, modelo_veiculo, cor_veiculo, especialidade, instagram, formas_pagamento,
              aceita_encomendas, faz_entrega, observacao_comercial, whatsapp_divulgacao, situacao_cadastro, motivo_correcao,
              to_char(hora_inicio, 'HH24:MI') AS hi, to_char(hora_fim, 'HH24:MI') AS hf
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
    tiposPrincipais: l.tipos_principais ?? [],
    tiposAlimento: l.tipos_alimento ?? [],
    descricao: l.descricao,
    whatsapp: l.whatsapp,
    cardapioUrl: l.cardapio_url,
    cardapioPdfNome: l.cardapio_pdf_nome ?? null,
    cardapioPdfUrl: l.cardapio_pdf_nome ? urlCardapioPdf(organizacaoId, usuarioId) : null,
    responsavelNome: l.responsavel_nome ?? '',
    cpfFinal: cpf.slice(-2),
    cpfMascarado: cpf.replace(/\D/g, '').length === 11 ? `${cpf.replace(/\D/g, '').slice(0, 3)}.***.***-${cpf.replace(/\D/g, '').slice(-2)}` : '',
    endereco: l.endereco ?? '',
    placa: l.placa ?? '',
    tipoVeiculo: (l.tipo_veiculo as TipoVeiculo | null) ?? null,
    marcaVeiculo: l.marca_veiculo ?? null,
    modeloVeiculo: l.modelo_veiculo ?? null,
    corVeiculo: l.cor_veiculo ?? null,
    documentoNome: l.documento_nome,
    comercial: {
      especialidade: l.especialidade ?? null,
      instagram: l.instagram ?? null,
      formasPagamento: (l.formas_pagamento as string[] | null) ?? [],
      aceitaEncomendas: l.aceita_encomendas ?? null,
      fazEntrega: l.faz_entrega ?? null,
      observacaoComercial: l.observacao_comercial ?? null,
      whatsappDivulgacao: Boolean(l.whatsapp_divulgacao),
    },
    situacaoCadastro: l.situacao_cadastro,
    motivoCorrecao: l.motivo_correcao ?? null,
    horario: l.hi && l.hf ? { inicio: l.hi, fim: l.hf } : null,
  };
}

export async function salvarFicha(
  pool: pg.Pool,
  organizacaoId: string,
  usuarioId: string,
  dados: {
    nome: string; tipoComida: string; descricao: string; whatsapp: string; cardapioUrl?: string;
    responsavelNome: string; cpf: string; endereco: string; placa: string;
    tipoVeiculo: string; marcaVeiculo: string; modeloVeiculo: string; corVeiculo: string;
    /** Seleção comercial independente da categoria de vaga. */
    tiposAlimento?: string[];
    tiposPrincipais?: string[];
    /** Aceite do regulamento do Food Truck. Obrigatório na criação da ficha. */
    aceiteRegulamento?: boolean;
    /** Dados comerciais opcionais. Sem eles, os valores atuais são mantidos. */
    comercial?: DadosComerciais;
    /** Campos retirados do portal; mantém os valores existentes em edições pelo fornecedor. */
    preservarEspecialidadeEntrega?: boolean;
    preservarDescricaoEncomendas?: boolean;
    somenteDocumentoPdf?: boolean;
    /** Horário enviado no mesmo formulário; ausente conserva o horário existente. */
    horario?: { inicio: string; fim: string };
    removerDocumento?: boolean;
    /** Cardápio em PDF: substituir (cardapioPdf) ou excluir. Ausentes mantêm o atual. */
    cardapioPdf?: { nome: string; dados: Buffer };
    removerCardapioPdf?: boolean;
  },
  documento?: { nome: string; dados: Buffer },
): Promise<void> {
  if (dados.cardapioPdf && dados.removerCardapioPdf) throw new ErroValidacao('Escolha substituir ou excluir o cardápio em PDF, não os dois.');
  if (dados.cardapioPdf) {
    if (dados.cardapioPdf.dados.length === 0 || dados.cardapioPdf.dados.length > LIMITE_BYTES_DOCUMENTO_FICHA) throw new ErroValidacao('O cardápio em PDF deve ter até 5 MB');
    if (tipoDocumentoReal(dados.cardapioPdf.dados) !== 'application/pdf') throw new ErroValidacao('O cardápio deve ser um arquivo PDF.');
  }
  const tiposAlimento = dados.tiposAlimento === undefined ? undefined : validarTiposAlimento(dados.tiposAlimento);
  const tiposPrincipais = dados.tiposPrincipais === undefined ? undefined : validarTiposPrincipais(dados.tiposPrincipais);
  // O aceite do regulamento é obrigatório só na criação da ficha.
  const aceite = dados.aceiteRegulamento === true;
  let tipoDoc: string | null = null;
  if (documento && dados.removerDocumento) throw new ErroValidacao('Escolha substituir ou excluir o documento, não os dois.');
  if (documento) {
    if (documento.dados.length === 0 || documento.dados.length > LIMITE_BYTES_DOCUMENTO_FICHA) {
      throw new ErroValidacao('O documento deve ter até 5 MB');
    }
    tipoDoc = tipoDocumentoReal(documento.dados);
    if (dados.somenteDocumentoPdf && tipoDoc !== 'application/pdf') throw new ErroValidacao('Formato não aceito. Anexe um documento PDF.');
    if (!tipoDoc) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG ou PNG');
  }
  await comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    const existente = await c.query(
      'SELECT tipo_comida, cpf_cifrado, descricao FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2 FOR UPDATE',
      [organizacaoId, usuarioId],
    );
    if (!existente.rows[0] && !aceite) throw new ErroValidacao(MENSAGEM_ACEITE_REGULAMENTO);
    const atual = existente.rows[0];
    let horario: ReturnType<typeof validarHorarioFornecedor> | undefined;
    if (dados.horario !== undefined) {
      const par = (await c.query('SELECT hora_inicio, hora_fim FROM servicos.parametros_food_truck WHERE organizacao_id = $1', [organizacaoId])).rows[0];
      horario = validarHorarioFornecedor(dados.horario.inicio, dados.horario.fim, { horaInicio: par?.hora_inicio ?? 18, horaFim: par?.hora_fim ?? 22 });
    }
    // Categoria da ficha já criada só pode ser alterada pela Administração.
    // CPF em branco no formulário de edição mantém o CPF já cadastrado.
    const f = validarFicha({ ...dados, tipoComida: atual?.tipo_comida ?? dados.tipoComida,
      descricao: dados.preservarDescricaoEncomendas ? (atual?.descricao?.trim() || rotulosTiposAlimento(tiposAlimento ?? [])) : dados.descricao,
      cpf: dados.cpf.trim() || (atual?.cpf_cifrado ? decifrar(atual.cpf_cifrado) : '') });
    await c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, cardapio_url,
                                                responsavel_nome, cpf_cifrado, endereco, placa, regulamento_aceito_em,
                                                tipo_veiculo, marca_veiculo, modelo_veiculo, cor_veiculo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CASE WHEN $12::boolean THEN now() END, $13, $14, $15, $16)
       ON CONFLICT (organizacao_id, usuario_id)
       DO UPDATE SET nome = EXCLUDED.nome, descricao = EXCLUDED.descricao,
                     whatsapp = EXCLUDED.whatsapp, cardapio_url = EXCLUDED.cardapio_url,
                     responsavel_nome = EXCLUDED.responsavel_nome, cpf_cifrado = EXCLUDED.cpf_cifrado,
                     endereco = EXCLUDED.endereco, placa = EXCLUDED.placa, tipo_veiculo = EXCLUDED.tipo_veiculo,
                     marca_veiculo = EXCLUDED.marca_veiculo, modelo_veiculo = EXCLUDED.modelo_veiculo, cor_veiculo = EXCLUDED.cor_veiculo, atualizado_em = now(),
                     -- Correção enviada pelo fornecedor volta para análise da Administração.
                     situacao_cadastro = CASE WHEN fichas_food_truck.situacao_cadastro = 'correcao' THEN 'em_analise' ELSE fichas_food_truck.situacao_cadastro END`,
      [organizacaoId, usuarioId, f.nome, f.tipoComida, f.descricao, f.whatsapp, f.cardapioUrl,
        f.responsavelNome, atual?.cpf_cifrado && decifrar(atual.cpf_cifrado) === f.cpf ? atual.cpf_cifrado : cifrar(f.cpf), f.endereco, f.placa, aceite, f.tipoVeiculo, f.marcaVeiculo, f.modeloVeiculo, f.corVeiculo],
    );
    if (tiposPrincipais !== undefined) {
      await c.query('UPDATE servicos.fichas_food_truck SET tipos_principais = $3 WHERE organizacao_id = $1 AND usuario_id = $2', [organizacaoId, usuarioId, tiposPrincipais]);
    }
    if (tiposAlimento !== undefined) {
      await c.query('UPDATE servicos.fichas_food_truck SET tipos_alimento = $3 WHERE organizacao_id = $1 AND usuario_id = $2', [organizacaoId, usuarioId, tiposAlimento]);
    }
    if (dados.comercial) {
      const m = dados.comercial;
      await c.query(
        `UPDATE servicos.fichas_food_truck SET especialidade = CASE WHEN $10::boolean THEN especialidade ELSE $3 END, instagram = $4, formas_pagamento = $5, aceita_encomendas = CASE WHEN $11::boolean THEN aceita_encomendas ELSE $6 END,
                faz_entrega = CASE WHEN $10::boolean THEN faz_entrega ELSE $7 END, observacao_comercial = CASE WHEN $11::boolean THEN observacao_comercial ELSE $8 END, whatsapp_divulgacao = $9
          WHERE organizacao_id = $1 AND usuario_id = $2`,
        [organizacaoId, usuarioId, m.especialidade, m.instagram, m.formasPagamento, m.aceitaEncomendas, m.fazEntrega, m.observacaoComercial, m.whatsappDivulgacao, dados.preservarEspecialidadeEntrega === true, dados.preservarDescricaoEncomendas === true],
      );
    }
    if (horario !== undefined) {
      await c.query('UPDATE servicos.fichas_food_truck SET hora_inicio = $3, hora_fim = $4 WHERE organizacao_id = $1 AND usuario_id = $2', [organizacaoId, usuarioId, horario?.inicio ?? null, horario?.fim ?? null]);
      await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_horario', alvoTipo: 'pessoa', alvoId: usuarioId, dados: { horario } });
    }
    if (dados.removerDocumento) {
      const r = await c.query('UPDATE servicos.fichas_food_truck SET documento = NULL, documento_nome = NULL, documento_tipo = NULL, documento_tamanho = NULL WHERE organizacao_id = $1 AND usuario_id = $2 AND documento IS NOT NULL', [organizacaoId, usuarioId]);
      if (r.rowCount) await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_documento_removido', alvoTipo: 'pessoa', alvoId: usuarioId, dados: {} });
    }
    if (dados.removerCardapioPdf) {
      await c.query('UPDATE servicos.fichas_food_truck SET cardapio_pdf = NULL, cardapio_pdf_nome = NULL, cardapio_pdf_tamanho = NULL WHERE organizacao_id = $1 AND usuario_id = $2', [organizacaoId, usuarioId]);
    }
    if (dados.cardapioPdf) {
      await c.query('UPDATE servicos.fichas_food_truck SET cardapio_pdf = $3, cardapio_pdf_nome = $4, cardapio_pdf_tamanho = $5 WHERE organizacao_id = $1 AND usuario_id = $2',
        [organizacaoId, usuarioId, dados.cardapioPdf.dados, dados.cardapioPdf.nome.trim().slice(0, 200) || 'cardapio.pdf', dados.cardapioPdf.dados.length]);
    }
    if (documento && tipoDoc) {
      await c.query(
        `UPDATE servicos.fichas_food_truck SET documento = $3, documento_nome = $4, documento_tipo = $5, documento_tamanho = $6
          WHERE organizacao_id = $1 AND usuario_id = $2`,
        [organizacaoId, usuarioId, cifrarBytes(documento.dados), documento.nome.trim().slice(0, 200) || 'documento', tipoDoc, documento.dados.length],
      );
    }
    await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_salva', alvoTipo: 'pessoa', alvoId: usuarioId, dados: { documento: Boolean(documento), cardapioPdf: dados.cardapioPdf ? 'anexado' : dados.removerCardapioPdf ? 'removido' : undefined, aceiteRegulamento: aceite, comercial: Boolean(dados.comercial), tiposAlimento: tiposAlimento ?? null } });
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

/** Dados autorizados da ficha para a publicação do Food Truck na Agenda Oficial (sem CPF, endereço ou documentos). */
export function dadosPublicacaoDaFicha(f: FichaFoodTruck, data: string): DadosPublicacaoFoodTruck {
  return {
    data,
    nome: f.nome,
    categoria: f.tipoComida,
    descricao: f.descricao,
    especialidade: f.comercial.especialidade,
    // Com PDF anexado, a Agenda Oficial usa o PDF; sem ele, o link informado.
    cardapioUrl: f.cardapioPdfUrl ?? f.cardapioUrl,
    whatsapp: f.whatsapp,
    whatsappDivulgacao: f.comercial.whatsappDivulgacao,
    instagram: f.comercial.instagram,
    formasPagamento: f.comercial.formasPagamento,
    aceitaEncomendas: f.comercial.aceitaEncomendas,
    fazEntrega: f.comercial.fazEntrega,
    observacaoComercial: f.comercial.observacaoComercial,
  };
}

/** Remove o documento de identificação anexado à ficha. Só a própria conta; grava auditoria na mesma transação. */
export async function removerDocumentoFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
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

/** Faixa padrão exibida quando a ficha ainda não tem horário próprio. */
export function horarioPadraoFornecedor(faixa: { horaInicio: number; horaFim: number }): { inicio: string; fim: string } {
  return { inicio: `${String(faixa.horaInicio).padStart(2, '0')}:00`, fim: `${String(faixa.horaFim).padStart(2, '0')}:00` };
}

const HORA_HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/**
 * Valida o horário de atendimento do fornecedor dentro da faixa permitida (horas cheias da Parametrização).
 * Os dois vazios: sem horário próprio (vale a faixa). Devolve null ou o par HH:MM.
 */
export function validarHorarioFornecedor(inicio: string, fim: string, faixa: { horaInicio: number; horaFim: number }): { inicio: string; fim: string } | null {
  const i = inicio.trim();
  const f = fim.trim();
  if (!i && !f) return null;
  if (!HORA_HHMM.test(i) || !HORA_HHMM.test(f)) throw new ErroValidacao('Informe o horário de início e de término.');
  if (f <= i) throw new ErroValidacao('O término deve ser depois do início.');
  const min = `${String(faixa.horaInicio).padStart(2, '0')}:00`;
  const max = faixa.horaFim >= 24 ? '24:00' : `${String(faixa.horaFim).padStart(2, '0')}:00`;
  if (i < min || f > max) throw new ErroValidacao(`O horário deve ficar entre ${faixa.horaInicio}h e ${faixa.horaFim}h.`);
  return { inicio: i, fim: f };
}

/** Grava o horário de atendimento da própria ficha (dentro da faixa da Parametrização). Auditado. */
export async function salvarHorarioFicha(pool: pg.Pool, organizacaoId: string, usuarioId: string, inicio: string, fim: string): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    const par = (await c.query('SELECT hora_inicio, hora_fim FROM servicos.parametros_food_truck WHERE organizacao_id = $1', [organizacaoId])).rows[0];
    const h = validarHorarioFornecedor(inicio, fim, { horaInicio: par?.hora_inicio ?? 18, horaFim: par?.hora_fim ?? 22 });
    const r = await c.query(
      'UPDATE servicos.fichas_food_truck SET hora_inicio = $3, hora_fim = $4 WHERE organizacao_id = $1 AND usuario_id = $2',
      [organizacaoId, usuarioId, h?.inicio ?? null, h?.fim ?? null],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Preencha a ficha antes de informar o horário.');
    await registrar(c, { organizacaoId, usuarioId, acao: 'ficha_food_truck_horario', alvoTipo: 'pessoa', alvoId: usuarioId, dados: { horario: h } });
  });
}

export type EdicaoFichaAdmin = {
  nome: string; tipoComida: string; descricao: string; whatsapp: string; cardapioUrl: string;
  responsavelNome: string;
  /** Dado pessoal: só vem quando a conta pode ver o endereço (food_truck.documentos). Ausente mantém o atual. */
  endereco?: string;
  placa: string;
  tipoVeiculo: string; marcaVeiculo: string; modeloVeiculo: string; corVeiculo: string;
  horaInicio: string; horaFim: string;
  /** Só com food_truck.documentos. Vazio mantém o CPF atual. */
  cpf?: string;
  /** Divulgação na Agenda Oficial (já validada com validarComercial). Ausente mantém a atual. */
  comercial?: DadosComerciais;
};

/**
 * A administração edita a ficha a pedido do fornecedor (food_truck.gerenciar). Nome, categoria, descrição e WhatsApp
 * são obrigatórios; os demais podem ficar vazios (fichas importadas incompletas). CPF só com food_truck.documentos.
 * Não muda a situação da análise nem o aceite do regulamento. Auditoria com os campos alterados (sem valores pessoais).
 */
export async function editarFichaAdmin(pool: pg.Pool, ctx: Contexto, usuarioId: string, d: EdicaoFichaAdmin): Promise<void> {
  const nome = d.nome.trim();
  const descricao = d.descricao.trim();
  const whatsapp = d.whatsapp.replace(/\D/g, '');
  const cardapio = d.cardapioUrl.trim();
  if (nome.length < 1 || nome.length > 200) throw new ErroValidacao('Informe o nome do Food Truck');
  if (!TIPOS.includes(d.tipoComida as CategoriaFoodTruck)) throw new ErroValidacao('Escolha a categoria');
  if (descricao.length < 1 || descricao.length > 500) throw new ErroValidacao('Descreva o que vende (até 500 caracteres)');
  if (!/^[0-9]{10,15}$/.test(whatsapp)) throw new ErroValidacao('Informe o WhatsApp com DDD');
  if (cardapio && (!cardapio.startsWith('https://') || cardapio.length > 500)) throw new ErroValidacao('O link do cardápio deve começar com https://');
  const opc = (v: string, min: number, max: number, msg: string) => {
    const t = v.trim();
    if (!t) return null;
    if (t.length < min || t.length > max) throw new ErroValidacao(msg);
    return t;
  };
  const responsavel = opc(d.responsavelNome, 2, 200, 'Nome do responsável: de 2 a 200 caracteres');
  const enderecoInformado = d.endereco !== undefined;
  const endereco = enderecoInformado ? opc(d.endereco!, 5, 300, 'Endereço: de 5 a 300 caracteres') : null;
  const placaTxt = d.placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (placaTxt && !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placaTxt)) throw new ErroValidacao('Placa inválida (ex.: ABC1D23 ou ABC1234)');
  const tipoVeiculo = d.tipoVeiculo.trim() || null;
  if (tipoVeiculo && !(tipoVeiculo in TIPOS_VEICULO)) throw new ErroValidacao('Tipo de veículo inválido');
  const marca = opc(d.marcaVeiculo, 1, 60, 'Marca do veículo: até 60 caracteres');
  const modelo = opc(d.modeloVeiculo, 1, 60, 'Modelo do veículo: até 60 caracteres');
  const cor = opc(d.corVeiculo, 1, 30, 'Cor do veículo: até 30 caracteres');
  const cpf = (d.cpf ?? '').replace(/\D/g, '');
  if (cpf && !cpfValido(cpf)) throw new ErroValidacao('CPF inválido');

  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    if (cpf || enderecoInformado) await exigir(c, ctx, 'food_truck.documentos');
    const atual = (await c.query(
      `SELECT nome, tipo_comida, descricao, whatsapp, cardapio_url, responsavel_nome, endereco, placa, tipo_veiculo, marca_veiculo, modelo_veiculo, cor_veiculo,
              especialidade, instagram, formas_pagamento, aceita_encomendas, faz_entrega, observacao_comercial, whatsapp_divulgacao,
              to_char(hora_inicio, 'HH24:MI') AS hi, to_char(hora_fim, 'HH24:MI') AS hf
         FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2 FOR UPDATE`,
      [ctx.organizacaoId, usuarioId],
    )).rows[0];
    if (!atual) throw new ErroValidacao('Fornecedor não encontrado.');
    const par = (await c.query('SELECT hora_inicio, hora_fim FROM servicos.parametros_food_truck WHERE organizacao_id = $1', [ctx.organizacaoId])).rows[0];
    const horario = validarHorarioFornecedor(d.horaInicio, d.horaFim, { horaInicio: par?.hora_inicio ?? 18, horaFim: par?.hora_fim ?? 22 });
    const novo: Record<string, unknown> = {
      nome, tipo_comida: d.tipoComida, descricao, whatsapp, cardapio_url: cardapio || null, responsavel_nome: responsavel, endereco: enderecoInformado ? endereco : atual.endereco,
      placa: placaTxt || null, tipo_veiculo: tipoVeiculo, marca_veiculo: marca, modelo_veiculo: modelo, cor_veiculo: cor,
      hi: horario?.inicio ?? null, hf: horario?.fim ?? null,
    };
    const m = d.comercial;
    if (m) Object.assign(novo, {
      especialidade: m.especialidade, instagram: m.instagram, formas_pagamento: m.formasPagamento, aceita_encomendas: m.aceitaEncomendas,
      faz_entrega: m.fazEntrega, observacao_comercial: m.observacaoComercial, whatsapp_divulgacao: m.whatsappDivulgacao,
    });
    const igual = (a: unknown, b: unknown) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a ?? []) === JSON.stringify(b ?? []) : (a ?? null) === b);
    const alterados = Object.keys(novo).filter((k) => !igual(atual[k], novo[k]));
    await c.query(
      `UPDATE servicos.fichas_food_truck SET nome = $3, tipo_comida = $4, descricao = $5, whatsapp = $6, cardapio_url = $7, responsavel_nome = $8,
              endereco = $9, placa = $10, tipo_veiculo = $11, marca_veiculo = $12, modelo_veiculo = $13, cor_veiculo = $14,
              hora_inicio = $15, hora_fim = $16, atualizado_em = now()${cpf ? ', cpf_cifrado = $17' : ''}
        WHERE organizacao_id = $1 AND usuario_id = $2`,
      [ctx.organizacaoId, usuarioId, nome, d.tipoComida, descricao, whatsapp, cardapio || null, responsavel, enderecoInformado ? endereco : atual.endereco, placaTxt || null,
        tipoVeiculo, marca, modelo, cor, horario?.inicio ?? null, horario?.fim ?? null, ...(cpf ? [cifrar(cpf)] : [])],
    );
    if (m) {
      await c.query(
        `UPDATE servicos.fichas_food_truck SET especialidade = $3, instagram = $4, formas_pagamento = $5, aceita_encomendas = $6,
                faz_entrega = $7, observacao_comercial = $8, whatsapp_divulgacao = $9
          WHERE organizacao_id = $1 AND usuario_id = $2`,
        [ctx.organizacaoId, usuarioId, m.especialidade, m.instagram, m.formasPagamento, m.aceitaEncomendas, m.fazEntrega, m.observacaoComercial, m.whatsappDivulgacao],
      );
    }
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_food_truck_editada_pela_administracao', alvoTipo: 'pessoa', alvoId: usuarioId,
      dados: { campos: [...alterados.map((k) => (k === 'hi' || k === 'hf' ? 'horario' : k)), ...(cpf ? ['cpf'] : [])].filter((v, i, a) => a.indexOf(v) === i) },
    });
  });
}

/** Dados públicos do fornecedor de uma visita, para a tela de detalhes da agenda (sem CPF, endereço ou documentos). Exige agenda.ver. */
export async function fichaPublicaDaVisita(pool: pg.Pool, ctx: Contexto, visitaId: string): Promise<(DadosPublicacaoFoodTruck & { tiposAlimento: string }) | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitaId)) return null;
  const visita = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    return (await c.query("SELECT agendado_por, to_char(data, 'YYYY-MM-DD') AS data FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND id = $2", [ctx.organizacaoId, visitaId])).rows[0] as { agendado_por: string; data: string } | undefined;
  });
  if (!visita) return null;
  const f = await lerFicha(pool, ctx.organizacaoId, visita.agendado_por);
  if (!f) return null;
  return { ...dadosPublicacaoDaFicha(f, visita.data), tiposAlimento: rotulosTiposAlimento(f.tiposAlimento) };
}
