import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { solicitarItemFicha } from '../src/cadastro/ficha.js';
import { painelDoMorador } from '../src/painel/morador.js';

const app = bancos.app;

describe('visão geral do morador', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let morador: { organizacaoId: string; usuarioId: string };
  let vizinho: { organizacaoId: string; usuarioId: string };
  let email: string;
  let unidade: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('morador-painel');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id }; email = m.email;
    const v = await novoUsuario('vizinho-painel');
    await adicionarParticipante(app, admin, { email: v.email, papeis: ['morador'] });
    vizinho = { organizacaoId: org.id, usuarioId: v.id };
    unidade = await criarUnidade(app, admin, { identificador: 'PM-01', tipo: 'casa' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'proprietario' });
    await solicitarItemFicha(app, morador, unidade, 'pet', { nome: 'Rex', especie: 'cão' });
  });
  afterAll(fecharBancos);

  it('mostra só os dados da própria conta e unidade', async () => {
    const p = await painelDoMorador(app, morador, { email, unidadeId: unidade, hoje: '2026-12-17' });
    expect(p.fichaEmAnalise).toBe(1);
    expect(p.solicitacoes).toEqual([]);
    expect(p.ocorrenciasAbertas).toBe(0);
    // O vizinho não vê a ficha de outra unidade: o serviço da ficha recusa e o bloco não aparece.
    await expect(painelDoMorador(app, vizinho, { email: 'x@exemplo.invalid', unidadeId: unidade, hoje: '2026-12-17' })).resolves.toMatchObject({ fichaEmAnalise: null });
  });
});
