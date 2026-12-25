import { aceitarRegulamentoAcao, salvarFichaAcao } from './acoes';
import { CampoArquivo } from './campo-arquivo';
import { TiposComidaDropdown } from './tipos-comida-dropdown';
import { CORES_VEICULO, FORMAS_PAGAMENTO, TIPOS_ALIMENTO, TIPOS_VEICULO, partesEndereco, horarioPadraoFornecedor, type FichaFoodTruck, type TipoVeiculo } from '@/src/servicos/food_truck_ficha';
import { SeletorVeiculo } from './seletor-veiculo';
import { CampoTelefone } from './campo-telefone';
import { CampoCpf } from './campo-cpf';
import { CampoCep } from '@/src/site/campo-cep';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const ROTULO = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' } as const;

export const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

/** Próximos dias (visitas todos os dias). */
export function proximosDias(quantidade: number): string[] {
  const dias: string[] = [];
  const hoje = new Date();
  for (let i = 1; dias.length < quantidade; i++) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + i));
    dias.push(d.toISOString().slice(0, 10));
  }
  return dias;
}

/** Pede o aceite da versão atual do regulamento. Enquanto estiver pendente, não há novos agendamentos. */
export function AceiteRegulamento({ versao }: { versao: string }) {
  return (
    <section className="perfis-bloco portal-bloco" aria-labelledby="aceite-regulamento">
      <header className="perfis-faixa">
        <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
        <h2 id="aceite-regulamento">Regulamento atualizado</h2>
      </header>
      <div className="perfis-corpo">
        <form action={aceitarRegulamentoAcao} className="perfis-form">
          <input type="hidden" name="versao" value={versao} />
          <div className="ft-aceite">
            <p className="ft-aceite-aviso">
              Para fazer novos agendamentos, <BotaoVisualizarDocumento className="dv-link" doc={{ url: '/portal/regulamento/food_truck?modo=visualizar', urlDownload: '/portal/regulamento/food_truck', nome: 'Regulamento do Food Truck', categoria: 'Regulamentos', vigente: true, permitirImpressao: true }}>leia a versão atual do regulamento (PDF)</BotaoVisualizarDocumento> e confirme o aceite. As visitas já marcadas continuam valendo.
            </p>
            <label className="ft-aceite-linha">
              <input type="checkbox" name="aceite" required />
              <span>Li o regulamento e concordo com as regras de agendamento, cancelamento e falta.</span>
            </label>
          </div>
          <button className="perfis-cadastrar" type="submit">Aceitar regulamento</button>
        </form>
      </div>
    </section>
  );
}

