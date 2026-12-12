import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { concluirCadastroCandidato, iniciarCadastroCandidato } from '../src/identidade/cadastro_candidato.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const SENHA = 'senha-de-teste-123';

describe('cadastro do candidato a morador (e-mail, código e senha)', () => {
  let orgId: string;

  beforeAll(async () => {
    const org = await novaOrganizacao();
    orgId = org.id;
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('envia o código e guarda só o registro pendente', async () => {
    let enviado = '';
    await iniciarCadastroCandidato(app, orgId, 'candidato1@teste.invalid', async (c) => { enviado = c; });
    expect(enviado).toMatch(/^\d{6}$/);
    const r = await bancos.dono.query('SELECT count(*)::int AS total FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND email = $2', [orgId, 'candidato1@teste.invalid']);
    expect(r.rows[0].total).toBe(1);
  });

  it('se o e-mail não puder ser enviado, nada fica guardado', async () => {
    await expect(iniciarCadastroCandidato(app, orgId, 'falha@teste.invalid', async () => { throw new Error('fora do ar'); })).rejects.toThrow('Não foi possível enviar');
    const r = await bancos.dono.query('SELECT count(*)::int AS total FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND email = $2', [orgId, 'falha@teste.invalid']);
    expect(r.rows[0].total).toBe(0);
  });

  it('código errado é recusado e conta a tentativa', async () => {
    await expect(concluirCadastroCandidato(app, orgId, { email: 'candidato1@teste.invalid', codigo: '000000', nome: 'Candidato Um', senha: SENHA })).rejects.toBeInstanceOf(ErroValidacao);
    const r = await bancos.dono.query('SELECT tentativas FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND email = $2', [orgId, 'candidato1@teste.invalid']);
    expect(r.rows[0].tentativas).toBe(1);
  });

  it('código certo cria a conta e liga a pessoa com o perfil de candidato', async () => {
    let codigo = '';
    await iniciarCadastroCandidato(app, orgId, 'candidato2@teste.invalid', async (c) => { codigo = c; });
    await concluirCadastroCandidato(app, orgId, { email: 'candidato2@teste.invalid', codigo, nome: 'Candidato Dois', senha: SENHA });
    const r = await bancos.dono.query(
      `SELECT p.codigo FROM identidade.participacao_papeis pp
         JOIN identidade.participacoes part ON part.organizacao_id = pp.organizacao_id AND part.id = pp.participacao_id
         JOIN identidade.usuarios u ON u.id = part.usuario_id
         JOIN identidade.papeis p ON p.organizacao_id = pp.organizacao_id AND p.id = pp.papel_id
        WHERE pp.organizacao_id = $1 AND u.email = $2`,
      [orgId, 'candidato2@teste.invalid'],
    );
    expect(r.rows.map((x) => x.codigo)).toEqual(['candidato']);
  });

  it('o código não pode ser usado duas vezes', async () => {
    let codigo = '';
    await iniciarCadastroCandidato(app, orgId, 'candidato3@teste.invalid', async (c) => { codigo = c; });
    await concluirCadastroCandidato(app, orgId, { email: 'candidato3@teste.invalid', codigo, nome: 'Candidato Tres', senha: SENHA });
    await expect(concluirCadastroCandidato(app, orgId, { email: 'candidato3@teste.invalid', codigo, nome: 'Outro', senha: SENHA })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('e-mail já cadastrado não recebe código', async () => {
    let enviado = false;
    await iniciarCadastroCandidato(app, orgId, 'candidato2@teste.invalid', async () => { enviado = true; });
    expect(enviado).toBe(false);
  });
});
