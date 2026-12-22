import { describe, expect, it } from 'vitest';
import { getItemImages } from '../../src/utils/productImages';

const products = [{ id: 'e', name: 'Ensalada de Frutas', imageUrl: 'general.jpg', variants: [{ label: 'Mediana', imageUrl: 'mediana.png' }, { label: 'Grande' }] }];

describe('miniatura del producto vendido', () => {
  it('usa primero la foto del tamaño y deja la general de respaldo', () => {
    expect(getItemImages({ productId: 'e', variantLabel: 'MEDIANA' }, products)).toEqual(['mediana.png', 'general.jpg']);
    expect(getItemImages({ productId: 'e', variantLabel: 'Grande' }, products)).toEqual(['general.jpg']);
  });
  it('busca por nombre si la venta no trae el id, y no falla sin producto', () => {
    expect(getItemImages({ productName: 'ensalada de frutas' }, products)).toEqual(['general.jpg']);
    expect(getItemImages({ productName: 'Otro' }, products)).toEqual([]);
  });
});
