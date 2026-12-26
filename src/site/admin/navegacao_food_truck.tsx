import Link from 'next/link';

/** Áreas da Central de Food Trucks já disponíveis. Novas áreas entram aqui quando forem implementadas. */
const AREAS = [
  { chave: 'inicio', rotulo: 'Dashboard', href: '/admin/food-truck' },
  { chave: 'visao', rotulo: 'Agendamento', href: '/admin/food-truck?aba=agenda#agenda-ft' },
  { chave: 'fornecedores', rotulo: 'Fornecedores', href: '/admin/food-truck/fornecedores' },
  { chave: 'vinculos', rotulo: 'Vincular cadastro', href: '/admin/food-truck/vinculos' },
  { chave: 'fila', rotulo: 'Fila de espera', href: '/admin/food-truck/fila' },
  { chave: 'cancelados', rotulo: 'Cancelados', href: '/admin/food-truck/historico?situacao=cancelada' },
  { chave: 'vagas_fixas', rotulo: 'Vagas fixas', href: '/admin/food-truck/vagas-fixas' },
  { chave: 'comparecimento', rotulo: 'Comparecimento', href: '/admin/food-truck/comparecimento' },
  { chave: 'historico', rotulo: 'Histórico', href: '/admin/food-truck/historico' },
  { chave: 'parametrizacao', rotulo: 'Parametrização', href: '/admin/food-truck/parametrizacao' },
  { chave: 'regras', rotulo: 'Regras de uso', href: '/admin/food-truck/regras' },
] as const;

export function NavegacaoFoodTruck({ atual }: { atual: (typeof AREAS)[number]['chave'] }) {
  return (
    <nav className="ft-adm-nav" aria-label="Áreas do Food Truck">
      {AREAS.map((a) => (
        <Link key={a.chave} href={a.href} className="ft-adm-nav-item" aria-current={a.chave === atual ? 'page' : undefined}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}
