import { dadosMoradoresDaUnidade, fichaDaUnidade, idadeEm, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { historicoDaUnidade, obterUnidade } from '@/src/cadastro/historico_unidade';
import { ciclosDaUnidade } from '@/src/cadastro/ficha';
import { proprietariosDaUnidade } from '@/src/cadastro/proprietarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { CamposFicha } from '@/src/site/campos-ficha';
import { TIPOS_ADMIN, tituloItemFicha } from '@/src/site/tipos-pessoa';
import { posseDaUnidade } from '@/src/servicos/posse';
import { atualizarUnidadeAcao, decidirFichaAcao, incluirFichaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ficha da unidade · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;
const ROTULO_CAMPO: Record<string, string> = {
  tipo: 'Tipo', agrupamento: 'Quadra', numero: 'Número', logradouro: 'Rua', cep: 'CEP',
  empreendimento: 'Empreendimento', situacao: 'Situação',
};
const data = (d: Date | string) => new Date(d).toLocaleString('pt-BR');

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  if (!UUID.test(id)) return <p role="alert">Unidade não encontrada.</p>;
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para a ficha das unidades.</p>;
  const { ok, erro } = await searchParams;
  const unidade = await obterUnidade(pool, ctx, id);
  if (!unidade) return <p role="alert">Unidade não encontrada.</p>;
  const podeDados = permissoes.has('unidades.dados');
  const itens = await fichaDaUnidade(pool, ctx, id);
  const dadosMoradores = await dadosMoradoresDaUnidade(pool, ctx, id);
  const rotuloSexo: Record<string, string> = { masculino: 'masculino', feminino: 'feminino', outro: 'outro', nao_informado: 'prefere não informar' };
  const historico = await historicoDaUnidade(pool, ctx, id);
  const ciclos = await ciclosDaUnidade(pool, ctx, id);
  const proprietarios = await proprietariosDaUnidade(pool, ctx, id);
  // Documento de posse e de aluguel: faz parte da informação da unidade. A fila de verificação continua em /admin/posse.
  const podePosse = permissoes.has('posse.verificar');
  const posse = podePosse ? await posseDaUnidade(pool, ctx, unidade.identificador) : [];

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Unidade {unidade.identificador}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21V8l9-5 9 5v13" /><path d="M9 21v-6h6v6" /></svg>
      </div>

      <p>
        <a href="/admin/unidades">Voltar às unidades</a> · <a href={`/admin/unidades/${id}/documentos`}>Documentos por setor</a>
      </p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {podePosse && (
        <section className="perfis-bloco" aria-labelledby="posse">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
            <span id="posse">Documento de posse e de aluguel</span>
          </header>
          {posse.length === 0 && <p className="perfis-vazio">Nenhum pedido de proprietário ou inquilino nesta unidade.</p>}
          <ul className="perfis-lista">
            {posse.map((p) => (
              <li key={p.id} className="perfis-linha" aria-labelledby={`posse-${p.id}`}>
                <div className="perfis-dados">
                  <span className="perfis-nome" id={`posse-${p.id}`}>{p.protocolo}</span>
                  <span className="perfis-papel">{p.condicao === 'inquilino' ? 'Inquilino' : 'Proprietário'} · {p.estado === 'aberta' ? 'em andamento' : p.estado === 'aprovada' ? 'aprovada' : 'recusada'}</span>
                  <span className="perfis-data">Contrato: {p.contratos ?? 'nenhum enviado'}</span>
                  <span className="perfis-data">
                    Verificação: {p.ultima_decisao === 'aceita' ? 'aceita' : p.ultima_decisao === 'reprovada' ? 'reprovada' : 'aguardando'}
                  </span>
                </div>
                {p.estado === 'aberta' && !p.ultima_decisao && <a href={`/admin/posse#pedido-${p.id}`}>Verificar</a>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="perfis-bloco" aria-labelledby="dados">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 21V8l9-5 9 5v13" /></svg>
          <span id="dados">Dados da unidade</span>
        </header>
        {podeDados ? (
        <form action={atualizarUnidadeAcao} className="perfis-conteudo">
          <input type="hidden" name="unidadeId" value={id} />
          <p>Unidade (fixa, quadra e lote): <strong>{unidade.identificador}</strong></p>
          <p><label>Número<br /><input name="numero" defaultValue={unidade.numero ?? ''} maxLength={20} /></label></p>
          <p><label>Rua<br /><input name="logradouro" defaultValue={unidade.logradouro ?? ''} maxLength={200} /></label></p>
          <p><label>CEP<br /><input name="cep" defaultValue={unidade.cep ?? ''} maxLength={9} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" /></label></p>
          <p><label>Empreendimento<br /><input name="empreendimento" defaultValue={unidade.empreendimento ?? ''} maxLength={100} /></label></p>
          <p><label>Situação<br /><input name="situacao" defaultValue={unidade.situacao ?? ''} maxLength={60} /></label></p>
          <button className="botao" type="submit">Salvar alterações</button>
          <p><small>Cada campo alterado fica registrado no histórico abaixo, com o valor anterior e o novo.</small></p>
        </form>
        ) : (
          <div className="perfis-conteudo"><p>Unidade {unidade.identificador}. Somente a Diretoria ou o gestor do sistema alteram os dados da unidade.</p></div>
        )}
      </section>

      <section className="perfis-bloco" aria-labelledby="proprietarios">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 21V8l9-5 9 5v13" /><path d="M9 21v-6h6v6" /></svg>
          <span id="proprietarios">Proprietários</span>
        </header>
        {proprietarios.length === 0 && <p className="perfis-vazio">Nenhum proprietário registrado.</p>}
        <ul className="perfis-lista">
          {proprietarios.map((p) => (
            <li key={p.id} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{p.nome}</span>
                <span className="perfis-papel">CPF {p.cpfMascarado}{p.email ? ` · ${p.email}` : ''}{p.telefone ? ` · ${p.telefone}` : ''}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="vinculos">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.1-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /></svg>
          <span id="vinculos">Moradores e vínculos</span>
        </header>
        {historico.vinculos.length === 0 && <p className="perfis-vazio">Nenhum vínculo registrado.</p>}
        <ul className="perfis-lista">
          {historico.vinculos.map((v, i) => (
            <li key={i} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{v.nome} ({v.email})</span>
                <span className="perfis-papel">{v.tipo} · desde {new Date(v.inicio).toLocaleDateString('pt-BR')}</span>
                <span className="perfis-data">{v.fim ? `até ${new Date(v.fim).toLocaleDateString('pt-BR')} (encerrado)` : 'Ativo'}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="ficha">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
          <span id="ficha">Ficha da unidade</span>
        </header>
        {itens.length === 0 && <p className="perfis-vazio">Nenhum item cadastrado.</p>}
        <ul className="perfis-lista">
          {itens.map((i) => (
            <li key={i.id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{tituloItemFicha(i.categoria, i.dados, ROTULOS_CATEGORIA[i.categoria])}</span>
                <span className="perfis-papel">{Object.entries(i.dados).filter(([k]) => k !== 'papel' && k !== 'proprietario').map(([k, v]) => `${k}: ${v}`).join(' · ')}</span>
                {dadosMoradores[i.id] && (
                  <span className="perfis-data">
                    Documento: {dadosMoradores[i.id].cpfMascarado} · nascimento {new Date(`${dadosMoradores[i.id].nascimento}T00:00:00`).toLocaleDateString('pt-BR')} ({idadeEm(dadosMoradores[i.id].nascimento)} anos) · {rotuloSexo[dadosMoradores[i.id].sexo]}
                  </span>
                )}
                <span className="perfis-data">{i.estado === 'pendente' ? 'Aguardando validação' : 'Validado'}{i.saidaSolicitadaEm ? ' · saída solicitada pelo morador' : ''}</span>
              </div>
              {i.estado === 'pendente' && i.solicitadoPor !== ctx.usuarioId && (
                <form action={decidirFichaAcao}>
                  <input type="hidden" name="unidadeId" value={id} />
                  <input type="hidden" name="itemId" value={i.id} />
                  <button className="botao" type="submit" name="acao" value="incluir">Validar</button>
                </form>
              )}
              {i.saidaSolicitadaEm && i.estado === 'validado' && (
                <form action={decidirFichaAcao}>
                  <input type="hidden" name="unidadeId" value={id} />
                  <input type="hidden" name="itemId" value={i.id} />
                  <button type="submit" name="acao" value="encerrar">Validar saída</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        <form action={incluirFichaAcao} className="perfis-conteudo">
          <input type="hidden" name="unidadeId" value={id} />
          <h3>Incluir pessoa na ficha</h3>
          <CamposFicha tipos={TIPOS_ADMIN} />
          <button className="botao" type="submit">Incluir (validação por outra pessoa)</button>
        </form>
      </section>

      <section className="perfis-bloco" aria-labelledby="inquilino">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3" /></svg>
          <span id="inquilino">Inquilino</span>
        </header>
        <form action={incluirFichaAcao} className="perfis-conteudo">
          <input type="hidden" name="unidadeId" value={id} />
          <p>Preencha só se a unidade estiver alugada.</p>
          <CamposFicha tipos={['inquilino']} />
          <button className="botao" type="submit">Incluir inquilino (validação por outra pessoa)</button>
        </form>
      </section>

      <section className="perfis-bloco" aria-labelledby="ciclos">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
          <span id="ciclos">Ciclos de ocupação</span>
        </header>
        {ciclos.length === 0 && <p className="perfis-vazio">Nenhuma ocupação registrada.</p>}
        <ul className="perfis-lista">
          {ciclos.map((c) => (
            <li key={c.id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{c.encerradoEm ? 'Encerrado' : 'Em aberto'}</span>
                <span className="perfis-papel">Entrada em {data(c.abertoEm)}{c.encerradoEm ? ` · saída em ${data(c.encerradoEm)}` : ''}</span>
              </div>
              <ul>
                {c.itens.map((i) => (
                  <li key={i.id}>
                    {ROTULOS_CATEGORIA[i.categoria]}: {i.dados.nome}{i.dados.telefone ? ` · ${i.dados.telefone}` : ''}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="historico">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          <span id="historico">Histórico de alterações</span>
        </header>
        {historico.alteracoes.length === 0 && <p className="perfis-vazio">Nenhuma alteração de dados registrada.</p>}
        <ul className="perfis-lista">
          {historico.alteracoes.map((h, i) => (
            <li key={i} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{ROTULO_CAMPO[h.campo] ?? h.campo}</span>
                <span className="perfis-papel">“{h.valor_anterior ?? '—'}” → “{h.valor_novo ?? '—'}”</span>
                <span className="perfis-data">{data(h.alterado_em)} · {h.por}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
