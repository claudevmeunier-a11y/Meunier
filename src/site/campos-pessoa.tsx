'use client';
import { useState } from 'react';
import type { TipoPessoa } from './tipos-pessoa';

/** CPF obrigatório. Para dependente o CPF é opcional (crianças nem sempre têm). */
const COM_CPF: TipoPessoa[] = ['proprietario', 'morador_responsavel', 'inquilino', 'conjuge'];
const CPF_OPCIONAL: TipoPessoa[] = ['dependente'];
const COM_NASCIMENTO: TipoPessoa[] = [...COM_CPF, 'dependente'];
const COM_TELEFONE: TipoPessoa[] = [...COM_CPF, 'dependente', 'contato_emergencia'];
const COM_EMAIL: TipoPessoa[] = ['conjuge', 'dependente', 'contato_emergencia'];
const COM_PARENTESCO: TipoPessoa[] = ['dependente', 'contato_emergencia'];

/** Mostra só os campos do tipo escolhido. O servidor valida tudo de novo. */
export function CamposPessoa({ tipos, parentescos }: { tipos: { valor: TipoPessoa; rotulo: string }[]; parentescos: { valor: string; rotulo: string }[] }) {
  const [tipo, setTipo] = useState<TipoPessoa>(tipos[0]!.valor);
  const tem = (lista: TipoPessoa[]) => lista.includes(tipo);
  return (
    <>
      {tipos.length > 1 ? (
        <p><label>Tipo<br />
          <select name="tipoPessoa" required value={tipo} onChange={(e) => setTipo(e.target.value as TipoPessoa)}>
            {tipos.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
          </select>
        </label></p>
      ) : <input type="hidden" name="tipoPessoa" value={tipo} />}
      {tipo === 'proprietario' && (
        <p><label>Mora na unidade?<br />
          <select name="moraNaUnidade" required defaultValue="sim">
            <option value="sim">Sim, é também o morador responsável</option>
            <option value="nao">Não mora na unidade</option>
          </select>
        </label></p>
      )}
      <p><label>Nome completo<br /><input name="nome" required maxLength={100} autoComplete="off" /></label></p>
      {(tem(COM_CPF) || tem(CPF_OPCIONAL)) && (
        <>
          <p><label>{tem(CPF_OPCIONAL) ? 'CPF (opcional)' : 'CPF'}<br /><input key={`cpf-${tipo}`} name="cpf" required={tem(COM_CPF)} maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" /></label></p>
          <p><label>Digite o CPF de novo para confirmar<br /><input key={`cpf2-${tipo}`} name="cpfConfirmacao" required={tem(COM_CPF)} maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" /></label></p>
        </>
      )}
      {tem(COM_PARENTESCO) && (
        <p><label>Parentesco / vínculo<br />
          <select name="parentesco" defaultValue="">
            <option value="">—</option>
            {parentescos.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
          </select>
        </label></p>
      )}
      {tem(COM_TELEFONE) && <p><label>{tipo === 'dependente' ? 'Telefone (opcional)' : 'Telefone'}<br /><input name="telefone" type="tel" inputMode="tel" maxLength={100} autoComplete="off" /></label></p>}
      {tem(COM_NASCIMENTO) && (
        <>
          <p><label>Data de nascimento<br /><input type="date" name="nascimento" required /></label></p>
          <p><label>Sexo<br />
            <select name="sexo" required defaultValue="">
              <option value="" disabled>Escolha</option>
              <option value="masculino">Masculino</option>
              <option value="feminino">Feminino</option>
              <option value="outro">Outro</option>
              <option value="nao_informado">Prefere não informar</option>
            </select>
          </label></p>
        </>
      )}
      {tem(COM_EMAIL) && <p><label>E-mail (opcional, para receber comunicados)<br /><input type="email" name="email" inputMode="email" maxLength={120} autoComplete="off" /></label></p>}
    </>
  );
}
