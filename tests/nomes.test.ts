import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { nomeDeBoasVindas, salvarApelido } from '../src/identidade/nomes.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

afterAll(fecharBancos);

describe('saudação com apelido', () => {
  it('usa o apelido quando existe; senão, o primeiro nome', () => {
    expect(nomeDeBoasVindas('Maria Silva Souza', 'Dona Lu')).toBe('Dona Lu');
    expect(nomeDeBoasVindas('Maria Silva Souza', '  ')).toBe('Maria Souza');
    expect(nomeDeBoasVindas('Maria Silva Souza', null)).toBe('Maria Souza');
    expect(nomeDeBoasVindas('Ana', null)).toBe('Ana');
    expect(nomeDeBoasVindas(null, null)).toBe('');
  });

  it('grava, limpa e recusa apelido inválido', async () => {
    const org = await novaOrganizacao();
    const id = org.admin.id;
    await salvarApelido(bancos.app, id, '  Zé   do  Bloco ');
    const lido = await bancos.app.query('SELECT apelido FROM identidade.usuarios WHERE id = $1', [id]);
    expect(lido.rows[0].apelido).toBe('Zé do Bloco');
    await salvarApelido(bancos.app, id, '');
    const vazio = await bancos.app.query('SELECT apelido FROM identidade.usuarios WHERE id = $1', [id]);
    expect(vazio.rows[0].apelido).toBeNull();
    await expect(salvarApelido(bancos.app, id, 'x'.repeat(41))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(salvarApelido(bancos.app, id, 'Ana<script>')).rejects.toBeInstanceOf(ErroValidacao);
  });
});
