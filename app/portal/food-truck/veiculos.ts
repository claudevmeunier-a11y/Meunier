/** Marcas e modelos comuns de veículos de food truck. Lista estática, sem consulta externa. */
export const MODELOS_VEICULO: Record<string, string[]> = {
  'Mercedes-Benz': ['Sprinter 311', 'Sprinter 415', 'Accelo 815'],
  'Ford': ['Transit', 'Cargo 816', 'Cargo 1719'],
  'Fiat': ['Ducato', 'Fiorino', 'Doblò'],
  'Renault': ['Master', 'Kangoo'],
  'Volkswagen': ['Delivery 9-160', 'Delivery Express', 'Constellation'],
  'Iveco': ['Daily 35S14', 'Daily 70C17'],
  'Citroën': ['Jumper'],
  'Peugeot': ['Boxer'],
  'Hyundai': ['HR', 'H100'],
  'Chevrolet': ['S10', 'Montana'],
  'Toyota': ['Hilux'],
};

/** Valor do campo: "Marca|Modelo". */
export function valorVeiculo(marca: string, modelo: string): string {
  return `${marca}|${modelo}`;
}

/** Separa o valor escolhido na lista. Retorna null para "outro". */
export function marcaEModeloDoValor(valor: string): { marca: string; modelo: string } | null {
  const [marca, modelo] = valor.split('|');
  if (!marca || !modelo) return null;
  if (!MODELOS_VEICULO[marca]?.includes(modelo)) return null;
  return { marca, modelo };
}
