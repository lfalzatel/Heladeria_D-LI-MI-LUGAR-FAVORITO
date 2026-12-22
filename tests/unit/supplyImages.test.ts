import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getSupplyImage, SUPPLY_PHOTO_FILES } from '../../src/utils/supplyImages';

describe('fotos de insumos', () => {
  it('la foto subida gana a la inicial', () => {
    expect(getSupplyImage({ name: 'Banano', imageUrl: 'data:image/jpeg;base64,x' })).toBe('data:image/jpeg;base64,x');
  });
  it('encuentra la foto sin importar tildes, mayúsculas ni espacios', () => {
    expect(getSupplyImage({ name: ' MANÍ ' })).toBe('Images/supplies/mani.jpg');
    expect(getSupplyImage({ name: 'Azúcar pulverizada', imageUrl: null })).toBe('Images/supplies/azucar.jpg');
    expect(getSupplyImage({ name: 'Copa D’LI' })).toBe('Images/supplies/copa-dli.jpg');
  });
  it('no pone la foto de otra cosa', () => {
    for (const name of ['Polvo Fresa', 'Tapa oblea cuchareable', 'Vasos 7 ONZ', 'constructor', ''])
      expect(getSupplyImage({ name })).toBe('');
  });
  it('todas las fotos existen y son livianas', () => {
    for (const f of SUPPLY_PHOTO_FILES) {
      const path = `public/Images/supplies/${f}.jpg`;
      expect(existsSync(path), path).toBe(true);
      expect(statSync(path).size, path).toBeLessThan(25_000);
    }
  });
});
