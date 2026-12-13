import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { permissoesEfetivas } from '../src/autorizacao/permissoes.js';
import { adicionarParticipante, desativarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('autorização por papel e módulo', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const ctxAdmin = () => ({ organizacaoId: org.id, usuarioId: org.admin.id });

  beforeAll(async () => {
    org = await novaOrganizacao();
  });
  afterAll(fecharBancos);

  it('administração não gerencia perfis e acessos; a diretoria gerencia', async () => {
    const adm = await novoUsuario('adm');
    await adicionarParticipante(app, ctxAdmin(), { email: adm.email, papeis: ['administrador'] });
    const dir = await novoUsuario('diretor');
    await adicionarParticipante(app, ctxAdmin(), { email: dir.email, papeis: ['gestor_sistema'] });
    const alvo = await novoUsuario('alvo');
    await expect(
      adicionarParticipante(app, { organizacaoId: org.id, usuarioId: adm.id }, { email: alvo.email, papeis: ['gestor_sistema'] }),
    ).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(
      adicionarParticipante(app, { organizacaoId: org.id, usuarioId: dir.id }, { email: alvo.email, papeis: ['morador'] }),
    ).resolves.toBeTruthy();
  });

  it('administrador adiciona participante e o registro vai para a auditoria', async () => {
    const u = await novoUsuario('novo');
    const participacao = await adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gerente_administrativo'] });
    expect(participacao).toMatch(/^[0-9a-f-]{36}$/);
    const trilha = await comOrganizacao(app, org.id, (c) =>
      c.query("SELECT 1 FROM auditoria.eventos WHERE acao = 'participante_adicionado' AND alvo_id = $1", [participacao]),
    );
    expect(trilha.rowCount).toBe(1);
  });

  it('usuário inexistente é rejeitado com erro de validação', async () => {
    await expect(
      adicionarParticipante(app, ctxAdmin(), { email: 'ninguem@teste.invalid', papeis: ['gestor_sistema'] }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('segregação de funções: lançar e aprovar fechamento no mesmo participante é bloqueado', async () => {
    const u = await novoUsuario('conflito');
    await expect(
      adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gerente_administrativo', 'gestor_sistema'] }),
    ).rejects.toThrow(/segregação de funções/);
  });

  it('desativar participante bloqueia o acesso sem apagar o registro', async () => {
    const u = await novoUsuario('saida');
    const participacao = await adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gestor_sistema'] });
    await desativarParticipante(app, ctxAdmin(), participacao);
    const perms = await comOrganizacao(app, org.id, (c) =>
      permissoesEfetivas(c, { organizacaoId: org.id, usuarioId: u.id }),
    );
    expect(perms.size).toBe(0);
    const existe = await bancos.dono.query('SELECT ativo FROM identidade.participacoes WHERE id = $1', [participacao]);
    expect(existe.rows[0].ativo).toBe(false);
  });

  it('permissão de módulo só vale quando o módulo está ativo', async () => {
    const g = await novoUsuario('gerente');
    await adicionarParticipante(app, ctxAdmin(), { email: g.email, papeis: ['gerente_administrativo'] });
    const ctxG = { organizacaoId: org.id, usuarioId: g.id };

    const semModulo = await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, ctxG));
    expect(semModulo.has('org.ver')).toBe(true);
    expect(semModulo.has('financeiro.lancar')).toBe(false);

    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['financeiro'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'financeiro', true);

    const comModulo = await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, ctxG));
    expect(comModulo.has('financeiro.lancar')).toBe(true);
  });
});
