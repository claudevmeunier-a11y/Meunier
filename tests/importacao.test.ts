import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, listarUnidadesAdmin } from '../src/cadastro/servico.js';
import { analisarCsv, confirmarImportacao, previaImportacao } from '../src/cadastro/importacao.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const CSV = [
  'identificador;tipo;agrupamento;numero;logradouro;complemento',
  'Q3-L01;lote;Quadra 3;1;Rua A;',
  'Q3-L02;lote;Quadra 3;2;Rua A;',
  'Q3-L03;tipo_errado;Quadra 3;3;Rua A;',
  'Q3-L01;lote;Quadra 3;9;Rua A;',
  ';lote;Quadra 3;4;Rua A;',
].join('\n');

describe('análise do CSV de unidades', () => {
  it('marca erros de tipo, identificador vazio e repetido no arquivo', () => {
    const { linhas, erroGeral } = analisarCsv(CSV);
    expect(erroGeral).toBeUndefined();
    expect(linhas.map((l) => l.situacao)).toEqual(['ok', 'ok', 'erro', 'erro', 'erro']);
    expect(linhas[2].erros[0]).toContain('tipo inválido');
    expect(linhas[3].erros[0]).toContain('repetido');
  });

  it('recusa arquivo sem colunas obrigatórias e sem linhas', () => {
    expect(analisarCsv('numero;tipo\n1;lote').erroGeral).toContain('identificador');
    expect(analisarCsv('identificador;tipo').erroGeral).toContain('pelo menos uma linha');
  });

  it('aceita vírgula como separador', () => {
    const { linhas } = analisarCsv('identificador,tipo\nA1,casa');
    expect(linhas[0].situacao).toBe('ok');
  });
});

describe('importação de unidades pela administração', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarUnidade(app, admin, { identificador: 'Q3-L02', tipo: 'lote' });
  });
  afterAll(fecharBancos);

  it('a prévia marca a unidade já cadastrada e não grava nada', async () => {
    const r = await previaImportacao(app, admin, CSV);
    expect(r.linhas!.map((l) => l.situacao)).toEqual(['ok', 'ja_existe', 'erro', 'erro', 'erro']);
    expect((await listarUnidadesAdmin(app, admin)).map((x) => x.unidade.identificador)).toEqual(['Q3-L02']);
  });

  it('confirmação importa só as linhas válidas e novas', async () => {
    const r = await confirmarImportacao(app, admin, CSV);
    expect(r).toEqual({ importadas: 1, ignoradas: 4 });
    const nomes = (await listarUnidadesAdmin(app, admin)).map((x) => x.unidade.identificador).sort();
    expect(nomes).toEqual(['Q3-L01', 'Q3-L02']);
  });

  it('morador não importa', async () => {
    const m = await novoUsuario('nao-importa');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    await expect(confirmarImportacao(app, { organizacaoId: org.id, usuarioId: m.id }, CSV)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('não importa arquivo sem linhas válidas além de cabeçalho inválido', async () => {
    await expect(confirmarImportacao(app, admin, 'numero\n1')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('outra organização não recebe as unidades importadas', async () => {
    expect(await listarUnidadesAdmin(app, { organizacaoId: outra.id, usuarioId: outra.admin.id })).toEqual([]);
  });
});
