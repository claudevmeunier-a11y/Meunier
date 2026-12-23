import { redirect } from 'next/navigation';
import { listarDemonstrativosPublicados } from '@/src/financeiro/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { PainelFinanceiro } from './painel-financeiro';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Prestação de contas · Golden Park Ecolazer Residence' };

/** Prestação de contas da associação para o morador: mesma estrutura do demonstrativo do boleto, só com totais consolidados. */
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/financeiro');
  await exigirAcessoPortal(sessao);
  const meses = await listarDemonstrativosPublicados(obterPool(), sessao.ctx);
  return (
    <div className="perfis-tela portal-tela fin">
      <div className="perfis-titulo">
        <h1>Prestação de contas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {meses.length > 0 ? <PainelFinanceiro meses={meses} /> : <p role="status" className="perfis-aviso">Ainda não há prestação de contas publicada.</p>}
    </div>
  );
}
