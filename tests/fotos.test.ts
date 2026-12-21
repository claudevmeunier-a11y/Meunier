import { APROVACAO_EM_DUPLA } from '../src/seguranca/politica.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { enviarImagem, fotosPublicadas, imagemPublicada, LIMITE_BYTES_IMAGEM, publicarImagem, tipoImagemReal } from '../src/conteudo/servico.js';

const app = bancos.app;
// Assinatura PNG mínima + preenchimento: basta para o teste de tipo real.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), Buffer.alloc(32, 3)]);

describe('tipo real da imagem', () => {
  it('reconhece JPEG, PNG e WebP pela assinatura', () => {
    expect(tipoImagemReal(JPEG)).toBe('image/jpeg');
    expect(tipoImagemReal(PNG)).toBe('image/png');
    expect(tipoImagemReal(WEBP)).toBe('image/webp');
  });
  it('recusa arquivos que só fingem ser imagem', () => {
    expect(tipoImagemReal(Buffer.from('<svg onload=alert(1)></svg>'))).toBeNull();
    expect(tipoImagemReal(Buffer.from('MZ\x90\x00 executavel'))).toBeNull();
  });
});

describe('fotos do site: revisão e publicação', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let revisor: { organizacaoId: string; usuarioId: string };
  let fotoId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['site_publico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'site_publico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const r = await novoUsuario('revisor-foto');
    await adicionarParticipante(app, admin, { email: r.email, papeis: ['gestor_sistema'] });
    revisor = { organizacaoId: org.id, usuarioId: r.id };
  });
  afterAll(fecharBancos);

  it('envia foto como rascunho, sem publicá-la', async () => {
    fotoId = await enviarImagem(app, admin, { nome: 'piscina.png', dados: PNG, legenda: 'Piscina' });
    expect(await imagemPublicada(app, org.id, fotoId)).toBeNull();
    expect((await fotosPublicadas(app, org.id)).map(f => f.id)).not.toContain(fotoId);
  });

  it.skipIf(!APROVACAO_EM_DUPLA)('o autor não publica a própria foto', async () => {
    await expect(publicarImagem(app, admin, fotoId)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outra pessoa publica e a foto passa a ser entregue ao site', async () => {
    await publicarImagem(app, revisor, fotoId);
    const img = await imagemPublicada(app, org.id, fotoId);
    expect(img?.tipo).toBe('image/png');
    expect(img?.dados.equals(PNG)).toBe(true);
    expect((await fotosPublicadas(app, org.id)).map(f => f.id)).toContain(fotoId);
  });

  it('prioriza a foto identificada pela legenda Portaria', async () => {
    const portaria = await enviarImagem(app, admin, { nome: 'portaria.jpg', dados: JPEG, legenda: 'Portaria' });
    await publicarImagem(app, revisor, portaria);
    expect((await fotosPublicadas(app, org.id))[0]).toEqual({ id: portaria, principal: true });
  });

  it('outra organização não recebe a foto, mesmo com o ID', async () => {
    expect(await imagemPublicada(app, outra.id, fotoId)).toBeNull();
    expect((await fotosPublicadas(app, outra.id)).map(f => f.id)).not.toContain(fotoId);
  });

  it('recusa arquivo que não é imagem e arquivo acima de 3 MB', async () => {
    await expect(enviarImagem(app, admin, { nome: 'x.svg', dados: Buffer.from('<svg></svg>') })).rejects.toBeInstanceOf(ErroValidacao);
    const grande = Buffer.concat([PNG, Buffer.alloc(LIMITE_BYTES_IMAGEM)]);
    await expect(enviarImagem(app, admin, { nome: 'grande.png', dados: grande })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('pessoa sem permissão de edição não envia foto', async () => {
    const m = await novoUsuario('sem-foto');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    await expect(enviarImagem(app, { organizacaoId: org.id, usuarioId: m.id }, { nome: 'a.png', dados: PNG })).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
