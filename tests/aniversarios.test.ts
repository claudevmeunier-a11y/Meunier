import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { decidirItemFicha, incluirItemFicha } from '../src/cadastro/ficha.js';
import { avisosDeAniversarioDaOrganizacao, enviarAvisosDeAniversario } from '../src/cadastro/aniversarios.js';
import { comOrganizacao } from '../src/nucleo/db.js';

const app = bancos.app;
afterAll(fecharBancos);

describe('aviso de aniversário', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let responsavel: { id: string; email: string };
  const hoje = '2026-03-10';

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('aniv-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    const unidade = await criarUnidade(app, admin, { identificador: 'AN-1', tipo: 'casa', agrupamento: 'AN' });
    responsavel = await novoUsuario('aniv-resp');
    await comOrganizacao(app, org.id, (c) =>
      c.query(`INSERT INTO cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo, responsavel) VALUES ($1, $2, $3, 'proprietario', true)`, [org.id, unidade, responsavel.id]),
    );
    // Responsável que faz aniversário em 10/03.
    const resp = await incluirItemFicha(app, admin, unidade, 'morador', { nome: 'Maria Silva Souza', telefone: '', papel: 'responsavel', proprietario: 'sim', cpf: '11144477735', cpfConfirmacao: '11144477735', nascimento: '2016-03-10', sexo: 'feminino' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    // Dependente que faz aniversário no mesmo dia: não recebe aviso.
    const dep = await incluirItemFicha(app, admin, unidade, 'dependente', { nome: 'Lia Souza', parentesco: 'filho', nascimento: '2016-03-10', sexo: 'feminino' });
    await decidirItemFicha(app, outroAdmin, dep, 'incluir');
    // Outro responsável que faz aniversário em outra data.
    const outraUnidade = await criarUnidade(app, admin, { identificador: 'AN-2', tipo: 'casa', agrupamento: 'AN' });
    const outroResp = await incluirItemFicha(app, admin, outraUnidade, 'morador', { nome: 'Outro Responsável', telefone: '', papel: 'responsavel', proprietario: 'sim', cpf: '52998224725', cpfConfirmacao: '52998224725', nascimento: '2016-05-01', sexo: 'masculino' });
    await decidirItemFicha(app, outroAdmin, outroResp, 'incluir');
  });

  it('acha só quem faz aniversário no dia', async () => {
    const avisos = await avisosDeAniversarioDaOrganizacao(app, org.id, hoje);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ nome: 'Maria Silva Souza', emailResponsavel: responsavel.email });
  });

  it('envia uma vez, não repete no mesmo ano e respeita quem desligou', async () => {
    const enviadas: string[] = [];
    const enviar = async (p: { para: string }) => { enviadas.push(p.para); };
    const primeiro = await enviarAvisosDeAniversario(app, hoje, enviar);
    expect(primeiro.enviados).toBeGreaterThanOrEqual(1);
    expect(enviadas).toContain(responsavel.email);
    const segundo = await enviarAvisosDeAniversario(app, hoje, enviar);
    expect(segundo.enviados).toBe(0);

    await app.query('UPDATE identidade.usuarios SET avisos_aniversario = false WHERE id = $1', [responsavel.id]);
    const avisos = await avisosDeAniversarioDaOrganizacao(app, org.id, '2027-03-10');
    expect(avisos).toEqual([]);
    await app.query('UPDATE identidade.usuarios SET avisos_aniversario = true WHERE id = $1', [responsavel.id]);
  });
});
