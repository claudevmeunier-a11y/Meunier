import { CATEGORIAS_FICHA, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';

/** Campos do formulário de ficha. O servidor descarta o que não couber na categoria escolhida. */
export function CamposFicha({ nomeCategoria = 'categoria' }: { nomeCategoria?: string }) {
  return (
    <>
      <p>
        <label>Tipo<br />
          <select name={nomeCategoria} required defaultValue="dependente">
            {CATEGORIAS_FICHA.map((c) => <option key={c} value={c}>{ROTULOS_CATEGORIA[c]}</option>)}
          </select>
        </label>
      </p>
      <p><label>Nome (pessoa ou pet)<br /><input name="nome" maxLength={100} /></label></p>
      <p><label>Parentesco / vínculo<br /><input name="parentesco" maxLength={100} /></label></p>
      <p><label>Telefone<br /><input name="telefone" maxLength={100} /></label></p>
      <p><label>Data de entrada (morador)<br /><input type="date" name="entrada" /></label></p>
      <p><label>Data de saída (morador)<br /><input type="date" name="saida" /></label></p>
      <p>
        <label>Responsável pela unidade (morador)<br />
          <select name="responsavel" defaultValue="">
            <option value="">—</option>
            <option value="sim">sim</option>
            <option value="nao">não</option>
          </select>
        </label>
      </p>
      <p><label>Espécie (pet)<br /><input name="especie" maxLength={100} /></label></p>
      <p><label>Raça (pet)<br /><input name="raca" maxLength={100} /></label></p>
      <p>
        <label>Porte (pet)<br />
          <select name="porte" defaultValue="">
            <option value="">—</option>
            <option value="pequeno">pequeno</option>
            <option value="medio">médio</option>
            <option value="grande">grande</option>
          </select>
        </label>
      </p>
      <p><label>Placa (veículo)<br /><input name="placa" maxLength={10} /></label></p>
      <p><label>Marca (veículo)<br /><input name="marca" maxLength={100} /></label></p>
      <p><label>Modelo (veículo)<br /><input name="modelo" maxLength={100} /></label></p>
      <p><label>Cor (veículo)<br /><input name="cor" maxLength={100} /></label></p>
    </>
  );
}

/** Lê o formulário de ficha. Campos vazios são ignorados. */
export function lerCamposFicha(fd: FormData, nomeCategoria = 'categoria'): { categoria: string; dados: Record<string, string> } {
  const campos = ['nome', 'parentesco', 'telefone', 'entrada', 'saida', 'responsavel', 'especie', 'raca', 'porte', 'placa', 'marca', 'modelo', 'cor'];
  const dados: Record<string, string> = {};
  for (const c of campos) dados[c] = String(fd.get(c) ?? '');
  return { categoria: String(fd.get(nomeCategoria) ?? ''), dados };
}
