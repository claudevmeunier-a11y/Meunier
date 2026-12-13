import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, encerrarVinculo, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';
import { decidirItemFicha, fichaDaUnidade, incluirItemFicha, minhaFicha, solicitarItemFicha, solicitarSaidaItemFicha, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('validação da ficha: só o necessário', () => {
  it('descarta campos fora da categoria e normaliza a placa', () => {
    const d = validarItemFicha('veiculo', { placa: ' abc1d23 ', marca: 'Marca X', cor: 'Prata', cpf: '000.000.000-00', dono: 'x' });
    expect(d).toEqual({ placa: 'ABC1D23', marca: 'Marca X', cor: 'Prata' });
  });
  it('recusa placa inválida, porte inválido e categoria inexistente', () => {
    expect(() => validarItemFicha('veiculo', { placa: '12345' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('pet', { nome: 'Rex', porte: 'enorme' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('animal', { nome: 'x' })).toThrow(ErroValidacao);
  });
  it('exige o nome de pessoas e pets', () => {
    expect(() => validarItemFicha('dependente', { parentesco: 'filho' })).toThrow(ErroValidacao);
  });
});

describe('ficha cadastral da unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let admin2: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string; email: string };
  let unidade: string;
  let itemPet: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const a2 = await novoUsuario('admin2-ficha');
    await adicionarParticipante(app, admin, { email: a2.email, papeis: ['administrador'] });
    admin2 = { organizacaoId: org.id, usuarioId: a2.id };
    const m = await novoUsuario('morador-ficha');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id, email: m.email };
    unidade = await criarUnidade(app, admin, { identificador: 'FIC-01', tipo: 'apartamento' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'proprietario' });
  });
  afterAll(fecharBancos);

  it('inclusão pela administração fica pendente até outra pessoa validar', async () => {
    itemPet = await incluirItemFicha(app, admin, unidade, 'pet', { nome: 'Rex', especie: 'cão', porte: 'medio' });
    expect((await fichaDaUnidade(app, admin, unidade)).find((i) => i.id === itemPet)?.estado).toBe('pendente');
    await expect(decidirItemFicha(app, admin, itemPet, 'incluir')).rejects.toBeInstanceOf(ErroAutorizacao);
    await decidirItemFicha(app, admin2, itemPet, 'incluir');
    expect((await fichaDaUnidade(app, admin, unidade)).find((i) => i.id === itemPet)?.estado).toBe('validado');
  });

  it('morador solicita veículo e ele só aparece após validação', async () => {
    const id = await solicitarItemFicha(app, morador, unidade, 'veiculo', { placa: 'ABC1234', marca: 'Marca', modelo: 'M1', cor: 'Branco' });
    expect((await minhaFicha(app, morador, unidade)).map((i) => i.id)).toContain(id);
    await expect(decidirItemFicha(app, morador, id, 'incluir')).rejects.toBeInstanceOf(ErroAutorizacao);
    await decidirItemFicha(app, admin, id, 'incluir');
  });

  it('morador pede saída de pet e a administração encerra', async () => {
    await solicitarSaidaItemFicha(app, morador, itemPet);
    await decidirItemFicha(app, admin, itemPet, 'encerrar');
    expect((await fichaDaUnidade(app, admin, unidade)).map((i) => i.id)).not.toContain(itemPet);
  });

  it('encerrar sem pedido de saída é recusado', async () => {
    const id = await incluirItemFicha(app, admin, unidade, 'contato_emergencia', { nome: 'Ana', telefone: '19 99999-0000' });
    await decidirItemFicha(app, admin2, id, 'incluir');
    await expect(decidirItemFicha(app, admin, id, 'encerrar')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('sem vínculo ativo, o morador não solicita nem vê a ficha', async () => {
    const outroMorador = await novoUsuario('sem-vinculo-ficha');
    await adicionarParticipante(app, admin, { email: outroMorador.email, papeis: ['morador'] });
    const ctx = { organizacaoId: org.id, usuarioId: outroMorador.id };
    await expect(solicitarItemFicha(app, ctx, unidade, 'dependente', { nome: 'Lia', nascimento: '2014-02-02', sexo: 'feminino' })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(minhaFicha(app, ctx, unidade)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('novo ocupante não vê a ficha de quem saiu antes', async () => {
    // a ficha existente é do proprietário anterior; o novo locatário começa depois
    const vinculoAntigo = (await minhasUnidades(app, morador))[0].vinculoId;
    await encerrarVinculo(app, admin, vinculoAntigo);
    const novo = await novoUsuario('novo-ocupante');
    await adicionarParticipante(app, admin, { email: novo.email, papeis: ['morador'] });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: novo.email, tipo: 'locatario' });
    // o início do vínculo novo é empurrado para o dia seguinte, para que itens de hoje sejam anteriores a ele
    await bancos.dono.query("UPDATE cadastro.vinculos SET inicio = inicio + 1 WHERE usuario_id = $1 AND fim IS NULL", [novo.id]);
    expect(await minhaFicha(app, { organizacaoId: org.id, usuarioId: novo.id }, unidade)).toEqual([]);
  });

  it('outra organização não vê a ficha', async () => {
    await expect(fichaDaUnidade(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, unidade)).resolves.toEqual([]);
  });
});
