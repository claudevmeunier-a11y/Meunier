import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { concluirCadastroCandidato, iniciarCadastroCandidato } from '../src/identidade/cadastro_candidato.js';
import { criarUsuario } from '../src/identidade/servico.js';
import { meuPedidoMudanca } from '../src/servicos/acompanhamento_pedido.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;
const SENHA = 'senha-de-teste-123';
const EMAIL = 'acompanha@teste.invalid';

describe('acompanhamento do próprio pedido de mudança', () => {
  let orgId: string;
  let ctxCandidato: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    const org = await novaOrganizacao();
    orgId = org.id;
    await criarLicenca(bancos.plataforma, { organizacaoId: orgId, tipo: 'plano', plano: 'essencial', validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, orgId, 'portal_morador', true);
    let codigo = '';
    await iniciarCadastroCandidato(app, orgId, EMAIL, async (c) => { codigo = c; });
    await concluirCadastroCandidato(app, orgId, { email: EMAIL, codigo, nome: 'Acompanha', senha: SENHA });
    const u = await bancos.dono.query('SELECT id FROM identidade.usuarios WHERE email = $1', [EMAIL]);
    const usuarioId: string = u.rows[0].id;
    ctxCandidato = { organizacaoId: orgId, usuarioId };
    await bancos.dono.query(
      `INSERT INTO servicos.autorizacoes_mudanca
         (organizacao_id, protocolo, nome, email, unidade_identificador, data_prevista, estado, email_verificado_em)
       VALUES ($1, 'MUD-TESTE-1', 'Acompanha', $2, 'UNI-1', now()::date, 'aberta', now())`,
      [orgId, EMAIL],
    );
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('candidato vê o próprio pedido com e-mail verificado', async () => {
    const p = await meuPedidoMudanca(app, ctxCandidato, EMAIL);
    expect(p).toMatchObject({ protocolo: 'MUD-TESTE-1', estado: 'aberta', emailVerificado: true, documentosEnviados: 0 });
  });

  it('sem pedido para o e-mail, retorna null', async () => {
    expect(await meuPedidoMudanca(app, ctxCandidato, 'sem-pedido@teste.invalid')).toBeNull();
  });

  it('usuário sem permissão de acompanhar é recusado', async () => {
    const usuarioId = await criarUsuario(app, { email: 'semperm@teste.invalid', nome: 'Sem', senha: SENHA });
    await expect(meuPedidoMudanca(app, { organizacaoId: orgId, usuarioId }, 'semperm@teste.invalid')).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
