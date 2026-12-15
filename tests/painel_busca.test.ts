import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { buscarAdministracao } from '../src/painel/busca.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

describe('busca global', () => {
  it('encontra unidade, quadra, morador e proprietário, respeitando permissão e organização', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const unidadeId = await criarUnidade(bancos.app, ctx, { identificador: 'Q15-L03', tipo: 'casa', agrupamento: 'Quadra 15' });
    const pessoa = await novoUsuario('moradora');
    await bancos.dono.query(`UPDATE identidade.usuarios SET nome = 'Helena Sintética' WHERE id = $1`, [pessoa.id]);
    await adicionarParticipante(bancos.app, ctx, { email: pessoa.email, papeis: ['morador'] });
    await vincularPessoa(bancos.app, ctx, { unidadeId, email: pessoa.email, tipo: 'morador' });
    await bancos.dono.query(`UPDATE cadastro.unidades SET proprietario_nome = 'Otávio Fictício' WHERE id = $1`, [unidadeId]);

    expect((await buscarAdministracao(bancos.app, ctx, 'Quadra 15')).map((r) => r.grupo)).toContain('Unidades');
    const helena = await buscarAdministracao(bancos.app, ctx, 'helena');
    expect(helena).toEqual([{ grupo: 'Pessoas', titulo: 'Helena Sintética', detalhe: 'Morador · unidade Q15-L03', href: `/admin/unidades/${unidadeId}` }]);
    expect((await buscarAdministracao(bancos.app, ctx, 'Otávio'))[0]).toMatchObject({ grupo: 'Pessoas', detalhe: 'Proprietário · unidade Q15-L03' });
    expect(await buscarAdministracao(bancos.app, ctx, 'h')).toEqual([]);

    const outra = await orgComModulos();
    expect(await buscarAdministracao(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, 'helena')).toEqual([]);
    expect(await buscarAdministracao(bancos.app, { organizacaoId: org.id, usuarioId: pessoa.id }, 'helena')).toEqual([]);
  });
});
