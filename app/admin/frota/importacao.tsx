/** Bloco de importação alinhado aos cartões e formulários do Design System. */
export function ImportacaoDrivvo({ action, abrir }: { action: (fd: FormData) => Promise<void>; abrir: boolean }) {
  return (
    <details className="perfis-bloco frota-importacao" open={abrir}>
      <summary className="perfis-faixa"><h2>Importar histórico do Drivvo</h2><span aria-hidden="true">⌄</span></summary>
      <form action={action} className="perfis-form perfis-corpo">
        <div className="frota-orientacao">
          <strong>Histórico protegido</strong>
          <p>Exporte o histórico completo de cada veículo, sem filtro de período. O sistema compara os registros e acrescenta somente os novos. Se faltar algum registro anterior, bloqueia todo o lote sem alterar os dados.</p>
        </div>
        <div className="perfis-novo-campos frota-importacao-campos">
          <label className="perfis-campo">
            <span className="perfis-campo-rotulo">1. Arquivos CSV *</span>
            <input type="file" name="arquivos" accept=".csv,text/csv" multiple required aria-describedby="frota-arquivos-ajuda" />
            <span id="frota-arquivos-ajuda" className="perfis-papel">Um arquivo completo por veículo, até 5 MB cada. Guarde os originais.</span>
          </label>
          <label className="perfis-campo">
            <span className="perfis-campo-rotulo">2. Medidor *</span>
            <select name="medidor" defaultValue="" required aria-describedby="frota-medidor-ajuda">
              <option value="" disabled>Selecione o tipo de medidor</option>
              <option value="km">Quilômetros (moto e carro)</option>
              <option value="h">Horas (trator e máquina)</option>
            </select>
            <span id="frota-medidor-ajuda" className="perfis-papel">Separe os arquivos de veículos em km dos equipamentos em horas.</span>
          </label>
        </div>
        <label className="frota-confirmacao"><input type="checkbox" name="historicoCompleto" value="sim" required /> <span>Confirmo que os arquivos contêm todo o histórico, sem filtro de datas.</span></label>
        <div className="frota-importacao-rodape">
          <p className="perfis-papel">Os lembretes de IPVA e licenciamento continuam no Drivvo.</p>
          <button type="submit" className="perfis-cadastrar">Validar e importar</button>
        </div>
      </form>
    </details>
  );
}
