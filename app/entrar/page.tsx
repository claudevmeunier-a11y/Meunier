import { FormularioEntrada } from './formulario';
import { destinoSeguro } from '@/src/site/destino';
import { sessaoBase } from '@/src/site/sessao';
import { sairAcao } from '@/src/site/acoes-sessao';

export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ destino?: string; redefinida?: string; senha?: string }> }) {
  const { destino, redefinida, senha } = await searchParams;
  const sessao = await sessaoBase();
  if (sessao) {
    return (
      <>
        <h1>Entrar</h1>
        <p role="status">Você já está conectado.</p>
        <p><a href="/admin">Ir para a administração</a></p>
        <p><a href="/">Voltar ao início</a></p>
        <form action={sairAcao}><button className="botao" type="submit">Sair</button></form>
      </>
    );
  }
  return (
    <>
      <h1>Entrar</h1>
      <p>Acesso para moradores e para a administração do site.</p>
      {redefinida && <p role="status">Senha alterada. Entre com a nova senha.</p>}
      {senha === 'nova' && <p role="status">Senha criada. Entre com a nova senha.</p>}
      <FormularioEntrada destino={destino ? destinoSeguro(destino) : ''} />
      <p><a href="/entrar/esqueci">Esqueci minha senha</a></p>
    </>
  );
}
