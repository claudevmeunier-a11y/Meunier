/**
 * Concordância com as Regras de uso, exigida em toda confirmação de agendamento
 * (decisão do dono em 26/12/2026). O servidor confere o campo `cienteRegras`.
 */
export function CienteRegras() {
  return (
    <label className="ft-ciente">
      <input type="checkbox" name="cienteRegras" required />
      <span>Li e concordo com as <a href="/portal/food-truck/regras" target="_blank" rel="noopener">Regras de uso do Food Truck</a>.</span>
    </label>
  );
}
