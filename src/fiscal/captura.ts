import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import {
  baixarAnexo,
  listarAnexos,
  listarMensagens,
  listarPastas,
  obterConta,
  type Buscar,
  type CredenciaisZoho,
} from '../servicos/zoho_mail';
import { lerAnexo } from './anexo';
import { textoComLayout } from './pdf';
import { impressao, registrarDocumento } from './servico';

/**
 * Captura das notas que chegam por e-mail.
 *
 * A caixa da administração recebe nota, fatura e boleto de dezenas de
 * fornecedores. A captura varre as pastas onde esses documentos ficam, lê cada
 * anexo e guarda o que entendeu. O mesmo anexo capturado de novo não duplica:
 * o hash do arquivo é a chave.
 *
 * O acesso ao e-mail é só de leitura. A captura nunca move, marca ou apaga
 * mensagem nenhuma: a caixa continua como estava.
 */

/** Pastas onde a administração guarda os documentos que recebe. */
export const PASTAS_PADRAO = ['Notas fiscais e boletos', 'Boletos e faturas'];

/**
 * Pastas de enviados, varridas à procura do repasse à contabilidade.
 *
 * A administração recebe a nota do fornecedor e a encaminha para a
 * administradora, que é quem lança. Varrer os enviados responde a pergunta que
 * a caixa de entrada não responde: desta nota que chegou, já mandei? É também
 * onde aparece a nota que o fornecedor mandou para outro endereço e alguém
 * repassou sem guardar na pasta.
 */
export const PASTAS_ENVIADOS = ['Sent', 'Enviados', 'Itens enviados'];

/** Para quem o repasse é feito: só estes dois endereços (decisão do dono). */
export const ENDERECOS_CONTABILIDADE = [
  'financeiro@siscarcondominios.com.br',
  'contabilidade@siscarcondominios.com.br',
];

