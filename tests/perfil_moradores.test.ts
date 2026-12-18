import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { percentual, perfilMoradores, SEM_QUADRA } from '../src/cadastro/perfil_moradores.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';

const HOJE = new Date('2026-12-17T12:00:00Z');

async function cenario() {
  const org = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico', 'portal_morador'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
  await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
  const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
  const outro = await novoUsuario('perfil');
  await adicionarParticipante(bancos.app, admin, { email: outro.email, papeis: ['morador'] });
  const unidade = (identificador: string, agrupamento?: string) => criarUnidade(bancos.app, admin, { identificador, tipo: 'casa', ...(agrupamento ? { agrupamento } : {}) });
  /** Grava direto no banco: aqui interessa a contagem, não o fluxo de validação (testado na ficha). */
  const pessoa = async (unidadeId: string, nascimento: string | null, sexo = 'feminino', p: { estado?: string; encerrado?: boolean; dependente?: boolean } = {}) => {
    const validado = (p.estado ?? 'validado') === 'validado';
    const id = (await bancos.dono.query(
      `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por, validado_por, validado_em, encerrado_em)
       VALUES ($1, $2, $3, '{"nome":"Teste"}', $4, $5, $6, $7, $8) RETURNING id`,
      [org.id, unidadeId, p.dependente ? 'dependente' : 'morador', p.estado ?? 'validado', org.admin.id, validado ? outro.id : null, validado ? HOJE : null, p.encerrado ? HOJE : null])).rows[0].id;
    if (nascimento && p.dependente) await bancos.dono.query('INSERT INTO cadastro.dependente_dados (organizacao_id, ficha_item_id, data_nascimento, sexo) VALUES ($1,$2,$3,$4)', [org.id, id, nascimento, sexo]);
    if (nascimento && !p.dependente) await bancos.dono.query("INSERT INTO cadastro.morador_dados (organizacao_id, ficha_item_id, cpf_cifrado, cpf_final, data_nascimento, sexo) VALUES ($1,$2,'x','00',$3,$4)", [org.id, id, nascimento, sexo]);
  };
  return { admin, morador: { organizacaoId: org.id, usuarioId: outro.id }, unidade, pessoa };
}

describe('perfil dos moradores', () => {
  afterAll(fecharBancos);

  it('separa as faixas nos aniversários de 12, 18 e 60 anos, por sexo', async () => {
    const { admin, unidade, pessoa } = await cenario();
    const u = await unidade('A-1', 'A');
    await pessoa(u, '2014-12-18', 'masculino', { dependente: true }); // 11 anos (faz 12 amanhã)
    await pessoa(u, '2014-12-17'); // 12 hoje
    await pessoa(u, '2008-12-18'); // 17
    await pessoa(u, '2008-12-17', 'masculino'); // 18
    await pessoa(u, '1966-12-18', 'nao_informado'); // 59
    await pessoa(u, '1966-12-17', 'outro'); // 60
    const p = await perfilMoradores(bancos.app, admin, HOJE);
    expect(p.faixas.map((f) => f.total)).toEqual([1, 2, 2, 1]);
    expect(p.geral).toEqual({ total: 6, homens: 2, mulheres: 2, naoInformado: 2 });
    expect(p.quadras).toEqual([{ quadra: 'A', totais: { ...p.geral, criancas: 1 } }]);
  });

  it('calcula o percentual com uma casa, sem dividir por zero', () => {
    expect([percentual(1, 3), percentual(2, 3), percentual(5, 5), percentual(0, 0)]).toEqual([33.3, 66.7, 100, 0]);
  });

  it('data de nascimento futura vai para cadastros a corrigir', async () => {
    const { admin, unidade, pessoa } = await cenario();
    const u = await unidade('A-1', 'A');
    await pessoa(u, '2027-05-05');
    await pessoa(u, '1990-01-01');
    const p = await perfilMoradores(bancos.app, admin, HOJE);
    expect(p.geral.total).toBe(1);
    expect(p.faixas.reduce((t, f) => t + f.total, 0)).toBe(1);
    expect(p.incompletos).toEqual([{ unidadeId: u, identificador: 'A-1', quantidade: 1 }]);
  });

  it('não detalha quadra com menos de 5 cadastros', async () => {
    const { admin, unidade, pessoa } = await cenario();
    const a = await unidade('A-1', 'A');
    const s = await unidade('S-1');
    for (let i = 0; i < 4; i++) await pessoa(a, '1990-01-01');
    for (let i = 0; i < 5; i++) await pessoa(s, '1990-01-01');
    const p = await perfilMoradores(bancos.app, admin, HOJE);
    expect(p.quadras.find((q) => q.quadra === 'A')?.totais).toBeNull();
    expect(p.quadras.find((q) => q.quadra === SEM_QUADRA)?.totais?.total).toBe(5);
  });

  it('aponta incompletos e unidades sem morador; pendentes e encerrados não contam', async () => {
    const { admin, unidade, pessoa } = await cenario();
    const inc = await unidade('B-2', 'B');
    const so = await unidade('B-10', 'B');
    await unidade('B-3', 'B');
    await pessoa(inc, null, 'feminino', { dependente: true });
    await pessoa(so, '1990-01-01', 'feminino', { estado: 'pendente' });
    await pessoa(so, '1990-01-01', 'feminino', { encerrado: true });
    const p = await perfilMoradores(bancos.app, admin, HOJE);
    expect(p.geral.total).toBe(0);
    expect(p.idadeMedia).toBeNull();
    expect(p.incompletos).toEqual([{ unidadeId: inc, identificador: 'B-2', quantidade: 1 }]);
    expect(p.semMorador.map((u) => u.identificador)).toEqual(['B-3', 'B-10']);
  });

  it('exige permissão e isola organizações', async () => {
    const um = await cenario();
    const outra = await cenario();
    await um.pessoa(await um.unidade('A-1', 'A'), '1990-01-01');
    await expect(perfilMoradores(bancos.app, um.morador, HOJE)).rejects.toBeInstanceOf(ErroAutorizacao);
    const p = await perfilMoradores(bancos.app, outra.admin, HOJE);
    expect(p.geral.total).toBe(0);
    expect(p.semMorador).toEqual([]);
  });
});
