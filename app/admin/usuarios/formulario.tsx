'use client';
import { useActionState } from 'react';
import { cadastrarAcao, type EstadoCadastro } from './acoes';

const inicial: EstadoCadastro = {};

export function FormularioCadastro({ papeis }: { papeis: { codigo: string; nome: string }[] }) {
  const [estado, acao, pendente] = useActionState(cadastrarAcao, inicial);
  return (
    <form action={acao} className="cartao form-cadastro-perfil">
      <div className="form-cadastro-duas-colunas">
        <label>Nome<input name="nome" required minLength={2} maxLength={120} /></label>
        <label>E-mail<input name="email" type="email" required maxLength={200} autoComplete="off" /></label>
      </div>
      <fieldset>
        <legend>Perfil (permissões)</legend>
        {papeis.map((p) => (
          <label key={p.codigo}>
            <input type="checkbox" name="papeis" value={p.codigo} /> {p.nome}
          </label>
        ))}
      </fieldset>
      <button className="botao" type="submit" disabled={pendente}>{pendente ? 'Cadastrando…' : 'Cadastrar pessoa'}</button>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.senhaTemporaria && (
        <div role="status">
          <p>Conta criada para <strong>{estado.email}</strong>. Anote a senha temporária agora: ela não será mostrada de novo. A pessoa deve trocá-la no primeiro acesso.</p>
          <p><code style={{ fontSize: '1.2rem', letterSpacing: '0.05em' }}>{estado.senhaTemporaria}</code></p>
        </div>
      )}
    </form>
  );
}