/** Algum destinatário é a contabilidade? Compara o endereço inteiro, em minúsculas. */
export function paraAContabilidade(destinatarios: string, enderecos = ENDERECOS_CONTABILIDADE): boolean {
  return destinatarios
    .toLowerCase()
    .split(/[\s,;<>"']+/)
    .some((d) => enderecos.includes(d));
}

/** Extensões que a captura sabe ler. O resto é ignorado em silêncio. */
const LEGIVEIS = /\.(pdf|xml)$/i;

export type Resultado = {
  mensagensVistas: number;
  anexosLidos: number;
  documentosNovos: number;
  documentosRelidos: number;
  comPendencia: number;
  /** Documentos vistos num e-mail enviado à contabilidade. */
  repassados: number;
  /** Anexos que não deu para ler, com o motivo. */
  falhas: { arquivo: string; motivo: string }[];
};

export type OpcoesCaptura = {
  credenciais?: CredenciaisZoho;
  buscar?: Buscar;
  /** Nomes das pastas a varrer. */
  pastas?: string[];
  /** Varrer também os enviados, para saber o que já foi à contabilidade. */
  comRepasse?: boolean;
  /** Nomes das pastas de enviados. */
  pastasEnviados?: string[];
  /** Endereços da contabilidade, se não forem os padrão. */
  enderecosContabilidade?: string[];
  /** Quantas mensagens olhar por pasta, da mais recente para a mais antiga. */
  limitePorPasta?: number;
  /** Para testes: como transformar um PDF em texto. */
  textoDePdf?: (dados: Buffer) => Promise<string>;
};

/**
 * Varre as pastas e guarda o que achar. Uma falha num anexo não derruba a
 * varredura: fica registrada e a captura segue para o próximo.
 */
export async function capturarNotas(
  pool: pg.Pool,
  ctx: Contexto,
  o: OpcoesCaptura = {},
): Promise<Resultado> {
  const conexao = { credenciais: o.credenciais, buscar: o.buscar };
  const paraTexto = o.textoDePdf ?? textoComLayout;
  const nomesDePasta = o.pastas ?? PASTAS_PADRAO;
  const limite = o.limitePorPasta ?? 100;

  // A permissão é conferida antes de tocar no e-mail: sem ela, nada é lido.
  await comOrganizacao(pool, ctx.organizacaoId, (c) => exigir(c, ctx, 'fiscal.registrar'));

  const conta = await obterConta(conexao);
  const todas = await listarPastas(conta.accountId, conexao);
  const bate = (nomes: string[], nome: string) => nomes.some((n) => n.toLowerCase() === nome.toLowerCase());
  const nomesEnviados = o.pastasEnviados ?? PASTAS_ENVIADOS;
  const contabilidade = o.enderecosContabilidade ?? ENDERECOS_CONTABILIDADE;
  const pastas = [
    ...todas.filter((p) => bate(nomesDePasta, p.nome)).map((p) => ({ ...p, enviados: false })),
    ...(o.comRepasse ? todas.filter((p) => bate(nomesEnviados, p.nome)).map((p) => ({ ...p, enviados: true })) : []),
  ];

  const r: Resultado = {
    mensagensVistas: 0,
    anexosLidos: 0,
    repassados: 0,
    documentosNovos: 0,
    documentosRelidos: 0,
    comPendencia: 0,
    falhas: [],
  };

  for (const pasta of pastas) {
    const mensagens = await listarMensagens(
      conta.accountId,
      { folderId: pasta.folderId, limite },
      conexao,
    );
    for (const mensagem of mensagens) {
      // Nos enviados só interessa o que foi para a contabilidade: o resto da
      // correspondência da administração não tem por que ser lido.
      if (pasta.enviados && !paraAContabilidade(mensagem.destinatario, contabilidade)) continue;
      r.mensagensVistas += 1;
      let anexos;
      try {
        anexos = await listarAnexos(conta.accountId, mensagem.messageId, conexao);
      } catch (erro) {
        r.falhas.push({ arquivo: mensagem.assunto, motivo: motivo(erro) });
        continue;
      }
      for (const anexo of anexos.filter((a) => LEGIVEIS.test(a.nome))) {
        try {
          const conteudo = await baixarAnexo(
            conta.accountId,
            mensagem.messageId,
            anexo.attachmentId,
            conexao,
          );
          const texto = anexo.nome.toLowerCase().endsWith('.pdf')
            ? await paraTexto(conteudo)
            : conteudo.toString('utf8');
          const lido = lerAnexo({ nome: anexo.nome, texto, recebidoEm: mensagem.recebidoEm });
          const { novo } = await registrarDocumento(pool, ctx, {
            ...lido,
            origem: 'email',
            origemReferencia: mensagem.messageId,
            arquivoNome: anexo.nome,
            conteudo,
            // O texto do documento fica guardado para conferência e busca.
            texto: texto.slice(0, 20000),
            // Visto num e-mail à contabilidade: é o repasse, com a data do envio.
            repassadoEm: pasta.enviados ? mensagem.recebidoEm : undefined,
          });
          r.anexosLidos += 1;
          if (pasta.enviados) r.repassados += 1;
          if (novo) r.documentosNovos += 1;
          else r.documentosRelidos += 1;
          if (lido.pendencia) r.comPendencia += 1;
        } catch (erro) {
          r.falhas.push({ arquivo: anexo.nome, motivo: motivo(erro) });
        }
      }
    }
  }

  await comOrganizacao(pool, ctx.organizacaoId, (c) =>
    registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'notas_capturadas',
      alvoTipo: 'documento_fiscal',
      dados: {
        mensagens: r.mensagensVistas,
        novos: r.documentosNovos,
        relidos: r.documentosRelidos,
        falhas: r.falhas.length,
      },
    }),
  );
  return r;
}

const motivo = (erro: unknown) => (erro instanceof Error ? erro.message : String(erro));

export { impressao };
