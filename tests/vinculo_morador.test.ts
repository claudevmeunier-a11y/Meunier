import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { permissoesEfetivas } from '../src/autorizacao/permissoes.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { listarPapeis } from '../src/identidade/gestao_usuarios.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, encerrarVinculo, vincularPessoa } from '../src/cadastro/servico.js';

const app = bancos.app;

describe('acesso ao portal depende de morar na unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let unidade: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    unidade = await criarUnidade(app, admin, { identificador: 'Q2-L01', tipo: 'casa' });
  });
  afterAll(fecharBancos);

  const portal = async (usuarioId: string) =>
    (await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, { organizacaoId: org.id, usuarioId }))).has('portal.acessar');

  it('proprietário que não mora não acessa o portal', async () => {
    const p = await novoUsuario('proprietario');
    await adicionarParticipante(app, admin, { email: p.email, papeis: ['candidato'] });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: p.email, tipo: 'proprietario' });
    expect(await portal(p.id)).toBe(false);
  });

  it('ao morar, ganha acesso; ao sair, perde (proprietário continua sem acesso)', async () => {
    const m = await novoUsuario('residente');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['candidato'] });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'proprietario' });
    const morar = await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'morador' });
    expect(await portal(m.id)).toBe(true);

    await encerrarVinculo(app, admin, morar);
    expect(await portal(m.id)).toBe(false);
  });

  it('inquilino que mora acessa o portal e perde o acesso ao sair', async () => {
    const i = await novoUsuario('inquilino');
    await adicionarParticipante(app, admin, { email: i.email, papeis: ['candidato'] });
    const locacao = await vincularPessoa(app, admin, { unidadeId: unidade, email: i.email, tipo: 'locatario' });
    const morar = await vincularPessoa(app, admin, { unidadeId: unidade, email: i.email, tipo: 'morador' });
    expect(await portal(i.id)).toBe(true);

    await encerrarVinculo(app, admin, morar);
    await encerrarVinculo(app, admin, locacao);
    expect(await portal(i.id)).toBe(false);
  });

  it('a opção candidato não aparece na lista de perfis', async () => {
    const papeis = await listarPapeis(app, admin);
    expect(papeis.some((r) => r.codigo === 'candidato')).toBe(false);
    expect(papeis.some((r) => r.codigo === 'morador')).toBe(true);
  });
});
