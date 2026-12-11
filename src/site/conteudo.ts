/**
 * Conteúdo do site público do Golden Park.
 * `provisorio: true` marca textos que aguardam o conteúdo oficial do cliente.
 * Enquanto for true, as páginas exibem aviso de conteúdo provisório.
 */
export const CONTEUDO = {
  provisorio: false,
  nomeOficial: 'Golden Park Ecolazer Residence',
  localidade: 'Mirassol – SP',
  contato: {
    telefone: '(17) 3512-0112',
    email: 'adm@goldenpark.eco.br',
    horario: 'Seg a sex 07h30 às 16h54 · Sáb, dom e feriados fechado',
  },
  endereco: 'Avenida Marginal Rodovia Washington Luís – Sul, 445, Perímetro Urbano, Mirassol/SP, CEP 15135-759',
  apresentacao:
    'O Golden Park Ecolazer Residence é uma associação de moradores em Mirassol, SP, com áreas de lazer, natureza e uma estrutura pensada para quem busca tranquilidade e qualidade de vida. Aqui você encontra nossa localização e as formas de contato.',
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
