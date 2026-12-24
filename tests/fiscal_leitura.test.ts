import { describe, expect, it } from 'vitest';
import {
  CNPJ_ASSOCIACAO,
  competenciaDe,
  lerChaveAcesso,
  lerCnpjEmitente,
  lerData,
  lerDocumento,
  lerEmissao,
  lerNumero,
  lerSobRotulo,
  lerTipo,
  lerValor,
  lerValorTotal,
  lerVencimento,
} from '../src/fiscal/leitura';

/** Trecho da fatura de locação que a Makfil manda todo mês, com o espaçamento do original. */
const FATURA_MAKFIL = `                MAKFIL EQUIPAMENTOS PARA CONSTRUÇÃO E INDUSTRIA LTDA   FATURA - CONTROLE
                      R. ROQUE DE CAMPOS TEIXEIRA, 200                  DE LOCAÇÃO DE BENS
                            CNPJ (MF): 74.510.785/0001-89
                                                                        Nº    ND-236237
PERÍODO DE REFERÊNCIA              NATUREZA DA OPERAÇÃO                 DATA DE EMISSÃO
30 Dias : 12/12/2026 - 10/01/2027  LOCAÇÃO BENS MÓVEIS                    21/12/2026
TOMADOR - RAZÃO SOCIAL                                     C.N.P.J / CPF
ASSOCIACAO GOLDEN PARK RESIDENCE                           10.864.303/0001-06
Parcelas
Vencimento 10/01/2027 R$ 256,67                                   VALOR TOTAL
                                                                      R$ 256,67`;

describe('datas', () => {
  it('lê o formato brasileiro', () => {
    expect(lerData('21/12/2026')).toBe('2026-12-21');
    expect(lerData('01-02-2027')).toBe('2027-02-01');
  });

  it('recusa uma data que não existe', () => {
    expect(lerData('31/02/2026')).toBeNull();
    expect(lerData('sem data')).toBeNull();
  });
});

describe('valores', () => {
  it('lê o formato brasileiro, com ponto agrupando milhar', () => {
    expect(lerValor('1.234,56')).toBe(1234.56);
    expect(lerValor('256,67')).toBe(256.67);
    expect(lerValor('153.290,00')).toBe(153290);
  });

  it('não confunde data com valor', () => {
    expect(lerValor('21/12/2026')).toBeNull();
  });
});

describe('identificação do emitente', () => {
  it('pega o CNPJ do emitente, não o da associação', () => {
    expect(lerCnpjEmitente(FATURA_MAKFIL)).toBe('74510785000189');
  });

  it('devolve vazio quando só há o CNPJ da associação', () => {
    expect(lerCnpjEmitente(`Tomador 10.864.303/0001-06`)).toBe('');
  });

  it('conhece o CNPJ da associação', () => {
    expect(CNPJ_ASSOCIACAO).toBe('10864303000106');
  });
});

describe('chave de acesso', () => {
  it('lê os 44 dígitos mesmo impressos em grupos', () => {
    const chave = '3526 1274 5107 8500 0189 5500 1000 0149 4712 3456 7890';
    expect(lerChaveAcesso(`DANFE ${chave}`)).toBe('35261274510785000189550010000149471234567890'.slice(0, 44));
  });

  it('devolve vazio quando não há chave', () => {
    expect(lerChaveAcesso(FATURA_MAKFIL)).toBe('');
  });
});

describe('tipo do documento', () => {
  it('reconhece a fatura de locação', () => {
    expect(lerTipo(FATURA_MAKFIL, 'MAKFIL_ND_236237-mesc.pdf')).toBe('fatura');
  });

  it('reconhece a nota de serviço antes da de produto', () => {
    expect(lerTipo('NOTA FISCAL DE SERVIÇOS ELETRÔNICA - NFS-e', 'nfse.pdf')).toBe('nfse');
  });

  it('reconhece o DANFE', () => {
    expect(lerTipo('DANFE Documento Auxiliar da Nota Fiscal Eletrônica', 'danfe.pdf')).toBe('nfe');
  });

  it('cai em outro quando o documento não se nomeia', () => {
    expect(lerTipo('comprovante qualquer', 'arquivo.pdf')).toBe('outro');
  });
});

