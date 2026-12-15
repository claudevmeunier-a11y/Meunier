import { criarPool } from '../src/nucleo/db';
import { AGENDA_ASSOCIACAO_ID, alterarCorEventoAgenda, lerCredenciais, obterCorEventoAgenda, obterPaletaGoogle, obterToken } from '../src/servicos/agenda_google';
import { lerCoresAgenda, validarCoresNaApi } from '../src/servicos/publicacao_agenda/cores';
import { executarCorrecao, levantarEventosVinculados, nomeCor, resumoRelatorio, reverterCorrecao, simularCorrecao, type GoogleCores } from '../src/servicos/publicacao_agenda/correcao_cores';

/**
 * Correção retroativa das cores da Agenda Oficial.
 *   npm run corrigir-cores-agenda                      → simulação (padrão; não altera nada)
 *   npm run corrigir-cores-agenda -- --executar --usuario email@...   → aplica (somente colorId)
 *   npm run corrigir-cores-agenda -- --reverter LOTE --usuario email@... → restaura a cor anterior do lote
 * Variáveis: DATABASE_OWNER_URL e GOOGLE_AGENDA_CREDENCIAIS (as mesmas do site). Nada é gravado no repositório.
 */
async function principal() {
  const args = process.argv.slice(2);
  const executar = args.includes('--executar');
  const iRev = args.indexOf('--reverter');
  const lote = iRev >= 0 ? args[iRev + 1] : `cores-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}`;
  const iUsu = args.indexOf('--usuario');
  const email = iUsu >= 0 ? args[iUsu + 1] : null;
  const pool = criarPool(process.env.DATABASE_OWNER_URL!);
  try {
    const org = (await pool.query(`SELECT id FROM plataforma.organizacoes WHERE slug = 'golden-park'`)).rows[0];
    if (!org) throw new Error('Organização golden-park não encontrada.');
    let usuarioId: string | null = null;
    if (executar || iRev >= 0) {
      if (!email) throw new Error('Informe --usuario com o e-mail de quem executa (fica na auditoria).');
      usuarioId = (await pool.query('SELECT id FROM identidade.usuarios WHERE lower(email) = lower($1)', [email])).rows[0]?.id ?? null;
      if (!usuarioId) throw new Error('Usuário não encontrado.');
    }
    const credenciais = lerCredenciais();
    const token = await obterToken(credenciais);
    const google: GoogleCores = {
      obter: (cal, id) => obterCorEventoAgenda({ calendarId: cal, eventoId: id }, { token }),
      alterar: (cal, id, cor) => alterarCorEventoAgenda({ calendarId: cal, eventoId: id, colorId: cor }, { token }),
    };
    const cores = await lerCoresAgenda(pool, org.id);
    const invalidas = await validarCoresNaApi(cores, () => obterPaletaGoogle({ credenciais }));
    if (invalidas.length) throw new Error(`Cores não existentes na paleta da conta (colors.get): ${invalidas.join(', ')}`);

    if (iRev >= 0) {
      const r = await reverterCorrecao(pool, org.id, usuarioId!, lote!, google);
      console.log(`Reversão do lote ${lote}: ${r.revertidos} revertidos, ${r.mantidos} mantidos (cor alterada depois ou evento ausente), ${r.falhas} falhas.`);
      return;
    }
    const itens = await levantarEventosVinculados(pool, org.id, AGENDA_ASSOCIACAO_ID);
    let linhas = await simularCorrecao(itens, google);
    if (executar) linhas = await executarCorrecao(pool, org.id, usuarioId!, linhas, google, { lote, tamanhoLote: 20, pausaMs: 1000 });
    console.log(executar ? `EXECUÇÃO · lote ${lote}` : 'SIMULAÇÃO (nada foi alterado)');
    console.log('Evento | Data | Origem | Situação | Cor atual | Nova cor');
    for (const l of linhas) {
      console.log([l.nome, l.data.split('-').reverse().join('/'), l.origem, l.resultado ?? l.situacao, nomeCor(l.corAtual), l.corEsperada ? nomeCor(l.corEsperada) : '—'].join(' | ')
        + (l.pendencia ? ` | ${l.pendencia}` : '') + (l.erro ? ` | ${l.erro}` : ''));
    }
    console.log(JSON.stringify(resumoRelatorio(linhas), null, 2));
    if (executar) console.log(`Para reverter: npm run corrigir-cores-agenda -- --reverter ${lote} --usuario ${email}`);
  } finally {
    await pool.end();
  }
}

principal().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
