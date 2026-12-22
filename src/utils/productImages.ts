/** Fotos posibles de un producto vendido, de la más específica (tamaño) a la general. */
export function getItemImages(item: any, products: any[]): string[] {
  const norm = (s: any) => String(s ?? '').toLowerCase().trim();
  const product = products.find(p => p.id === item?.productId)
    || (item?.productName ? products.find(p => norm(p.name) === norm(item.productName)) : undefined);
  const variant = item?.variantLabel
    ? product?.variants?.find((v: any) => norm(v.label) === norm(item.variantLabel))
    : undefined;
  return Array.from(new Set([item?.image, variant?.imageUrl, product?.imageUrl].filter(Boolean)));
}
