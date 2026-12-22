/**
 * Fotos iniciales de los insumos (miniaturas de 200x200 en public/Images/supplies).
 * Se eligen por el nombre, así no hay que escribir nada en la base de datos.
 * La foto que se suba desde "Editar Insumo" (imageUrl) siempre tiene prioridad.
 *
 * Solo hay coincidencias exactas: es mejor mostrar el ícono que la foto de otra cosa
 * (ej. "Polvo Fresa" no es una fresa y "Tapa oblea cuchareable" no es una oblea).
 */
const PHOTOS: Record<string, string> = {
  // Frutas
  'fresa': 'fresa',
  'mango': 'mango',
  'manzana': 'manzana',
  'durazno': 'durazno',
  'uva': 'uva',
  'banano': 'banano',
  'papaya': 'papaya',
  'kiwi': 'kiwi',
  'fruta': 'fruta',
  // Lácteos y dulces
  'arequipe': 'arequipe',
  'lechera': 'lechera',
  'leche deslactosada': 'leche',
  'crema de leche ensaladas': 'crema',
  'crema de leche oblea cuchareable': 'crema',
  'queso': 'queso',
  'salsa chocolate': 'salsa-chocolate',
  // Toppings y varios
  'mani': 'mani',
  'bolitas de colores': 'bolitas',
  'chips de chocolate': 'chips-chocolate',
  'azucar pulverizada': 'azucar',
  'salero': 'salero',
  // Galletas y bases
  'barquillos': 'barquillos',
  'conos': 'cono',
  'cucuruchos': 'cucuruchos',
  'conchitas': 'conchitas',
  'oblea gruesa': 'oblea',
  'oblea delgada': 'oblea',
  'brownie': 'brownie',
  // Helados
  'helado': 'helado',
  'helado de chocolate': 'helado-chocolate',
  'helado de fresa': 'helado-fresa',
  'helado de vainilla': 'helado-vainilla',
  // Cristalería
  'copa favorita': 'copa-favorita',
  "copa d'li": 'copa-dli',
  'copa explosion de sabores': 'copa-explosion',
  'copa de salpicon': 'copa-salpicon',
  'oblea cuchareable': 'oblea-cuchareable',
  'vaso malteada': 'vaso-malteada',
};

/** Todos los archivos usados (lo revisan las pruebas). */
export const SUPPLY_PHOTO_FILES = Array.from(new Set(Object.values(PHOTOS)));

function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’´`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ruta de la foto del insumo, o '' si no hay ninguna. */
export function getSupplyImage(supply: { name?: string; imageUrl?: string | null }): string {
  if (supply.imageUrl) return supply.imageUrl;
  const key = normalize(supply.name || '');
  return Object.hasOwn(PHOTOS, key) ? `Images/supplies/${PHOTOS[key]}.jpg` : '';
}
