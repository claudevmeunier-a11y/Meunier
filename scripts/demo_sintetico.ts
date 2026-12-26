import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { criarPool } from '../src/nucleo/db';
import { criarUsuario } from '../src/identidade/servico';
import { criarOrganizacao, criarLicenca, definirModulo } from '../src/plataforma/servico';
import { adicionarParticipante } from '../src/identidade/participacoes';
import { iniciarCadastroCandidato, concluirCadastroCandidato } from '../src/identidade/cadastro_candidato';
import { criarUnidade } from '../src/cadastro/servico';
import { somarDiasUteis } from '../src/obras/calendario';
import { solicitarAutorizacaoMudanca, confirmarEmailMudanca, confirmarContatoMudanca } from '../src/servicos/servico';

/**
 * Cria dados SINTÉTICOS para demonstração: uma organização de teste, uma unidade, uma administradora,
 * um Setor de Obras, um candidato e um pedido de mudança. Não usa dados reais.
 * Só roda com MEUNIER_DEMO=1 e nunca em produção. E-mails usam o domínio .invalid.
 *
 * Variáveis: DATABASE_OWNER_URL, DATABASE_URL, DATABASE_PLATAFORMA_URL.
 */

const SENHA_DEMO = 'senha-demo-sintetica-123';
const CPF_SINTETICO = '11144477735';

export async function criarDemonstracao(): Promise<{ protocolo: string; emails: Record<string, string> }> {
  if (process.env.MEUNIER_DEMO !== '1') throw new Error('Defina MEUNIER_DEMO=1 para criar os dados de demonstração.');
  if (process.env.NODE_ENV === 'production') throw new Error('Os dados de demonstração não podem ser criados em produção.');

  const dono = criarPool(process.env.DATABASE_OWNER_URL!);
  const app = criarPool(process.env.DATABASE_URL!);
  const plataforma = criarPool(process.env.DATABASE_PLATAFORMA_URL!);
  try {
    const curto = randomUUID().slice(0, 6);
    const emails = {
      admin: `demo-admin-${curto}@teste.invalid`,
      administradora: `demo-administradora-${curto}@teste.invalid`,
      obras: `demo-obras-${curto}@teste.invalid`,
      candidato: `demo-candidato-${curto}@teste.invalid`,
      morador: `demo-morador-${curto}@teste.invalid`,
    };

    await criarUsuario(app, { email: emails.admin, nome: 'Administração (demo)', senha: SENHA_DEMO });
    const orgId = await criarOrganizacao(plataforma, { slug: `demo-${curto}`, nome: 'Demonstração (dados sintéticos)', administradorEmail: emails.admin });
    await criarLicenca(plataforma, { organizacaoId: orgId, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    for (const m of ['portal_morador', 'cadastro_basico']) await definirModulo(plataforma, orgId, m, true);

    const adminId = (await dono.query('SELECT u.id FROM identidade.usuarios u WHERE u.email = $1', [emails.admin])).rows[0].id as string;
    // A conta de demonstração também recebe "Gestor do sistema": é ela que cadastra unidades (unidades.dados)
    // e vincula os demais perfis (usuarios.gerenciar), permissões que o papel "Administrador" não tem.
    await dono.query(
      `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
       SELECT $1, p.id, pa.id FROM identidade.participacoes p, identidade.papeis pa
        WHERE p.organizacao_id = $1 AND p.usuario_id = $2
          AND pa.organizacao_id = $1 AND pa.codigo = 'gestor_sistema'
       ON CONFLICT DO NOTHING`,
      [orgId, adminId],
    );
    const admCtx = { organizacaoId: orgId, usuarioId: adminId };
    await criarUnidade(app, admCtx, { identificador: 'DEMO-1', tipo: 'casa', agrupamento: 'DEMO' });

    await criarUsuario(app, { email: emails.administradora, nome: 'Administradora (demo)', senha: SENHA_DEMO });
    await adicionarParticipante(app, admCtx, { email: emails.administradora, papeis: ['administradora'] });
    await criarUsuario(app, { email: emails.obras, nome: 'Setor de Obras (demo)', senha: SENHA_DEMO });
    await adicionarParticipante(app, admCtx, { email: emails.obras, papeis: ['obras'] });

    await criarUsuario(app, { email: emails.morador, nome: 'Morador (demo)', senha: SENHA_DEMO });
    await adicionarParticipante(app, admCtx, { email: emails.morador, papeis: ['morador'] });

    let codigoCandidato = '';
    await iniciarCadastroCandidato(app, orgId, emails.candidato, async (c) => { codigoCandidato = c; });
    await concluirCadastroCandidato(app, orgId, { email: emails.candidato, codigo: codigoCandidato, nome: 'Candidato (demo)', senha: SENHA_DEMO });

    let codigoPedido = '';
    const protocolo = await solicitarAutorizacaoMudanca(app, orgId, {
      nome: 'Candidato (demo)', email: emails.candidato, cpf: CPF_SINTETICO, unidade: 'DEMO-1',
      dataPrevista: somarDiasUteis(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), 1), condicao: 'inquilino',
    }, async (_e, c) => { codigoPedido = c; });
    await confirmarEmailMudanca(app, orgId, protocolo, emails.candidato, codigoPedido);
    const pedidoId = (await dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
    await confirmarContatoMudanca(app, admCtx, pedidoId);

    return { protocolo, emails };
  } finally {
    await Promise.all([dono.end(), app.end(), plataforma.end()]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  criarDemonstracao()
    .then((r) => {
      console.log('Dados de demonstração criados (sintéticos).');
      console.log(`Pedido de mudança: ${r.protocolo}`);
      console.log(`Senha de todas as contas de demonstração: ${SENHA_DEMO}`);
      console.log('Contas:', JSON.stringify(r.emails, null, 2));
    })
    .catch((e) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    });
}
