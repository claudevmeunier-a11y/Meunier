'use client';
import { useActionState } from 'react';
import { cadastrarAcao, type EstadoCadastro } from './acoes';

const inicial: EstadoCadastro = {};

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export function FormularioCadastro({ papeis }: { papeis: { codigo: string; nome: string }[] }) {
  const [estado, acao, pendente] = useActionState(cadastrarAcao, inicial);
  return (
    <form action={acao} className="perfis-novo">
      <div className="perfis-novo-campos">
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo"><svg {...ICONE}><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></svg>Nome</span>
          <input name="nome" required minLength={2} maxLength={120} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo"><svg {...ICONE}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>E-mail</span>
          <input name="email" type="email" required maxLength={200} autoComplete="off" />
        </label>
      </div>
      <fieldset className="perfis-novo-perfil">
        <legend><svg {...ICONE}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>Perfil (permissões)</legend>
        {papeis.map((p) => (
          <label key={p.codigo}>
            <input type="checkbox" name="papeis" value={p.codigo} /> {p.nome}
          </label>
        ))}
      </fieldset>
      <button className="perfis-cadastrar" type="submit" disabled={pendente}>
        <svg {...ICONE}><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a7 7 0 0 1 14 0v1" /><path d="M19 8v6M16 11h6" /></svg>
        {pendente ? 'Cadastrando…' : 'Cadastrar pessoa'}
      </button>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.senhaTemporaria && (
        <div role="status">
          <p>Conta criada para <strong>{estado.email}</strong>. Anote a senha temporária agora: ela não será mostrada de novo. A pessoa deve trocá-la no primeiro acesso.</p>
          <p><code className="perfis-codigo-destaque">{estado.senhaTemporaria}</code></p>
        </div>
      )}
      {estado.contaExistente && (
        <p role="status">Acesso incluído para <strong>{estado.email}</strong>. Este e-mail já tinha conta no sistema, por isso nenhuma senha nova foi gerada. Para entregar uma senha temporária, abra a pessoa na lista (ícone de editar) e use “Gerar senha temporária”.</p>
      )}
    </form>
  );
}
