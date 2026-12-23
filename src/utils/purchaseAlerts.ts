/** Se avisa cuando el precio por unidad es al menos el doble, o como mucho la mitad, del anterior. */
const JUMP = 2;

interface PurchaseLine { supplyId: string; name: string; unit: string; quantity: number; cost: number; }

export interface PriceJump { supplyId: string; name: string; unit: string; quantity: number; price: number; previous: number; }

/**
 * Detecta compras cuyo precio por unidad cambió demasiado frente a la última
 * (casi siempre una cantidad mal digitada, ej. 1000 g en vez de 5000 g).
 * `originalItems`: al editar una compra, sus renglones antes del cambio.
 */
export function getPriceJump(
  item: PurchaseLine,
  supplies: { id: string; lastPurchasePrice?: number }[],
  originalItems: PurchaseLine[] = []
): PriceJump | null {
  const previous = Number(supplies.find(s => s.id === item.supplyId)?.lastPurchasePrice);
  if (!(previous > 0) || !(item.quantity > 0) || !(item.cost > 0)) return null;

  // Si el último precio salió de esta misma compra, no sirve para comparar: se está corrigiendo
  const original = originalItems.find(i => i.supplyId === item.supplyId);
  if (original && original.quantity > 0 && Math.abs(original.cost / original.quantity - previous) < previous * 0.001) return null;

  const price = item.cost / item.quantity;
  if (price < previous * JUMP && price > previous / JUMP) return null;
  return { supplyId: item.supplyId, name: item.name, unit: item.unit, quantity: item.quantity, price, previous };
}
