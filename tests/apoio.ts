import { randomUUID } from 'node:crypto';
import { criarPool } from '../src/nucleo/db.js';
import { criarUsuario } from '../src/identidade/servico.js';
import { criarOrganizacao } from '../src/plataforma/servico.js';

export const bancos = {
  dono: criarPool(process.env.DATABASE_OWNER_URL!),
  app: criarPool(process.env.DATABASE_URL!),
  plataforma: criarPool(process.env.DATABASE_PLATAFORMA_URL!),
};

export const SENHA = 'senha-forte-de-teste-123';
export const curto = () => randomUUID().slice(0, 8);

export async function novoUsuario(prefixo = 'usuario'): Promise<{ id: string; email: string }> {
  const email = `${prefixo}-${curto()}@teste.invalid`;
  const id = await criarUsuario(bancos.app, { email, nome: 'Usuário de teste', senha: SENHA });
  return { id, email };
}

/** Cria uma organização com um administrador inicial. */
export async function novaOrganizacao(): Promise<{ id: string; admin: { id: string; email: string } }> {
  const admin = await novoUsuario('admin');
  const id = await criarOrganizacao(bancos.plataforma, {
    slug: `org-${curto()}`,
    nome: 'Organização de teste',
    administradorEmail: admin.email,
  });
  return { id, admin };
}

export async function fecharBancos(): Promise<void> {
  await Promise.all(Object.values(bancos).map((p) => p.end()));
}
