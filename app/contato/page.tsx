import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Contato · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Contato</h1>
      <dl>
        <dt>Telefone</dt><dd>{CONTEUDO.contato.telefone}</dd>
        <dt>E-mail</dt><dd>{CONTEUDO.contato.email}</dd>
        <dt>Horário de atendimento</dt><dd>{CONTEUDO.contato.horario}</dd>
      </dl>
    </>
  );
}
