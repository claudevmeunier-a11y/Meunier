import { salvarFichaAcao, removerDocumentoFichaAcao } from './acoes';
import { CampoArquivo } from './campo-arquivo';
import { TIPOS_VEICULO, type FichaFoodTruck, type TipoVeiculo } from '@/src/servicos/food_truck_ficha';
import { MODELOS_VEICULO, valorVeiculo } from './veiculos';

export const ROTULO = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre (pão, milho, paletas artesanais etc.)' } as const;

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

export function MenuFoodTruck({ ativo }: { ativo: 'inicio' | 'agendar' | 'ficha' | 'eventos' | 'historico' }) {
  const svg = (d: React.ReactNode) => (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  );
  const itens = [
    { id: 'inicio', href: '/portal/food-truck', rotulo: 'Início', icone: svg(<path d="M3 11l9-7 9 7v9H3z" />) },
    { id: 'agendar', href: '/portal/food-truck/agendar', rotulo: 'Agendar visita', icone: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></>) },
    { id: 'historico', href: '/portal/food-truck/historico', rotulo: 'Histórico', icone: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>) },
    { id: 'eventos', href: '/portal/food-truck#agenda-mes', rotulo: 'Agenda', icone: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></>) },
  ] as const;
  return (
    <nav aria-label="Menu do Food Truck" className="food-menu">
      {itens.map((i) => (
        <a key={i.id} href={i.href} className={i.id === ativo ? 'food-menu-item food-menu-ativo' : 'food-menu-item'} aria-current={i.id === ativo ? 'page' : undefined}>
          {i.icone}
          <span>{i.rotulo}</span>
        </a>
      ))}
    </nav>
  );
}

export function FormularioFicha({ ficha, temRegulamento }: { ficha?: FichaFoodTruck; temRegulamento: boolean }) {
  const novo = !ficha;
  return (
    <form action={salvarFichaAcao} className="perfis-form">
      <div className="perfis-novo-campos">
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Nome do Food Truck</span>
          <input type="text" name="nome" required maxLength={200} defaultValue={ficha?.nome} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Tipo de comida</span>
          <select name="tipoComida" required defaultValue={ficha?.tipoComida ?? 'salgado'}>
            {(Object.keys(ROTULO) as Array<keyof typeof ROTULO>).map((k) => (
              <option key={k} value={k}>{ROTULO[k]}</option>
            ))}
          </select>
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">O que vende</span>
          <input type="text" name="descricao" required maxLength={500} defaultValue={ficha?.descricao} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">WhatsApp com DDD (só números)</span>
          <input type="tel" name="whatsapp" required maxLength={20} placeholder="19999990000" defaultValue={ficha?.whatsapp} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Link do cardápio (opcional)</span>
          <input type="url" name="cardapioUrl" maxLength={500} placeholder="https://" defaultValue={ficha?.cardapioUrl ?? ''} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Nome do responsável</span>
          <input type="text" name="responsavelNome" required maxLength={200} defaultValue={ficha?.responsavelNome} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">CPF do responsável (só números)</span>
          <input type="text" name="cpf" required inputMode="numeric" maxLength={14} placeholder={ficha ? `Terminado em ${ficha.cpfFinal}, digite para trocar` : ''} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Endereço completo</span>
          <input type="text" name="endereco" required maxLength={300} defaultValue={ficha?.endereco} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Tipo de veículo</span>
          <select name="tipoVeiculo" required defaultValue={ficha?.tipoVeiculo ?? ''}>
            <option value="" disabled>Escolha o tipo</option>
            {(Object.keys(TIPOS_VEICULO) as Array<TipoVeiculo>).map((k) => (
              <option key={k} value={k}>{TIPOS_VEICULO[k]}</option>
            ))}
          </select>
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Marca e modelo do veículo</span>
          <select name="veiculo" required defaultValue={ficha?.marcaVeiculo && ficha?.modeloVeiculo && MODELOS_VEICULO[ficha.marcaVeiculo]?.includes(ficha.modeloVeiculo) ? valorVeiculo(ficha.marcaVeiculo, ficha.modeloVeiculo) : (ficha ? 'outro' : '')}>
            <option value="" disabled>Escolha o veículo</option>
            {Object.entries(MODELOS_VEICULO).map(([marca, modelos]) => (
              <optgroup key={marca} label={marca}>
                {modelos.map((m) => <option key={m} value={valorVeiculo(marca, m)}>{marca} {m}</option>)}
              </optgroup>
            ))}
            <option value="outro">Outro veículo (digitar)</option>
          </select>
        </label>
        <details className="ft-outro-veiculo" open={Boolean(ficha && !(ficha.marcaVeiculo && ficha.modeloVeiculo && MODELOS_VEICULO[ficha.marcaVeiculo]?.includes(ficha.modeloVeiculo)))}>
          <summary>Veículo que não está na lista</summary>
          <label className="perfis-campo">
            <span className="perfis-campo-rotulo">Marca (só se for "Outro veículo")</span>
            <input type="text" name="marcaOutra" maxLength={60} placeholder="Ex.: Mercedes-Benz" defaultValue={ficha?.marcaVeiculo ?? ''} />
          </label>
          <label className="perfis-campo">
            <span className="perfis-campo-rotulo">Modelo (só se for "Outro veículo")</span>
            <input type="text" name="modeloOutro" maxLength={60} placeholder="Ex.: Sprinter 415" defaultValue={ficha?.modeloVeiculo ?? ''} />
          </label>
        </details>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Placa do veículo (usada na portaria)</span>
          <input type="text" name="placa" required maxLength={8} placeholder="ABC1D23" defaultValue={ficha?.placa} />
        </label>
        <label className="perfis-campo">
          <span className="perfis-campo-rotulo">Documento de identificação (PDF, JPEG ou PNG, até 5 MB){ficha?.documentoNome ? ` · anexado: ${ficha.documentoNome}` : ''}</span>
          <CampoArquivo anexado={ficha?.documentoNome ?? undefined} />
        </label>
        {ficha?.documentoNome && (
          <button className="botao-discreto" type="submit" formAction={removerDocumentoFichaAcao} formNoValidate>Excluir documento anexado</button>
        )}
      </div>
      {novo && (
        <div className="ft-aceite">
          {temRegulamento ? (
            <p className="ft-aceite-aviso">
              Antes de salvar, <a href="/portal/regulamento/food_truck" target="_blank" rel="noopener">leia o regulamento do Food Truck (PDF)</a>.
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
      <button className="perfis-cadastrar" type="submit" disabled={novo && !temRegulamento}>Salvar ficha</button>
    </form>
  );
}
