import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { concluirCadastroCandidato, iniciarCadastroCandidato } from '../src/identidade/cadastro_candidato.js';
import { entrarCandidato } from '../src/identidade/login_candidato.js';
import { criarUsuario } from '../src/identidade/servico.js';
import { ErroAutenticacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const SENHA = 'senha-de-teste-123';
const EMAIL = 'candidato-login@teste.invalid';

describe('login do candidato a morador (e-mail e senha, sem MFA)', () => {
  let orgId: string;

  beforeAll(async () => {
    const org = await novaOrganizacao();
    orgId = org.id;
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('entra com a senha definida no cadastro, sem pedir código de MFA', async () => {
    // Usa o caminho real: cadastro concluído com o código correto.
    const codigo = await capturarCodigo(orgId, EMAIL);
    await concluirCadastroCandidato(app, orgId, { email: EMAIL, codigo, nome: 'Candidato Login', senha: SENHA });
    const r = await entrarCandidato(app, { organizacaoId: orgId, email: EMAIL, senha: SENHA });
    expect(r.status).toBe('ok');
  });

  it('senha errada é recusada', async () => {
    await expect(entrarCandidato(app, { organizacaoId: orgId, email: EMAIL, senha: 'senha-errada-999' })).rejects.toBeInstanceOf(ErroAutenticacao);
  });

  it('conta de outro perfil (sem papel de candidato) é recusada e a sessão é revogada', async () => {
    const outro = 'outro-morador@teste.invalid';
    const usuarioId = await criarUsuario(app, { email: outro, nome: 'Outro', senha: SENHA });
    await expect(entrarCandidato(app, { organizacaoId: orgId, email: outro, senha: SENHA })).rejects.toBeInstanceOf(ErroAutenticacao);
    const s = await bancos.dono.query('SELECT count(*)::int AS ativas FROM identidade.sessoes WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId]);
    expect(s.rows[0].ativas).toBe(0);
  });

  it('conta de candidato com mais de 30 dias é recusada', async () => {
    await bancos.dono.query(
      `UPDATE identidade.participacoes SET criado_em = now() - interval '31 days'
        WHERE organizacao_id = $1 AND usuario_id = (SELECT id FROM identidade.usuarios WHERE email = $2)`,
      [orgId, EMAIL],
    );
    await expect(entrarCandidato(app, { organizacaoId: orgId, email: EMAIL, senha: SENHA })).rejects.toBeInstanceOf(ErroAutenticacao);
  });
});

/** Captura o código enviado por e-mail (o banco guarda só o hash). */
async function capturarCodigo(orgId: string, email: string): Promise<string> {
  let codigo = '';
  await iniciarCadastroCandidato(app, orgId, email, async (c) => { codigo = c; });
  return codigo;
}
