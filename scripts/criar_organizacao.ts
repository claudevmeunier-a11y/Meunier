import { pathToFileURL } from 'node:url';
import { criarPool } from '../src/nucleo/db';
import { criarUsuario } from '../src/identidade/servico';
import { criarLicenca, criarOrganizacao, definirModulo } from '../src/plataforma/servico';
import type pg from 'pg';
import { transacao } from '../src/nucleo/db';
import { registrar } from '../src/auditoria/registro';

/**
 * Cria a organização inicial do site (Golden Park) e o administrador inicial.
 * Uso exclusivo de configuração inicial, com DATABASE_OWNER_URL. Não grava senhas.
 *
 * Variáveis de ambiente:
 *   DATABASE_OWNER_URL      conexão do dono do banco (a mesma usada em `npm run migrar`)
 *   MEUNIER_ADMIN_EMAIL     e-mail do administrador inicial
 *   MEUNIER_ADMIN_NOME      nome do administrador inicial
 *   MEUNIER_ADMIN_SENHA     senha do administrador (mínimo 12 caracteres)
 */

export const SLUG_GOLDEN_PARK = 'golden-park';
export const NOME_GOLDEN_PARK = 'Golden Park Ecolazer Residence';

/** Módulos liberados na fase de testes (sem cobrança). */
export const MODULOS_INICIAIS = [
  'site_publico',
  'portal_morador',
  'cadastro_basico',
  'comunicados',
  'cadastro_avancado',
  'mudancas',
];

export async function configurarOrganizacaoInicial(
  pool: pg.Pool,
  p: { adminEmail: string; adminNome: string; adminSenha: string },
): Promise<string> {
  await criarUsuario(pool, { email: p.adminEmail, nome: p.adminNome, senha: p.adminSenha });
  const orgId = await criarOrganizacao(pool, {
    slug: SLUG_GOLDEN_PARK,
    nome: NOME_GOLDEN_PARK,
    administradorEmail: p.adminEmail,
  });
  const validaDe = new Date().toISOString().slice(0, 10);
  await criarLicenca(pool, {
    organizacaoId: orgId,
    tipo: 'especial',
    modulos: MODULOS_INICIAIS,
    validaDe,
    validaAte: null,
  });
  for (const modulo of MODULOS_INICIAIS) {
    await definirModulo(pool, orgId, modulo, true);
  }
  return orgId;
}


/** Adiciona outro administrador à organização (ex.: quem publica o que outro envia). */
export async function adicionarSegundoAdministrador(
  pool: pg.Pool,
  p: { orgId: string; email: string; nome: string; senha: string },
): Promise<string> {
  const usuarioId = await criarUsuario(pool, { email: p.email, nome: p.nome, senha: p.senha });
  return transacao(pool, async (c) => {
    const participacaoId = (
      await c.query('INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id', [p.orgId, usuarioId])
    ).rows[0].id as string;
    const papel = (await c.query("SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'administrador'", [p.orgId])).rows[0];
    await c.query(
      'INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)',
      [p.orgId, participacaoId, papel.id],
    );
    await registrar(c, { organizacaoId: p.orgId, acao: 'participante_adicionado', alvoTipo: 'participacao', alvoId: participacaoId, dados: { papel: 'administrador' } });
    return participacaoId;
  });
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_OWNER_URL;
  if (!url) {
    console.error('Defina DATABASE_OWNER_URL');
    process.exit(1);
  }
  const pool = criarPool(url);
  try {
    if (process.argv.includes('--segundo-administrador')) {
      const orgId = process.env.MEUNIER_ORG_ID;
      const email = process.env.MEUNIER_SEGUNDO_EMAIL;
      const nome = process.env.MEUNIER_SEGUNDO_NOME;
      const senha = process.env.MEUNIER_SEGUNDO_SENHA;
      if (!orgId || !email || !nome || !senha) {
        console.error('Defina MEUNIER_ORG_ID, MEUNIER_SEGUNDO_EMAIL, MEUNIER_SEGUNDO_NOME e MEUNIER_SEGUNDO_SENHA');
        process.exit(1);
      }
      await adicionarSegundoAdministrador(pool, { orgId, email, nome, senha });
      console.log('Segundo administrador criado.');
      return;
    }
    const adminEmail = process.env.MEUNIER_ADMIN_EMAIL;
    const adminNome = process.env.MEUNIER_ADMIN_NOME;
    const adminSenha = process.env.MEUNIER_ADMIN_SENHA;
    if (!adminEmail || !adminNome || !adminSenha) {
      console.error('Defina MEUNIER_ADMIN_EMAIL, MEUNIER_ADMIN_NOME e MEUNIER_ADMIN_SENHA');
      process.exit(1);
    }
    const orgId = await configurarOrganizacaoInicial(pool, { adminEmail, adminNome, adminSenha });
    console.log('Organização criada. Adicione esta linha ao .env.local:');
    console.log(`MEUNIER_ORG_ID=${orgId}`);
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((erro) => {
    console.error(erro);
    process.exit(1);
  });
}
