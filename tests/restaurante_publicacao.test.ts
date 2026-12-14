import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { listarEventos } from '../src/servicos/eventos_associacao.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import {
  cancelarEventoRestaurante, dadosEventoDoFormulario, dadosFichaDoFormulario, duplicarEventoRestaurante,
  listarEventosRestaurante, publicarEventoRestaurante, salvarFichaRestaurante, salvarRascunhoEvento,
} from '../src/servicos/restaurante.js';

const app = bancos.app;

function fd(c: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe('restaurante: publicação, cancelamento e cópia', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let ctx: { organizacaoId: string; usuarioId: string };
  let eventoId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'plano', plano: 'essencial', validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const resto = await novoUsuario('restaurante');
    await bancos.dono.query(
      `INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2)`,
      [org.id, resto.id],
    );
    await bancos.dono.query(
      `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
       SELECT pa.organizacao_id, pa.id, pap.id
         FROM identidade.participacoes pa
         JOIN identidade.papeis pap ON pap.organizacao_id = pa.organizacao_id AND pap.codigo = 'restaurante'
        WHERE pa.organizacao_id = $1 AND pa.usuario_id = $2`,
      [org.id, resto.id],
    );
    ctx = { organizacaoId: org.id, usuarioId: resto.id };
    await salvarFichaRestaurante(app, ctx, dadosFichaDoFormulario(fd({
      nomeFantasia: 'Restaurante Exemplo', razaoSocial: 'Exemplo Ltda', cnpj: '12345678000190',
      responsavelNome: 'Pessoa Sintética', whatsapp: '19999990000',
    })));
    eventoId = await salvarRascunhoEvento(app, ctx, dadosEventoDoFormulario(fd({
      titulo: 'Noite Italiana', categoria: 'jantar_tematico', data: '2030-06-20', horaInicio: '19:00', horaFim: '23:00',
      localEvento: 'Salão principal', valorPessoa: '89,90',
    })));
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('rascunho não aparece na agenda dos moradores', async () => {
    const agenda = await listarEventos(app, ctx, 2030);
    expect(agenda.find((e) => e.titulo === 'Noite Italiana')).toBeUndefined();
  });

  it('publicar envia o evento ao calendário Restaurante, sem aprovação', async () => {
    await publicarEventoRestaurante(app, ctx, eventoId);
    const agenda = await listarEventos(app, ctx, 2030);
    const item = agenda.find((e) => e.titulo === 'Noite Italiana');
    expect(item?.agenda).toBe('restaurante');
    expect(item?.descricao).toContain('Horário: 19:00 às 23:00');
    expect(item?.descricao).toContain('Valor por pessoa: R$ 89,90');
    const lista = await listarEventosRestaurante(app, org.id);
    expect(lista.find((e) => e.id === eventoId)?.estado).toBe('publicado');
  });

  it('não publica duas vezes', async () => {
    await expect(publicarEventoRestaurante(app, ctx, eventoId)).rejects.toThrow('Só é possível publicar um rascunho.');
  });

  it('cancelar retira o evento da agenda e mantém o registro', async () => {
    await cancelarEventoRestaurante(app, ctx, eventoId);
    const agenda = await listarEventos(app, ctx, 2030);
    expect(agenda.find((e) => e.titulo === 'Noite Italiana')).toBeUndefined();
    const lista = await listarEventosRestaurante(app, org.id);
    expect(lista.find((e) => e.id === eventoId)?.estado).toBe('cancelado');
  });

  it('duplicar cria novo rascunho, sem publicar nada', async () => {
    const novo = await duplicarEventoRestaurante(app, ctx, eventoId);
    const lista = await listarEventosRestaurante(app, org.id);
    expect(lista.find((e) => e.id === novo)?.estado).toBe('rascunho');
    const agenda = await listarEventos(app, ctx, 2030);
    expect(agenda.find((e) => e.titulo === 'Noite Italiana')).toBeUndefined();
  });
});
