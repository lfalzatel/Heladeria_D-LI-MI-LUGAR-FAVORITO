import { Product } from '../types';
import { calculateItemCostAndProfit } from './costCalculator';

/**
 * Corrección puntual de diciembre de 2026: varias compras de queso se registraron con un cero
 * menos (300 g en vez de 3000 g) y las ventas guardaron el queso a $112 por gramo y no a $11,20.
 * Solo se ajusta la parte del queso; los demás insumos conservan el costo del día de la venta.
 */
export const CHEESE_FIX_FROM = new Date('2026-12-01T00:00:00-05:00');
export const CHEESE_FIX_TO = new Date('2027-01-01T00:00:00-05:00');
const WRONG_PRICE = 112;

interface SupplyPrice { id: string; name: string; lastPurchasePrice?: number; }

export interface CheeseSaleFix {
  id: string;
  before: { cost: number; profit: number };
  after: { cost: number; profit: number };
  /** Campos que se escriben en la venta. */
  update: { items: any[]; productionCost: number; profit: number };
}

export function getCheeseFixes(sales: any[], products: Product[], supplies: SupplyPrice[]): CheeseSaleFix[] {
  const cheese = supplies.find(s => s.name?.trim().toLowerCase() === 'queso');
  const rightPrice = Number(cheese?.lastPurchasePrice);
  // Si el precio actual tampoco es razonable, mejor no tocar nada
  if (!cheese || !(rightPrice >= 5 && rightPrice <= 30)) throw new Error('Revisa primero el precio del queso en el inventario.');

  const withPrice = (price: number) => supplies.map(s => s.id === cheese.id ? { ...s, lastPurchasePrice: price } : s);
  const at100 = withPrice(100);
  const at200 = withPrice(200);

  const fixes: CheeseSaleFix[] = [];
  for (const sale of sales) {
    const when = sale.createdAt?.toDate ? sale.createdAt.toDate() : new Date(sale.createdAt);
    if (!(when >= CHEESE_FIX_FROM && when < CHEESE_FIX_TO)) continue;
    if (!Array.isArray(sale.items) || sale.productionCost == null || sale.profit == null) continue;

    let saving = 0;
    const items = sale.items.map((item: any) => {
      if (!(Number(item.unitCost) > 0) || item.itemCost == null || item.itemProfit == null) return item;
      // Sin el costo guardado, la calculadora vuelve a calcular con los precios que se le pasen
      const { unitCost, itemCost, unitProfit, itemProfit, productionCost, ...rest } = item;
      const cost100 = calculateItemCostAndProfit(rest, products, at100).unitCost;
      const grams = (calculateItemCostAndProfit(rest, products, at200).unitCost - cost100) / 100;
      if (grams < 1) return item;

      // Precio del queso con el que se guardó: las ventas buenas dan cerca de 11 y las malas cerca de 112
      const savedPrice = (Number(unitCost) - (cost100 - grams * 100)) / grams;
      if (savedPrice < 60) return item;

      const unitSaving = grams * (WRONG_PRICE - rightPrice);
      const itemSaving = unitSaving * Math.max(1, Number(item.quantity) || 1);
      saving += itemSaving;
      return {
        ...item,
        unitCost: Number(unitCost) - unitSaving,
        itemCost: Number(itemCost) - itemSaving,
        itemProfit: Number(itemProfit) + itemSaving,
        ...(unitProfit != null && { unitProfit: Number(unitProfit) + unitSaving }),
        ...(productionCost != null && { productionCost: Number(productionCost) - itemSaving })
      };
    });
    if (saving === 0) continue;

    const before = { cost: Number(sale.productionCost), profit: Number(sale.profit) };
    const after = { cost: before.cost - saving, profit: before.profit + saving };
    fixes.push({ id: sale.id, before, after, update: { items, productionCost: after.cost, profit: after.profit } });
  }
  return fixes;
}
