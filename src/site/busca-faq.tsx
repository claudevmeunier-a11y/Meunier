/** Caixa de busca do FAQ. Formulário simples: funciona sem JavaScript e leva à tela de perguntas frequentes. */
export function BuscaFaq({ termo = '' }: { termo?: string }) {
  return (
    <form action="/portal/faq" role="search" className="admin-busca faq-busca">
      <input type="search" name="q" defaultValue={termo} maxLength={120} required aria-label="Digite sua dúvida" placeholder="Digite sua dúvida. Ex.: não recebi o boleto" />
      <button type="submit" aria-label="Buscar">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></svg>
      </button>
    </form>
  );
}
