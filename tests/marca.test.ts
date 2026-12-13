import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { lerMarca, salvarMarca } from '../src/servicos/marca.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

describe('logomarca do sistema (gestor)', () => {
  let org: { id: string; admin: { id: string; email: string } };
  let gestor: { organizacaoId: string; usuarioId: string };
  let adm: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico', 'portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    const a = await novoUsuario('adm');
    await adicionarParticipante(app, gestor, { email: a.email, papeis: ['administrador'] });
    adm = { organizacaoId: org.id, usuarioId: a.id };
  });
  afterAll(fecharBancos);

  it('o gestor troca a logomarca e as cores ficam salvas', async () => {
    await salvarMarca(app, gestor, { logo: PNG, logoTipo: 'image/png', corPrincipal: '#1f3d2b', corDestaque: '#c9a040' });
    const m = await lerMarca(app, org.id);
    expect(m?.corPrincipal).toBe('#1f3d2b');
    expect(m?.corDestaque).toBe('#c9a040');
  });

  it('a administração não troca a logomarca', async () => {
    await expect(salvarMarca(app, adm, { logo: PNG, logoTipo: 'image/png', corPrincipal: '#000000', corDestaque: '#ffffff' })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa arquivo que não é PNG/JPG e cor fora do formato', async () => {
    await expect(salvarMarca(app, gestor, { logo: PNG, logoTipo: 'image/gif', corPrincipal: '#000000', corDestaque: '#ffffff' })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(salvarMarca(app, gestor, { logo: PNG, logoTipo: 'image/png', corPrincipal: 'azul', corDestaque: '#ffffff' })).rejects.toBeInstanceOf(ErroValidacao);
  });
});
