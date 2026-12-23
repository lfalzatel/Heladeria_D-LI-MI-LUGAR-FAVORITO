import { describe, expect, it } from 'vitest';
import { getPriceJump } from '../../src/utils/purchaseAlerts';

const supplies = [{ id: 'q', lastPurchasePrice: 21.4 }, { id: 'nuevo' }];
const queso = (quantity: number, cost = 107000, supplyId = 'q') => ({ supplyId, name: 'Queso', unit: 'g', quantity, cost });

describe('alerta de precio al comprar', () => {
  it('avisa si 5 kilos se registran como 1000 g', () => {
    expect(getPriceJump(queso(1000), supplies)).toMatchObject({ price: 107, previous: 21.4 });
  });
  it('avisa también si el precio cae a la mitad o menos', () => {
    expect(getPriceJump(queso(50000), supplies)).not.toBeNull();
  });
  it('no molesta con cambios normales, insumos sin precio anterior ni datos vacíos', () => {
    expect(getPriceJump(queso(5000), supplies)).toBeNull();
    expect(getPriceJump(queso(5000, 140000), supplies)).toBeNull();
    expect(getPriceJump(queso(1000, 107000, 'nuevo'), supplies)).toBeNull();
    expect(getPriceJump(queso(0), supplies)).toBeNull();
    expect(getPriceJump(queso(1000, 0), supplies)).toBeNull();
  });
  it('al corregir la misma compra que dejó el precio malo, no avisa', () => {
    const malo = [{ id: 'q', lastPurchasePrice: 107 }];
    expect(getPriceJump(queso(5000), malo, [queso(1000)])).toBeNull();
    expect(getPriceJump(queso(5000), malo)).not.toBeNull();
  });
});
