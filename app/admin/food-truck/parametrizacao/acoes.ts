'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { salvarParametros } from '@/src/servicos/food_truck_parametros';
import { republicarVisitasFuturas } from '@/src/servicos/publicacao_agenda/visita';
import { exigirAdministracao } from '@/src/site/sessao';
import { enviarEmailTesteFoodTruck } from '@/src/servicos/food_truck_automacao';
import { enviarEmail } from '@/src/seguranca/email';

const CAMINHO = '/admin/food-truck/parametrizacao';

export async function salvarParametrosAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const n = (campo: string) => Number(fd.get(campo) ?? NaN);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  let tipo: 'ok' | 'erro' = 'ok';
  let msg = 'Regras salvas.';
  try {
    const { horarioMudou } = await salvarParametros(obterPool(), ctx, {
      vagas: { salgado: n('vagasSalgado'), doce: n('vagasDoce'), livre: n('vagasLivre') },
      visitasSemana: n('visitasSemana'), visitasMes: n('visitasMes'),
      horaInicio: n('horaInicio'), horaFim: n('horaFim'), horaLimite: n('horaLimite'),
      mesesBloqueio: [n('meses1'), n('meses2'), n('meses3')], cancelaApartir: n('cancelaApartir'),
      regrasOficiaisDesde: String(fd.get('regrasOficiaisDesde') ?? '').trim() || null,
      confirmacaoDesde: String(fd.get('confirmacaoDesde') ?? '').trim() || null,
    }, hoje);
    if (horarioMudou) {
      const r = await republicarVisitasFuturas(obterPool(), ctx.organizacaoId, hoje);
      if (r.atualizados) msg += ` Eventos atualizados na Agenda Oficial: ${r.atualizados}.`;
      if (r.falhas) msg += ` Eventos que precisam de ajuste manual na agenda: ${r.falhas}.`;
    }
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao || erro instanceof ErroValidacao)) throw erro;
    tipo = 'erro';
    msg = erro.message;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

/** Envia o lembrete de confirmação como teste, pelo canal real de e-mail do sistema. */
export async function enviarEmailTesteAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  let destino = `${CAMINHO}?ok=${encodeURIComponent('E-mail de teste enviado. Confira a caixa de entrada (e o spam).')}#email-teste`;
  try {
    await enviarEmailTesteFoodTruck(obterPool(), ctx, String(fd.get('para') ?? ''), enviarEmail);
  } catch (erro) {
    const msg = erro instanceof ErroAutorizacao || erro instanceof ErroValidacao
      ? erro.message
      : `Não foi possível enviar: ${erro instanceof Error ? erro.message : 'falha no envio'}`;
    destino = `${CAMINHO}?erro=${encodeURIComponent(msg.slice(0, 200))}#email-teste`;
  }
  redirect(destino);
}
