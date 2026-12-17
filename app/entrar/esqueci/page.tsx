import { FormularioEsqueci } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Esqueci minha senha · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <h1>Esqueci minha senha</h1>
      <p>Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha.</p>
      <FormularioEsqueci />
      <p><a href="/entrar">‹ Voltar ao login</a></p>
    </>
  );
}
