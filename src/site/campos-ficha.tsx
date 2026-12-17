import { CATEGORIAS_FICHA, PARENTESCOS, ROTULOS_CATEGORIA, ROTULOS_PARENTESCO } from '@/src/cadastro/ficha';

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
      <p><label>CPF (morador)<br /><input name="cpf" maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" /></label></p>
      <p><label>Digite o CPF de novo para confirmar<br /><input name="cpfConfirmacao" maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" /></label></p>
      <p><label>Nome (pessoa ou pet)<br /><input name="nome" maxLength={100} /></label></p>
      <p>
        <label>Parentesco / vínculo<br />
          <select name="parentesco" defaultValue="">
            <option value="">—</option>
            {PARENTESCOS.map((p) => <option key={p} value={p}>{ROTULOS_PARENTESCO[p]}</option>)}
          </select>
        </label>
      </p>
      <p><label>Telefone<br /><input name="telefone" maxLength={100} /></label></p>
      <p>
        <label>Papel na unidade (morador)<br />
          <select name="papel" defaultValue="">
            <option value="">—</option>
            <option value="responsavel">responsável</option>
            <option value="inquilino">inquilino</option>
            <option value="dependente">dependente</option>
            <option value="nao_mora">não mora na unidade (só proprietário)</option>
          </select>
        </label>
      </p>
      <p><label><input type="checkbox" name="proprietario" value="sim" /> É proprietário da unidade</label></p>
      <p><label>Data de nascimento (morador ou dependente)<br /><input type="date" name="nascimento" /></label></p>
      <p><label>E-mail do dependente (opcional, para receber comunicados)<br /><input type="email" name="email" maxLength={120} /></label></p>
      <p>
        <label>Sexo (morador ou dependente)<br />
          <select name="sexo" defaultValue="">
            <option value="">—</option>
            <option value="masculino">masculino</option>
            <option value="feminino">feminino</option>
            <option value="outro">outro</option>
            <option value="nao_informado">prefiro não informar</option>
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
  const campos = ['nome', 'parentesco', 'telefone', 'papel', 'proprietario', 'cpf', 'cpfConfirmacao', 'nascimento', 'sexo', 'email', 'especie', 'raca', 'porte', 'placa', 'marca', 'modelo', 'cor'];
  const dados: Record<string, string> = {};
  for (const c of campos) dados[c] = String(fd.get(c) ?? '');
  return { categoria: String(fd.get(nomeCategoria) ?? ''), dados };
}
