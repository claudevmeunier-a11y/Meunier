import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { baixarContrato, cadastrarContrato, listarContratosVigentes } from '../src/contratos/servico.js';

const app = bancos.app;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('contrato sintetico')]);

function hojeMais(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

const base = (vencimento: string, parte: string) => ({
  parte, objeto: 'Limpeza sintética', setor: 'Administração',
  inicio: hojeMais(-10), vencimento, nomeArquivo: 'contrato.pdf', dados: PDF,
});

describe('contratos', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let diretor: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['documentos', 'contratos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'documentos', true);
    await definirModulo(bancos.plataforma, org.id, 'contratos', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const d = await novoUsuario('contrato-diretor');
    await adicionarParticipante(app, admin, { email: d.email, papeis: ['gestor_sistema'] });
    diretor = { organizacaoId: org.id, usuarioId: d.id };
    const m = await novoUsuario('contrato-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('recusa arquivo que não seja PDF', async () => {
    await expect(
      cadastrarContrato(app, admin, { ...base(hojeMais(90), 'X'), dados: Buffer.from('<html></html>') }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('recusa vencimento anterior ao início', async () => {
    await expect(
      cadastrarContrato(app, admin, { ...base(hojeMais(-20), 'X'), inicio: hojeMais(-5) }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador não cadastra nem vê contratos', async () => {
    await expect(cadastrarContrato(app, morador, base(hojeMais(90), 'Y'))).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(listarContratosVigentes(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('lista vigentes em ordem de vencimento, com alertas de 60 e 30 dias', async () => {
    await cadastrarContrato(app, admin, base(hojeMais(200), 'Longe'));
    await cadastrarContrato(app, admin, base(hojeMais(50), 'Sessenta'));
    await cadastrarContrato(app, admin, base(hojeMais(20), 'Trinta'));
    await cadastrarContrato(app, admin, base(hojeMais(-3), 'Vencido'));
    const lista = await listarContratosVigentes(app, diretor);
    expect(lista.map((k) => k.parte)).toEqual(['Trinta', 'Sessenta', 'Longe']);
    expect(lista.find((k) => k.parte === 'Trinta')?.alerta).toBe(30);
    expect(lista.find((k) => k.parte === 'Sessenta')?.alerta).toBe(60);
    expect(lista.find((k) => k.parte === 'Longe')?.alerta).toBeNull();
  });

  it('baixa o PDF original e nega download sem permissão', async () => {
    const id = (await listarContratosVigentes(app, admin))[0].id;
    const arquivo = await baixarContrato(app, diretor, id);
    expect(arquivo?.dados.equals(PDF)).toBe(true);
    await expect(baixarContrato(app, morador, id)).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
