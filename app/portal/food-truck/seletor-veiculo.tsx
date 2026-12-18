'use client';
import { useState } from 'react';
import { MODELOS_VEICULO } from './veiculos';

const MARCAS = Object.keys(MODELOS_VEICULO);

/** Duas listas: primeiro a marca; depois o modelo, só com os modelos da marca escolhida. */
export function SeletorVeiculo({ marcaInicial, modeloInicial }: { marcaInicial: string; modeloInicial: string }) {
  const marcaPadrao = MARCAS.includes(marcaInicial) ? marcaInicial : marcaInicial ? 'outra' : '';
  const modeloPadrao = marcaPadrao !== 'outra' && MODELOS_VEICULO[marcaPadrao]?.includes(modeloInicial) ? modeloInicial : modeloInicial ? 'outro' : '';
  const [marca, setMarca] = useState(marcaPadrao);
  const [modelo, setModelo] = useState(modeloPadrao);
  const modelos = marca && marca !== 'outra' ? MODELOS_VEICULO[marca] : [];
  const marcaOutra = marca === 'outra';
  const modeloOutro = marcaOutra || modelo === 'outro';

  return (
    <>
      <label className="perfis-campo ft-c3">
        <span className="perfis-campo-rotulo">Marca do veículo</span>
        <select name="marca" required value={marca} onChange={(e) => { setMarca(e.target.value); setModelo(''); }}>
          <option value="" disabled>Escolha a marca</option>
          {MARCAS.map((m) => <option key={m} value={m}>{m}</option>)}
          <option value="outra">Outra marca (digitar)</option>
        </select>
      </label>
      {marcaOutra && (
        <label className="perfis-campo ft-c3">
          <span className="perfis-campo-rotulo">Digite a marca</span>
          <input type="text" name="marcaOutra" required maxLength={60} placeholder="Ex.: Mercedes-Benz" defaultValue={marcaInicial && marcaPadrao === 'outra' ? marcaInicial : ''} />
        </label>
      )}
      {!marcaOutra && (
        <label className="perfis-campo ft-c2">
          <span className="perfis-campo-rotulo">Modelo do veículo</span>
          <select name="modelo" required disabled={!marca} value={modelo} onChange={(e) => setModelo(e.target.value)}>
            <option value="" disabled>{marca ? 'Escolha o modelo' : 'Escolha a marca primeiro'}</option>
            {modelos.map((m) => <option key={m} value={m}>{m}</option>)}
            <option value="outro">Outro modelo (digitar)</option>
          </select>
        </label>
      )}
      {(marcaOutra || modeloOutro) && (
        <label className="perfis-campo ft-c3">
          <span className="perfis-campo-rotulo">Digite o modelo</span>
          <input type="text" name="modeloOutro" required maxLength={60} placeholder="Ex.: Sprinter 415" defaultValue={modeloInicial && modeloPadrao === 'outro' ? modeloInicial : ''} />
        </label>
      )}
    </>
  );
}
