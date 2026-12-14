import type { SituacaoSolicitacao } from '@/src/servicos/minhas_solicitacoes';

export const ROTULO_SITUACAO: Record<SituacaoSolicitacao, string> = {
  analise: 'Em análise',
  pendencia: 'Pendência',
  concluida: 'Concluída',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
};

export const ACAO_SITUACAO: Record<SituacaoSolicitacao, string> = {
  analise: 'Acompanhar',
  pendencia: 'Regularizar',
  concluida: 'Visualizar',
  recusada: 'Visualizar motivo',
  cancelada: 'Visualizar',
};

export function RotuloSituacao({ situacao }: { situacao: SituacaoSolicitacao }) {
  return <span className={`sol-badge sol-badge-${situacao}`}>{ROTULO_SITUACAO[situacao]}</span>;
}

export function PageBanner({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  return (
    <header className="sol-banner">
      <h1>{titulo}</h1>
      <p>{subtitulo}</p>
    </header>
  );
}

const ITENS_NAV = [
  { href: '/portal', rotulo: 'Início' },
  { href: '/portal/solicitacoes', rotulo: 'Minhas solicitações' },
  { href: '/portal/documentos', rotulo: 'Documentos' },
  { href: '/meu-perfil', rotulo: 'Meu perfil' },
];

/** Navegação do Portal do Morador. A rota ativa é marcada pelo caminho atual. */
export function ResidentNavigation({ caminhoAtual }: { caminhoAtual: string }) {
  return (
    <nav aria-label="Portal do Morador" className="sol-nav">
      {ITENS_NAV.map((i) => {
        const ativo = caminhoAtual === i.href;
        return (
          <a key={i.href} href={i.href} className={ativo ? 'sol-nav-item ativo' : 'sol-nav-item'} aria-current={ativo ? 'page' : undefined}>
            <span className="sol-nav-texto">{i.rotulo}</span>
          </a>
        );
      })}
    </nav>
  );
}

/** Serviços já implementados. Os demais tipos entram aqui quando forem construídos. */
export const SERVICOS_DISPONIVEIS = [{ valor: 'mudanca', rotulo: 'Autorização de mudança', href: '/servicos-online' }];
