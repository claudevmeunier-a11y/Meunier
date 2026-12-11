import { pedidoConfirmado } from './apoio_mudanca.js';
import { afterAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao } from './apoio.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { anexarDocumentoMudanca, conteudoDocumentoMudanca, solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';

afterAll(fecharBancos);

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(40, 0x20)]);
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe('documentos cifrados em repouso', () => {
  it('o banco guarda o arquivo cifrado e a leitura devolve o original', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const email = `cifra-${curto()}@teste.invalid`;
    const protocolo = await pedidoConfirmado(bancos.app, org, { nome: 'Cifra', email, unidade: `CIF-${curto()}`, dataPrevista: amanha() });
    await anexarDocumentoMudanca(bancos.app, org.id, { protocolo, email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });

    const linha = (await bancos.dono.query(
      'SELECT dados, cifrado, tamanho FROM servicos.documentos_mudanca WHERE organizacao_id = $1 ORDER BY criado_em DESC LIMIT 1',
      [org.id],
    )).rows[0];
    expect(linha.cifrado).toBe(true);
    expect(linha.tamanho).toBe(PDF.length);
    expect(Buffer.from(linha.dados).equals(PDF)).toBe(false);
    expect(Buffer.from(linha.dados).includes(Buffer.from('%PDF-'))).toBe(false);
    expect(conteudoDocumentoMudanca(Buffer.from(linha.dados), true).equals(PDF)).toBe(true);
  });
});
