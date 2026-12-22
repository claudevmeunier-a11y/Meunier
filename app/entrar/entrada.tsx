import { FormularioEntrada } from './formulario';
import { destinoSeguro } from '@/src/site/destino';
import { sessaoBase } from '@/src/site/sessao';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
import { redirect } from 'next/navigation';


export type ParametrosEntrada = Promise<{ destino?: string; redefinida?: string; senha?: string }>;
export async function Entrada({ searchParams, perfil }: { searchParams: ParametrosEntrada; perfil?: 'morador' | 'restaurante' }) {
  const { destino: solicitado, redefinida, senha } = await searchParams;
  const destino = perfil ? undefined : solicitado;
  const sessao = await sessaoBase();
  if (sessao) redirect(destino ? destinoSeguro(destino) : await areaInicialDoContexto(sessao.ctx));
  return (
    <section className="pub-login pub-viewport" aria-labelledby="login-titulo">
      <h1 id="login-titulo">{perfil === 'morador' ? 'Portal do Morador' : perfil === 'restaurante' ? 'Portal do Restaurante' : 'Entrar'}</h1>
      <p>Entre com seu e-mail e sua senha cadastrados na Associação.</p>
      {redefinida && <p role="status">Senha alterada. Entre com a nova senha.</p>}
      {senha === 'nova' && <p role="status">Senha criada. Entre com a nova senha.</p>}
      <FormularioEntrada destino={destino ? destinoSeguro(destino) : ''} />
      <p><a href="/entrar/esqueci">Esqueci minha senha</a></p>
      {perfil ? <p><a href="/entrar">Outros acessos</a></p> : <nav aria-label="Acessos específicos" style={{display:"flex",gap:12,flexWrap:"wrap"}}><a className="pub-botao" href="/entrar/morador">Morador</a><a className="pub-botao" href="/entrar/restaurante">Restaurante</a></nav>}
    </section>
  );
}
