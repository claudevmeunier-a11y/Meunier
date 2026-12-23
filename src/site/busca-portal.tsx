/** Caixa de busca do portal do morador (cabeçalho). Funciona sem JavaScript; leva à tela de resultados. */
export function BuscaPortal({ termo = '' }: { termo?: string }) {
  return (
    <form action="/portal/busca" role="search" className="admin-busca portal-busca">
      <input type="search" name="q" defaultValue={termo} maxLength={120} required aria-label="Buscar no portal" placeholder="Buscar no portal (ex.: boleto, reserva)" />
      <button type="submit" aria-label="Buscar">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></svg>
      </button>
    </form>
  );
}
