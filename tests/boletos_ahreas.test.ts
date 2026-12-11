import { describe, expect, it } from 'vitest';
import {
  consultarBoletosUnidade,
  escaparXml,
  lerRecibos,
  montarEnvelopeBoletos,
  type ConfigAhreas,
} from '../src/boletos/ahreas.js';

// Dados sintéticos: nenhuma credencial real.
const config: ConfigAhreas = {
  urlBase: 'https://servidor-teste.invalid/Administracaoweb/',
  condominio: '1',
  usuario: 'usuario-teste',
  senha: 'senha-teste',
  chave: 'chave-teste',
};

const parametros = {
  bloco: 'G2',
  unidade: '15',
  vencimentoInicial: '2026-01-01',
  vencimentoFinal: '2026-12-31',
};

const xmlResposta = `<?xml version="1.0"?><Resultado>
<Recibo><situacao>0</situacao><motivo_bloqueio_boleto></motivo_bloqueio_boleto>
<codigo_barras>00000000000000000000000000000000000000000000</codigo_barras>
<valor>150,00</valor><vencimento>2026-03-10</vencimento></Recibo>
<Recibo><situacao>1</situacao><motivo_bloqueio_boleto>Pago</motivo_bloqueio_boleto>
<codigo_barras>11111</codigo_barras><valor>150,00</valor><vencimento>2026-02-10</vencimento></Recibo>
</Resultado>`;

describe('cliente de boletos (somente leitura)', () => {
  it('escapa caracteres especiais no envelope SOAP', () => {
    expect(escaparXml('a<b>&"\'')).toBe('a&lt;b&gt;&amp;&quot;&apos;');
  });

  it('monta o envelope com os parâmetros esperados', () => {
    const xml = montarEnvelopeBoletos(config, parametros);
    expect(xml).toContain('<BoletosUnidades');
    expect(xml).toContain('<Bloco>G2</Bloco>');
    expect(xml).toContain('<Unidade>15</Unidade>');
    expect(xml).toContain('<Vencto_inicial>2026-01-01</Vencto_inicial>');
    expect(xml).toContain('<Chave>chave-teste</Chave>');
  });

  it('lê os recibos da resposta', () => {
    const recibos = lerRecibos(xmlResposta);
    expect(recibos).toHaveLength(2);
    expect(recibos[0]).toEqual({
      situacao: '0',
      motivoBloqueio: '',
      codigoBarras: '00000000000000000000000000000000000000000000',
      valor: '150,00',
      vencimento: '2026-03-10',
    });
    expect(recibos[1].motivoBloqueio).toBe('Pago');
  });

  it('consulta por POST e devolve os recibos', async () => {
    let url = '';
    let corpo = '';
    const fetchSimulado = async (u: string, init: RequestInit) => {
      url = u;
      corpo = String(init.body);
      return new Response(xmlResposta, { status: 200 });
    };
    const recibos = await consultarBoletosUnidade(config, parametros, fetchSimulado);
    expect(url).toBe('https://servidor-teste.invalid/Administracaoweb/wsDocumentos.asmx');
    expect(corpo).toContain('<Bloco>G2</Bloco>');
    expect(recibos).toHaveLength(2);
  });

  it('erro de HTTP não expõe o corpo da resposta', async () => {
    const fetchSimulado = async () => new Response('eco: senha-teste', { status: 500 });
    await expect(consultarBoletosUnidade(config, parametros, fetchSimulado)).rejects.toThrow(
      'Serviço de boletos respondeu 500',
    );
    await expect(consultarBoletosUnidade(config, parametros, fetchSimulado)).rejects.not.toThrow(
      /senha-teste/,
    );
  });
});
