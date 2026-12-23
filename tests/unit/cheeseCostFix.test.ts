import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/lib/firebase', () => ({ db: {} }));
import { getCheeseFixes } from '../../src/utils/cheeseCostFix';

const supplies: any = [
  { id: 'q', name: 'Queso', unit: 'g', lastPurchasePrice: 11.2 },
  { id: 'b', name: 'Banano', unit: 'Unidad', lastPurchasePrice: 500 }
];
const products: any = [{ id: 'e', name: 'Ensalada', recipe: [
  { supplyId: 'q', name: 'Queso', quantity: 150 }, { supplyId: 'b', name: 'Banano', quantity: 2 }] }];
// El banano costaba 450 el día de la venta: ese costo se debe conservar
const sale = (cheese: number, createdAt = '2026-12-10T12:00:00-05:00', quantity = 2) => {
  const unitCost = 150 * cheese + 900, itemCost = unitCost * quantity, subtotal = 19000 * quantity;
  return { id: 'v', createdAt, total: subtotal, packagingCost: 100, productionCost: itemCost + 100, profit: subtotal - itemCost - 100,
    items: [{ productId: 'e', quantity, subtotal, unitCost, itemCost, itemProfit: subtotal - itemCost, productionCost: itemCost }] };
};

describe('corrección del queso de diciembre', () => {
  it('cambia solo la parte del queso y todo sigue cuadrando', () => {
    const [f] = getCheeseFixes([sale(112)], products, supplies);
    expect(f.update.items[0].unitCost).toBeCloseTo(150 * 11.2 + 900);
    expect(f.after.cost).toBeCloseTo((150 * 11.2 + 900) * 2 + 100);
    expect(f.after.cost + f.after.profit).toBeCloseTo(38000);
    expect(f.update.items[0].productionCost).toBeCloseTo(f.update.items[0].itemCost);
  });
  it('no toca ventas buenas, de otros meses ni ya corregidas', () => {
    expect(getCheeseFixes([sale(11.2), sale(112, '2026-11-30T12:00:00-05:00'), sale(112, '2027-01-02T12:00:00-05:00')], products, supplies)).toEqual([]);
    const bad = sale(112);
    const [f] = getCheeseFixes([bad], products, supplies);
    expect(getCheeseFixes([{ ...bad, ...f.update }], products, supplies)).toEqual([]);
  });
  it('se detiene si el precio actual del queso no es razonable', () => {
    expect(() => getCheeseFixes([sale(112)], products, [{ ...supplies[0], lastPurchasePrice: 112 }])).toThrow();
  });
});
