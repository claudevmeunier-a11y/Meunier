/** Marcas e modelos comuns de veículos de food truck. Lista estática, sem consulta externa. */
export const MODELOS_VEICULO: Record<string, string[]> = {
  'Mercedes-Benz': ['Sprinter 311', 'Sprinter 313', 'Sprinter 415', 'Sprinter 515', 'Accelo 815', 'Accelo 1016', 'Atego 1719', 'Atego 2426', 'Vito', 'Classe A'],
  'Ford': ['Transit', 'Cargo 816', 'Cargo 1119', 'Cargo 1719', 'Cargo 2429', 'F-4000', 'Ranger', 'Ka', 'Ka Sedan', 'EcoSport'],
  'Fiat': ['Ducato', 'Fiorino', 'Doblò', 'Strada', 'Toro', 'Scudo', 'Uno', 'Argo', 'Mobi', 'Palio', 'Fiat 147'],
  'Renault': ['Master', 'Kangoo', 'Trafic', 'Sandero', 'Logan', 'Duster'],
  'Volkswagen': ['Delivery 9-160', 'Delivery 11-180', 'Delivery Express', 'Constellation 24.280', 'Amarok', 'Saveiro', 'Gol', 'Polo', 'Kombi'],
  'Iveco': ['Daily 35S14', 'Daily 35S16', 'Daily 70C17', 'Tector', 'Eurocargo'],
  'Citroën': ['Jumper', 'Berlingo', 'C3', 'C4 Cactus'],
  'Peugeot': ['Boxer', 'Partner', '208', '2008'],
  'Hyundai': ['HR', 'H100', 'Porter', 'HB20', 'Creta'],
  'Chevrolet': ['S10', 'Montana', 'Spin', 'Onix', 'Onix Plus', 'Tracker', 'Cobalt'],
  'Toyota': ['Hilux', 'Hiace', 'Corolla', 'Corolla Cross', 'Yaris'],
  'Nissan': ['Frontier', 'Kicks', 'Versa', 'Sentra'],
  'Mitsubishi': ['L200 Triton', 'Pajero Sport'],
  'Jeep': ['Renegade', 'Compass', 'Wrangler'],
  'Kia': ['Bongo', 'Sportage', 'Cerato'],
  'Honda': ['Civic', 'City', 'HR-V', 'WR-V'],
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
