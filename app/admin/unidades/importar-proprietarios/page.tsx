import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { FormularioProprietarios } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Importar proprietários · Administração' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('unidades.dados')) return <p role="alert">Sua conta não tem permissão para importar proprietários.</p>;
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Importar proprietários</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" /></svg>
      </div>
      <section className="perfis-bloco" aria-label="Importação">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /></svg>
          <span>Primeiro veja a prévia. Só depois de confirmar, os proprietários são lançados nas unidades. O CPF é gravado cifrado. Importar o mesmo arquivo de novo não duplica.</span>
        </header>
        <div className="perfis-conteudo">
          <FormularioProprietarios />
        </div>
      </section>
    </div>
  );
}