export function FormularioFicha({ ficha, temRegulamento, faixa = { horaInicio: 18, horaFim: 22 }, email }: { ficha?: FichaFoodTruck; temRegulamento: boolean; faixa?: { horaInicio: number; horaFim: number }; email?: string | null }) {
  const novo = !ficha;
  const end0 = partesEndereco(ficha?.endereco);
  const padrao = horarioPadraoFornecedor(faixa);
  const horario = ficha?.horario ?? padrao;
  return (
    <form action={salvarFichaAcao} className="perfis-form" id="form-ficha">
      <div className="perfis-novo-campos">
        <fieldset className="ft-divulgacao ft-quadro-campos">
          <legend>Identificação do Food Truck</legend>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Nome do Food Truck</span>
            <input type="text" name="nome" required maxLength={200} defaultValue={ficha?.nome} />
          </label>
          {email && <label className="perfis-campo ft-c3"><span className="perfis-campo-rotulo">E-mail de acesso</span><input type="email" readOnly value={email} /></label>}
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Categoria</span>
            {ficha ? <>
              <input readOnly value={ROTULO[ficha.tipoComida]} aria-label="Categoria (somente a Administração pode alterar)" />
              <small>Somente a Administração pode alterar a categoria.</small>
            </> : <select name="tipoComida" required defaultValue="salgado">
              {(Object.keys(ROTULO) as Array<keyof typeof ROTULO>).map((k) => (
                <option key={k} value={k}>{ROTULO[k]}</option>
              ))}
            </select>}
          </label>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Número de telefone (WhatsApp)</span>
            <CampoTelefone name="whatsapp" required valorInicial={ficha?.whatsapp} />
          </label>
          <div className="perfis-campo ft-c6 ft-tipos-campo">
            <span className="perfis-campo-rotulo">Tipo principal (até 2)</span>
            <TiposComidaDropdown name="tiposPrincipais" maximo={2} textoVazio="O que o seu Food Truck é"
              opcoes={Object.entries(TIPOS_ALIMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))} selecionados={ficha?.tiposPrincipais ?? []} />
            <small className="campo-ajuda">O que você é, não tudo o que vende. Só entra um Food Truck de cada tipo principal por dia, para dar variedade aos moradores.</small>
          </div>
          <div className="perfis-campo ft-c6 ft-tipos-campo">
            <span className="perfis-campo-rotulo">Tipos de comida</span>
            <TiposComidaDropdown opcoes={Object.entries(TIPOS_ALIMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))} selecionados={ficha?.tiposAlimento ?? []} />
            <small className="campo-ajuda">Tudo o que você vende. Serve para busca e divulgação, e não limita suas datas.</small>
          </div>
          <label className="perfis-campo ft-c6">
            <span className="perfis-campo-rotulo">Link do cardápio (opcional)</span>
            <input type="url" name="cardapioUrl" maxLength={500} placeholder="https://" defaultValue={ficha?.cardapioUrl ?? ''} />
          </label>
          <div className="perfis-campo ft-c6 ft-documento-acoes ft-cardapio-pdf">
            <label htmlFor="ft-cardapio-pdf" className="perfis-campo-rotulo">Ou cardápio em PDF (opcional, até 5 MB)</label>
            {ficha?.cardapioPdfNome && <span className="ficha-caixa ft-documento-atual">{ficha.cardapioPdfUrl ? <a href={ficha.cardapioPdfUrl} target="_blank" rel="noopener noreferrer">{ficha.cardapioPdfNome}</a> : ficha.cardapioPdfNome}</span>}
            <input id="ft-cardapio-pdf" type="file" name="cardapioPdf" accept="application/pdf,.pdf" />
            {ficha?.cardapioPdfNome && <label className="ft-divulgacao-check"><input type="checkbox" name="removerCardapioPdf" /> Excluir cardápio em PDF ao salvar</label>}
            <small className="ft-cardapio-nota">Com PDF anexado, a Agenda Oficial mostra o PDF no lugar do link.</small>
          </div>
        </fieldset>
        <fieldset className="ft-divulgacao">
          <legend>Divulgação na Agenda Oficial (opcional)</legend>
          <p className="ft-divulgacao-nota">Essas informações aparecem no evento da sua visita na agenda dos moradores. Deixe em branco o que não quiser divulgar.</p>
          <label className="perfis-campo">
            <span className="perfis-campo-rotulo">Instagram</span>
            <input type="text" name="instagram" maxLength={60} placeholder="@meufoodtruck" defaultValue={ficha?.comercial.instagram ? `@${ficha.comercial.instagram}` : ''} />
          </label>
          <div className="perfis-campo">
            <span className="perfis-campo-rotulo">Formas de pagamento</span>
            <div className="ft-divulgacao-opcoes">
              {(Object.keys(FORMAS_PAGAMENTO) as Array<keyof typeof FORMAS_PAGAMENTO>).map((k) => (
                <label key={k}><input type="checkbox" name="formasPagamento" value={k} defaultChecked={ficha?.comercial.formasPagamento.includes(k)} /> {FORMAS_PAGAMENTO[k]}</label>
              ))}
            </div>
          </div>
          <label className="ft-divulgacao-check">
            <input type="checkbox" name="whatsappDivulgacao" defaultChecked={ficha?.comercial.whatsappDivulgacao} />
            <span>Autorizo divulgar meu WhatsApp na Agenda Oficial, com um link para os moradores fazerem pedidos.</span>
          </label>
        </fieldset>
        <fieldset className="ft-divulgacao ft-quadro-campos">
          <legend>Responsável</legend>
          <label className="perfis-campo ft-c4">
            <span className="perfis-campo-rotulo">Nome</span>
            <input type="text" name="responsavelNome" required maxLength={200} defaultValue={ficha?.responsavelNome} />
          </label>
          <label className="perfis-campo ft-c2">
            <span className="perfis-campo-rotulo">CPF</span>
            <CampoCpf required={!ficha?.cpfFinal} placeholder={ficha ? `Terminado em ${ficha.cpfFinal}, digite para trocar` : '000.000.000-00'} />
          </label>
          <label className="perfis-campo ft-q1">
            <span className="perfis-campo-rotulo">CEP</span>
            <CampoCep />
          </label>
          <label className="perfis-campo ft-q2">
            <span className="perfis-campo-rotulo">Rua</span>
            <input type="text" name="rua" required maxLength={150} defaultValue={end0.rua} />
          </label>
          <label className="perfis-campo ft-q1">
            <span className="perfis-campo-rotulo">Número</span>
            <input type="text" name="numero" required maxLength={20} defaultValue={end0.numero} />
          </label>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Bairro</span>
            <input type="text" name="bairro" required maxLength={100} defaultValue={end0.bairro} />
          </label>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Cidade</span>
            <input type="text" name="cidade" required maxLength={100} defaultValue={end0.cidade} />
          </label>
        </fieldset>
        
        <fieldset className="ft-divulgacao ft-quadro-campos">
          <legend>Veículo</legend>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Tipo de veículo</span>
            <select name="tipoVeiculo" required defaultValue={ficha?.tipoVeiculo ?? ''}>
              <option value="" disabled>Escolha o tipo</option>
              {(Object.keys(TIPOS_VEICULO) as Array<TipoVeiculo>).map((k) => (
                <option key={k} value={k}>{TIPOS_VEICULO[k]}</option>
              ))}
            </select>
          </label>
          <SeletorVeiculo marcaInicial={ficha?.marcaVeiculo ?? ''} modeloInicial={ficha?.modeloVeiculo ?? ''} />
          <label className="perfis-campo ft-c2">
            <span className="perfis-campo-rotulo">Cor do veículo</span>
            <input type="text" name="corVeiculo" required maxLength={30} list="cores-veiculo" placeholder="Ex.: Branco" autoComplete="off" defaultValue={ficha?.corVeiculo ?? ''} />
            <datalist id="cores-veiculo">{CORES_VEICULO.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <label className="perfis-campo ft-c2">
            <span className="perfis-campo-rotulo">Placa do veículo (usada na portaria)</span>
            <input type="text" name="placa" required maxLength={8} placeholder="ABC1D23" defaultValue={ficha?.placa} />
          </label>
        </fieldset>
        <div className="perfis-campo ft-documento">
          <label htmlFor="ft-documento" className="perfis-campo-rotulo ft-documento-rotulo">Documento (PDF, até 5 MB)</label>
          <div className="ft-documento-acoes">
            <span className="ficha-caixa ft-documento-atual">{ficha?.documentoNome || 'Nenhum documento anexado'}</span>
            <CampoArquivo anexado={ficha?.documentoNome ?? undefined} />
            {ficha?.documentoNome && (
              <label className="ft-divulgacao-check"><input type="checkbox" name="removerDocumento" /> Excluir documento anexado ao salvar</label>
            )}
          </div>
        </div>
        <div className="ft-horario-par">
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Início do atendimento</span>
            <input type="time" name="inicio" step={900} min={padrao.inicio} max={padrao.fim} defaultValue={horario.inicio} required />
          </label>
          <label className="perfis-campo ft-c3">
            <span className="perfis-campo-rotulo">Término do atendimento</span>
            <input type="time" name="fim" step={900} min={padrao.inicio} max={padrao.fim} defaultValue={horario.fim} required />
          </label>
        </div>
        <small className="ft-horario-nota">O horário vale para novos agendamentos e deve ficar entre {padrao.inicio} e {padrao.fim}.</small>
      </div>
      {novo && (
        <div className="ft-aceite">
          {temRegulamento ? (
            <p className="ft-aceite-aviso">
              Antes de salvar, <BotaoVisualizarDocumento className="dv-link" doc={{ url: '/portal/regulamento/food_truck?modo=visualizar', urlDownload: '/portal/regulamento/food_truck', nome: 'Regulamento do Food Truck', categoria: 'Regulamentos', vigente: true, permitirImpressao: true }}>leia o regulamento do Food Truck (PDF)</BotaoVisualizarDocumento>.
            </p>
          ) : (
            <p className="ft-aceite-aviso ft-aceite-pendente">
              O regulamento ainda não foi publicado pela Administração.
            </p>
          )}
          <label className="ft-aceite-linha">
            <input type="checkbox" name="aceiteRegulamento" required disabled={!temRegulamento} />
            <span>Li o regulamento e concordo com as regras de agendamento, cancelamento e falta.</span>
          </label>
        </div>
      )}
      {novo && <button className="perfis-cadastrar" type="submit" disabled={!temRegulamento}>Salvar ficha</button>}
    </form>
  );
}
