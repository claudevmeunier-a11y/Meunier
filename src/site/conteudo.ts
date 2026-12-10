/**
 * Conteúdo do site público do Golden Park.
 * `provisorio: true` marca textos que aguardam o conteúdo oficial do cliente.
 * Enquanto for true, as páginas exibem aviso de conteúdo provisório.
 */
export const CONTEUDO = {
  provisorio: true,
  nomeOficial: 'Golden Park Ecolazer Residence',
  localidade: 'Mirassol – SP',
  contato: {
    telefone: '[a confirmar]',
    email: '[a confirmar]',
    horario: '[a confirmar]',
  },
  endereco: '[endereço a confirmar]',
  apresentacao:
    'Bem-vindo ao Golden Park Ecolazer Residence. Conheça nossa estrutura, os serviços disponíveis e como acessar o portal do morador.',
  estrutura: [
    { titulo: 'Áreas de lazer', texto: '[descrição a confirmar]' },
    { titulo: 'Espaços esportivos', texto: '[descrição a confirmar]' },
    { titulo: 'Áreas de convivência', texto: '[descrição a confirmar]' },
  ],
  servicos: [
    { titulo: 'Atendimento administrativo', texto: '[descrição a confirmar]' },
    { titulo: 'Segurança e portaria', texto: '[descrição a confirmar]' },
    { titulo: 'Manutenção', texto: '[descrição a confirmar]' },
  ],
} as const;
