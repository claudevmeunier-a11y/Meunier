import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { pastasLegiveis, PASTAS_BIBLIOTECA } from '../src/biblioteca/servico.js';

describe('pastas da biblioteca por perfil', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let morador: { id: string };
  beforeAll(async () => {
    org = await novaOrganizacao();
    morador = await novoUsuario('bib_morador');
    const d = bancos.dono;
    const pa = (await d.query('INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id', [org.id, morador.id])).rows[0].id;
    await d.query("INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) SELECT $1, $2, id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'morador'", [org.id, pa]);
    await d.query("INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao) SELECT $1, id, 'biblioteca.ver' FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'morador' ON CONFLICT DO NOTHING", [org.id]);
    // Leitura padrão da migração 0119 para esta organização de teste.
    await d.query(`INSERT INTO servicos.biblioteca_leitura (organizacao_id, categoria, papel_id)
      SELECT $1, c, p.id FROM identidade.papeis p CROSS JOIN unnest(ARRAY['documentos_institucionais','atas','regulamento_interno','regulamentos_areas_comuns','leis','decretos','projetos_associacao','informacoes_uteis','comunicados']) c
       WHERE p.organizacao_id = $1 AND p.codigo = 'morador' ON CONFLICT DO NOTHING`, [org.id]);
  });
  afterAll(fecharBancos);

  it('sem permissão de visualização, nenhuma pasta aparece', async () => {
    const outro = await novoUsuario('bib_sem');
    expect(await pastasLegiveis(bancos.app, { organizacaoId: org.id, usuarioId: outro.id })).toEqual([]);
  });

  it('leitura padrão: morador lê as pastas gerais e não lê Comunicação interna nem Guias', async () => {
    expect(PASTAS_BIBLIOTECA).toHaveLength(11);
    const ler = async (cat: string) => (await bancos.dono.query('SELECT servicos.pode_ler_categoria($1, $2, $3) AS ok', [org.id, morador.id, cat])).rows[0].ok as boolean;
    for (const c of ['documentos_institucionais', 'atas', 'regulamento_interno', 'regulamentos_areas_comuns', 'leis', 'decretos', 'projetos_associacao', 'informacoes_uteis', 'comunicados']) expect(await ler(c)).toBe(true);
    expect(await ler('comunicacao_interna')).toBe(false);
    expect(await ler('guias')).toBe(false);
  });
});
