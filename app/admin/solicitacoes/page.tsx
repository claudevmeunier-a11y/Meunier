import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** A lista de ocorrências fica na Visão geral (/admin/painel). Mantém os filtros de links antigos. */
export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = new URLSearchParams(Object.entries(await searchParams).filter(([, v]) => v) as [string, string][]).toString();
  redirect(`/admin/painel${q ? `?${q}` : ''}#ocorrencias`);
}
