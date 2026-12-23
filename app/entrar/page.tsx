import { FormularioEntrada } from './formulario';
import { destinoSeguro } from '@/src/site/destino';
import { sessaoBase } from '@/src/site/sessao';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
import { redirect } from 'next/navigation';

export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ destino?: string; redefinida?: string; senha?: string; email?: string }> }) {
  const { destino, redefinida, senha, email } = await searchParams;
  const sessao = await sessaoBase();
  if (sessao) redirect(destino ? destinoSeguro(destino) : await areaInicialDoContexto(sessao.ctx));
  return (
    <section className="pub-login pub-viewport" aria-labelledby="login-titulo">
      <h1 id="login-titulo">Entrar</h1>
      <p>Entre com seu e-mail e sua senha cadastrados na Associação.</p>
      {redefinida && <p role="status">Senha alterada. Entre com a nova senha.</p>}
      {senha === 'nova' && <p role="status">Senha criada. Entre com a nova senha.</p>}
      {senha === 'trocada' && <p role="status">Senha alterada. Entre com a nova senha.</p>}
      {email === 'trocado' && <p role="status">E-mail de acesso alterado. Entre com o novo e-mail e a sua senha.</p>}
      <FormularioEntrada destino={destino ? destinoSeguro(destino) : ''} />
      <p><a href="/entrar/esqueci">Esqueci minha senha</a></p>
    </section>
  );
}
