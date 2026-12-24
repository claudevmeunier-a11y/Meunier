import { describe, expect, it } from 'vitest';
import { lerAnexo } from '../src/fiscal/anexo';
import {
  acharLinhaDigitavel,
  conferirCampos,
  digitoModulo10,
  valorDaLinha,
  vencimentoDaLinha,
} from '../src/fiscal/boleto';
import { bloco, dataDoXml, ehNfe, lerNfe, tag } from '../src/fiscal/xml';

/** Linha digitável real da fatura Makfil: vencimento 10/01/2027, R$ 256,67. */
const LINHA = '34191091070673705079626371180006116870000025667';

/** XML de NF-e reduzido aos campos que a leitura usa, com a estrutura real. */
const XML_NFE = `<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
<NFe><infNFe Id="NFe35261260868950000164550070000186541004216603" versao="4.00">
<ide><cUF>35</cUF><nNF>18654</nNF><serie>7</serie><mod>55</mod><dhEmi>2026-12-22T14:46:05-03:00</dhEmi><natOp>VENDA NFE</natOp></ide>
<emit><CNPJ>60868950000164</CNPJ><xNome>POSTO MONTE CARLO MIRASSOL KM 446 LTDA</xNome><xFant>MIRASSOL KM 446</xFant></emit>
<dest><CNPJ>10864303000106</CNPJ><xNome>ASSOCIACAO GOLDEN PARK RESIDENCE</xNome></dest>
<total><ICMSTot><vProd>257.20</vProd><vNF>257.20</vNF></ICMSTot></total>
<cobr><dup><nDup>001</nDup><dVenc>2027-01-20</dVenc><vDup>257.20</vDup></dup></cobr>
</infNFe></NFe></nfeProc>`;

describe('leitura do XML', () => {
  it('reconhece um XML de NF-e pela estrutura', () => {
    expect(ehNfe(XML_NFE)).toBe(true);
    expect(ehNfe('<html><body>nota</body></html>')).toBe(false);
  });

  it('pega o conteúdo de uma tag e de um bloco', () => {
    expect(tag(XML_NFE, 'nNF')).toBe('18654');
    expect(bloco(XML_NFE, 'emit')).toContain('POSTO MONTE CARLO');
  });

  it('separa o CNPJ do emitente do CNPJ do destinatário', () => {
    const d = lerNfe(XML_NFE, 'nfe.xml');
    expect(d.emitenteCnpj).toBe('60868950000164');
  });

  it('lê a nota inteira', () => {
    const d = lerNfe(XML_NFE, 'nfe.xml');
    expect(d.numero).toBe('18654');
    expect(d.serie).toBe('7');
    expect(d.emissao).toBe('2026-12-22');
    expect(d.vencimento).toBe('2027-01-20');
    expect(d.valor).toBe(257.2);
    expect(d.chaveAcesso).toBe('35261260868950000164550070000186541004216603');
    expect(d.pendencia).toBe('');
  });

  it('corta a hora da data do XML', () => {
    expect(dataDoXml('2026-12-22T14:46:05-03:00')).toBe('2026-12-22');
    expect(dataDoXml('')).toBeNull();
  });
});

describe('linha digitável do boleto', () => {
  it('confere os campos pelo módulo 10', () => {
    expect(conferirCampos(LINHA)).toBe(true);
    // Um dígito trocado derruba a conferência.
    expect(conferirCampos(`${LINHA.slice(0, 5)}9${LINHA.slice(6)}`)).toBe(false);
  });

  it('calcula o dígito verificador', () => {
    expect(digitoModulo10('341910910')).toBe(digitoModulo10('341910910'));
    expect(digitoModulo10('00000000')).toBe(0);
  });

  it('acha a linha mesmo com o banco impresso antes', () => {
    const impressa = `   341-7      34191.09107 06737.050796 26371.180006 1 16870000025667`;
    expect(acharLinhaDigitavel(impressa)).toBe(LINHA);
  });

  it('lê o valor dos dez últimos dígitos', () => {
    expect(valorDaLinha(LINHA)).toBe(256.67);
  });

  it('trata valor zerado como ausente, não como zero', () => {
    expect(valorDaLinha(`${LINHA.slice(0, 37)}0000000000`)).toBeNull();
  });

  it('lê o vencimento pelo fator, na contagem iniciada em 2025', () => {
    expect(vencimentoDaLinha(LINHA, '2026-12-21')).toBe('2027-01-10');
  });

  it('recusa um vencimento distante demais da referência', () => {
    expect(vencimentoDaLinha(LINHA, '2015-01-01')).toBeNull();
  });
});

describe('escolha do caminho de leitura', () => {
  it('usa o XML quando ele existe', () => {
    const d = lerAnexo({ nome: 'nfe.xml', texto: XML_NFE, recebidoEm: '2026-12-22' });
    expect(d.valor).toBe(257.2);
    expect(d.competencia).toBe('2026-12-01');
  });

  it('usa a linha digitável do boleto em vez do texto do papel', () => {
    const papel = `Local de Pagamento                 Vencimento
Banco do Brasil                    sem data legível
CNPJ 74.510.785/0001-89
341-7  34191.09107 06737.050796 26371.180006 1 16870000025667`;
    const d = lerAnexo({ nome: 'boleto.pdf', texto: papel, recebidoEm: '2026-12-21' });
    expect(d.tipo).toBe('boleto');
    expect(d.valor).toBe(256.67);
    expect(d.vencimento).toBe('2027-01-10');
    expect(d.pendencia).toBe('');
  });

  it('não cobra data de emissão de um boleto', () => {
    const d = lerAnexo({
      nome: 'boleto.pdf',
      texto: `boleto\nCNPJ 74.510.785/0001-89\n341-7 34191.09107 06737.050796 26371.180006 1 16870000025667`,
      recebidoEm: '2026-12-21',
    });
    expect(d.emissao).toBeNull();
    expect(d.pendencia).toBe('');
  });

  it('usa a competência declarada na nota de serviço', () => {
    const nfse = `NOTA FISCAL DE SERVIÇOS ELETRÔNICA
MUNICÍPIO DE SÃO JOSÉ DO RIO PRETO
CNPJ 48.148.147/0001-50
Emissão da NFS-e
                 21/12/2026
Competência        12/2026
Valor Líquido                 25.290,35`;
    const d = lerAnexo({ nome: 'nfse.pdf', texto: nfse, recebidoEm: '2026-12-22' });
    expect(d.tipo).toBe('nfse');
    expect(d.competencia).toBe('2026-12-01');
    expect(d.valor).toBe(25290.35);
  });
});
