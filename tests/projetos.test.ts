import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  baixarProjeto, cadastrarProjeto, confirmarExclusaoProjeto, listarProjetos, pedirExclusaoProjeto,
} from '../src/projetos/servico.js';

const app = bancos.app;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('projeto sintetico')]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

const novo = (nome: string) => ({ nome, tipo: 'estrutural', data: '2026-01-15', responsavel: 'Eng. sintético', nomeArquivo: 'p.pdf', dados: PDF });

describe('projetos do Setor de Obras', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let obras: { organizacaoId: string; usuarioId: string };
  let diretor: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['documentos', 'contratos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'documentos', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const o = await novoUsuario('projeto-obras');
    await adicionarParticipante(app, admin, { email: o.email, papeis: ['obras'] });
    obras = { organizacaoId: org.id, usuarioId: o.id };
    const d = await novoUsuario('projeto-diretor');
    await adicionarParticipante(app, admin, { email: d.email, papeis: ['gestor_sistema'] });
    diretor = { organizacaoId: org.id, usuarioId: d.id };
    const m = await novoUsuario('projeto-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('aceita só PDF', async () => {
    await expect(cadastrarProjeto(app, obras, { ...novo('Imagem'), dados: PNG })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('Setor de Obras cadastra; morador não cadastra nem vê', async () => {
    await cadastrarProjeto(app, obras, novo('Estrutura bloco A'));
    await expect(cadastrarProjeto(app, morador, novo('X'))).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(listarProjetos(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('Setor de Obras pede exclusão, mas não confirma', async () => {
    const id = (await listarProjetos(app, obras)).find((p) => p.nome === 'Estrutura bloco A')!.id;
    await pedirExclusaoProjeto(app, obras, id, 'Versão substituída');
    await expect(confirmarExclusaoProjeto(app, obras, id)).rejects.toBeInstanceOf(ErroAutorizacao);
    const pedido = (await listarProjetos(app, obras)).find((p) => p.id === id);
    expect(pedido?.estado).toBe('exclusao_pedida');
    expect(pedido?.motivoExclusao).toBe('Versão substituída');
  });

  it('só a Diretoria confirma; o projeto sai da lista e o PDF deixa de ser baixado', async () => {
    const id = (await listarProjetos(app, diretor)).find((p) => p.nome === 'Estrutura bloco A')!.id;
    await confirmarExclusaoProjeto(app, diretor, id);
    expect((await listarProjetos(app, diretor)).some((p) => p.id === id)).toBe(false);
    expect(await baixarProjeto(app, diretor, id)).toBeNull();
    const reg = await bancos.dono.query('SELECT estado FROM servicos.projetos_obras WHERE id = $1', [id]);
    expect(reg.rows[0].estado).toBe('excluido');
  });

  it('exclusão sem pedido prévio é recusada', async () => {
    await cadastrarProjeto(app, obras, novo('Elétrica'));
    const id = (await listarProjetos(app, obras)).find((p) => p.nome === 'Elétrica')!.id;
    await expect(confirmarExclusaoProjeto(app, diretor, id)).rejects.toBeInstanceOf(ErroValidacao);
  });
});