describe('campos rotulados', () => {
  it('lê emissão, vencimento, número e total da fatura real', () => {
    expect(lerEmissao(FATURA_MAKFIL)).toBe('2026-12-21');
    expect(lerVencimento(FATURA_MAKFIL)).toBe('2027-01-10');
    expect(lerNumero(FATURA_MAKFIL)).toBe('ND-236237');
    expect(lerValorTotal(FATURA_MAKFIL)).toBe(256.67);
  });

  it('não inventa emissão quando o rótulo não existe', () => {
    expect(lerEmissao('documento de 21/12/2026 sem rótulo')).toBeNull();
  });

  it('não inventa valor quando nada se chama total', () => {
    expect(lerValorTotal('item avulso R$ 99,90')).toBeNull();
  });
});

describe('competência', () => {
  it('é o mês da emissão', () => {
    expect(competenciaDe('2026-12-21')).toBe('2026-12-01');
  });

  it('é nula sem emissão', () => {
    expect(competenciaDe(null)).toBeNull();
  });
});

describe('leitura completa', () => {
  it('lê a fatura real sem pendência', () => {
    const d = lerDocumento(FATURA_MAKFIL, 'MAKFIL_ND_236237-mesc.pdf');
    expect(d.tipo).toBe('fatura');
    expect(d.emitenteNome).toContain('MAKFIL');
    expect(d.emitenteCnpj).toBe('74510785000189');
    expect(d.numero).toBe('ND-236237');
    expect(d.valor).toBe(256.67);
    expect(d.vencimento).toBe('2027-01-10');
    expect(d.pendencia).toBe('');
  });

  it('aponta o que faltou em vez de chutar', () => {
    const d = lerDocumento('papel sem nada reconhecível', 'x.pdf');
    expect(d.pendencia).toContain('emissão');
    expect(d.pendencia).toContain('valor');
    expect(d.pendencia).toContain('CNPJ do emitente');
    expect(d.valor).toBeNull();
  });
});

describe('leitura por coluna', () => {
  const TABELA = `PERÍODO DE REFERÊNCIA              NATUREZA               DATA DE EMISSÃO
30 Dias : 12/12/2026 - 10/01/2027  LOCAÇÃO BENS MÓVEIS      21/12/2026`;

  it('pega o dado sob o rótulo, não a primeira data da linha', () => {
    expect(lerSobRotulo(TABELA, /data\s*de\s*emiss[ãa]o/i, /\d{2}\/\d{2}\/\d{4}/g)).toBe('21/12/2026');
  });

  it('pega o dado na mesma linha quando ele está lá', () => {
    expect(lerSobRotulo('Vencimento 10/01/2027', /vencimento/i, /\d{2}\/\d{2}\/\d{4}/g)).toBe('10/01/2027');
  });

  it('devolve vazio quando o rótulo não aparece', () => {
    expect(lerSobRotulo('nada aqui', /data de emiss[ãa]o/i, /\d{2}\/\d{2}\/\d{4}/g)).toBe('');
  });

  it('não pega um dado de coluna distante', () => {
    const longe = `DATA DE EMISSÃO
12/12/2026                                                     99/99/9999`;
    expect(lerSobRotulo(longe, /data de emiss[ãa]o/i, /\d{2}\/\d{2}\/\d{4}/g)).toBe('12/12/2026');
  });
});

describe('CNPJ em texto apertado', () => {
  it('lê o CNPJ pontuado mesmo colado no texto seguinte', () => {
    // O extrator do servidor não separa campos vizinhos: "...0001-913 - REGIME NORMAL".
    const linha = '     647091373113                 44.594.539/0001-913 - REGIME NORMAL';
    expect(lerCnpjEmitente(linha)).toBe('44594539000191');
  });

  it('tira a chave de 44 dígitos sem levar o CNPJ que vem depois', () => {
    const comChave = 'NFe 35261244594539000191550010000456871004216603 44.594.539/0001-91';
    expect(lerCnpjEmitente(comChave)).toBe('44594539000191');
  });

  it('não confunde um número comprido com CNPJ', () => {
    expect(lerCnpjEmitente('protocolo 202500536312940000200')).toBe('');
  });
});
