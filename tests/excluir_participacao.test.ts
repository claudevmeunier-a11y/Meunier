import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { permissoesEfetivas } from '../src/autorizacao/permissoes.js';
import { adicionarParticipante, excluirParticipante, reativarParticipante } from '../src/identidade/participacoes.js';
import { cadastrarPessoa, listarPessoas } from '../src/identidade/gestao_usuarios.js';

const app = bancos.app;

describe('exclusão de perfil', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const ctxAdmin = () => ({ organizacaoId: org.id, usuarioId: org.admin.id });

  beforeAll(async () => {
    org = await novaOrganizacao();
  });
  afterAll(fecharBancos);

  it('perfil excluído some da lista, perde o acesso e o histórico permanece com o nome', async () => {
    const u = await novoUsuario('excluido');
    const participacao = await adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gestor_sistema'] });
    await excluirParticipante(app, ctxAdmin(), participacao);

    const lista = await listarPessoas(app, ctxAdmin());
    expect(lista.some((p) => p.participacao_id === participacao)).toBe(false);

    const perms = await comOrganizacao(app, org.id, (c) =>
      permissoesEfetivas(c, { organizacaoId: org.id, usuarioId: u.id }),
    );
    expect(perms.size).toBe(0);

    const evento = await bancos.dono.query(
      "SELECT dados FROM auditoria.eventos WHERE acao = 'participante_excluido' AND alvo_id = $1",
      [participacao],
    );
    const nome = (await bancos.dono.query('SELECT nome FROM identidade.usuarios WHERE id = $1', [u.id])).rows[0].nome;
    expect(evento.rows[0].dados.nome).toBe(nome);
  });

  it('não exclui o próprio acesso', async () => {
    await expect(
      excluirParticipante(app, ctxAdmin(), (await bancos.dono.query(
        'SELECT id FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2',
        [org.id, org.admin.id],
      )).rows[0].id),
    ).rejects.toThrow('Você não pode excluir');
  });

  it('desativado pode ser reativado; excluído não', async () => {
    const u = await novoUsuario('reativavel');
    const participacao = await adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gestor_sistema'] });
    await bancos.dono.query('UPDATE identidade.participacoes SET ativo = false WHERE id = $1', [participacao]);
    await reativarParticipante(app, ctxAdmin(), participacao);
    const ativo = await bancos.dono.query('SELECT ativo FROM identidade.participacoes WHERE id = $1', [participacao]);
    expect(ativo.rows[0].ativo).toBe(true);

    await excluirParticipante(app, ctxAdmin(), participacao);
    await expect(reativarParticipante(app, ctxAdmin(), participacao)).rejects.toThrow('não encontrada');
  });

  it('pessoa excluída pode ser cadastrada de novo, com os novos papéis', async () => {
    const u = await novoUsuario('recadastro');
    const participacao = await adicionarParticipante(app, ctxAdmin(), { email: u.email, papeis: ['gestor_sistema'] });
    await excluirParticipante(app, ctxAdmin(), participacao);
    await cadastrarPessoa(app, ctxAdmin(), { email: u.email, nome: '', papeis: ['administrador'] });

    const lista = await listarPessoas(app, ctxAdmin());
    const volta = lista.find((p) => p.participacao_id === participacao);
    expect(volta?.papeis).toEqual(['administrador']);
    await expect(cadastrarPessoa(app, ctxAdmin(), { email: u.email, nome: '', papeis: ['administrador'] })).rejects.toThrow('já faz parte');
  });
});
