import { redirect } from 'next/navigation';
import { carregarReferencia, listarDemonstrativosPublicados } from '@/src/financeiro/servico';
import { classificar } from '@/src/financeiro/classificacao';
import { calcularIndicadores } from '@/src/financeiro/indicadores';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { PainelFinanceiro } from './painel-financeiro';

const UNIDADES = 657;

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Prestação de contas · Golden Park Ecolazer Residence' };

/** Prestação de contas da associação para o morador: mesma estrutura do demonstrativo do boleto, só com totais consolidados. */
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/financeiro');
  await exigirAcessoPortal(sessao);
  const meses = await listarDemonstrativosPublicados(obterPool(), sessao.ctx);
  const { plano, dePara } = await carregarReferencia(obterPool(), sessao.ctx);
  // A leitura por bloco é derivada: o demonstrativo guardado continua sendo o da contabilidade.
  const analises = Object.fromEntries(
    meses.map((m) => [m.competencia, calcularIndicadores(m, classificar(m, dePara, plano), UNIDADES)]),
  );
  return (
    <div className="perfis-tela portal-tela fin">
      <div className="perfis-titulo">
        <h1>Prestação de contas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {meses.length > 0 ? <PainelFinanceiro meses={meses} analises={analises} /> : <p role="status" className="perfis-aviso">Ainda não há prestação de contas publicada.</p>}
    </div>
  );
}
