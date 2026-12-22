/**
 * Fotos iniciales de los insumos (miniaturas de 200x200 en public/Images/supplies).
 * Se eligen por el nombre, así no hay que escribir nada en la base de datos.
 * La foto que se suba desde "Editar Insumo" (imageUrl) siempre tiene prioridad.
 *
 * Solo hay coincidencias exactas: es mejor mostrar el ícono que la foto de otra cosa
 * (ej. "Tapa oblea cuchareable" no es una oblea).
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
  // Más helados
  'helado de arequipe': 'helado-arequipe',
  'helado de brownie': 'helado-brownie',
  'helado de chicle': 'helado-chicle',
  'helado de frutos rojos': 'helado-frutos-rojos',
  'helado de mandarina': 'helado-mandarina',
  'helado de mango biche': 'helado-mango-biche',
  'helado de maracuya': 'helado-maracuya',
  'helado de nata mani': 'helado-mani',
  'helado de ron pasas': 'helado-ron-pasas',
  'helado de vainilla chips': 'helado-vainilla-chips',
  'helado de vainilla pasas': 'helado-vainilla-pasas',
  'helado de veteado de caramelo': 'helado-caramelo',
  'helado de veteado de mora': 'helado-mora',
  // Salsas, bases y polvos
  'salsa': 'salsa',
  'salsa mora': 'salsa-mora',
  'toppings': 'toppings',
  'bases': 'brownie',
  'chocorramo': 'chocorramo',
  'jet wafer': 'jet-wafer',
  'polvo fresa': 'polvo-fresa',
  'polvo mango': 'polvo-mango',
  'balas chantillera': 'balas-chantillera',
  'agua': 'agua',
  // Desechables (los tamaños llevan etiqueta en la foto)
  'vasos 7 onz': 'vaso-7',
  'vasos 10 onz': 'vaso-10',
  'vasos 13 onz': 'vaso-13',
  'vasos 16 onz': 'vaso-16',
  'tapas 7 onz': 'tapa-7',
  'tapas 10 onz': 'tapa-10',
  'tapas 13 onz': 'tapa-13',
  'tapas 16 onz': 'tapa-16',
  'pitillos para malteadas': 'pitillos',
  'recipiente oblea cuchareable': 'recipiente',
  'tapa oblea cuchareable': 'tapa-oblea',
  'desechable j1 ensalada pequena': 'desechable-j1',
  'desechable p1 ensalada mediana-grande': 'desechable-p1',
  'desechable c1 mini': 'desechable-c1',
  'servilletas para conos': 'servilletas-conos',
  'servilletas mesas': 'servilletas-mesas',
  'bolsa blanca pequena t20': 'bolsa-blanca-t20',
  'bolsa blanca grande t30': 'bolsa-blanca-t30',
  'bolsa metalizada oblea': 'bolsa-metalizada',
  'cuchara grande': 'cuchara-desechable-grande',
  'cucharas pequenas': 'cuchara-desechable-pequena',
  // Hay "Cucharas pequeñas" desechables y metálicas: la categoría las distingue
  'cucharas pequenas|cucharas metalicas': 'cuchara-metal-pequena',
  'cucharas grandes': 'cuchara-metal-grande',
  // Limpieza y caja
  'alcohol': 'alcohol',
  'bolsa de basura negra': 'bolsa-negra',
  'bolsa de basura negra pequena t40': 'bolsa-negra-t40',
  'bolsa de basura verde': 'bolsa-verde',
  'detergente en polvo': 'detergente',
  'jabon en polvo': 'jabon-polvo',
  'jabon de loza': 'jabon-loza',
  'jabon de manos': 'jabon-manos',
  'guantes amarillos (loza)': 'guantes-amarillos',
  'guantes de nitrilo': 'guantes-nitrilo',
  'limpido': 'limpido',
  'rollo caja registradora': 'rollo-caja',
};

/** Todos los archivos usados (lo revisan las pruebas). */
export const SUPPLY_PHOTO_FILES = Array.from(new Set(Object.values(PHOTOS)));

function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’´`]/g, "'")
    .toLowerCase()
    .replace(/\bonzas?\b/g, 'onz')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ruta de la foto del insumo, o '' si no hay ninguna. */
export function getSupplyImage(supply: { name?: string; category?: string; imageUrl?: string | null }): string {
  if (supply.imageUrl) return supply.imageUrl;
  const name = normalize(supply.name || '');
  const withCategory = `${name}|${normalize(supply.category || '')}`;
  const key = Object.hasOwn(PHOTOS, withCategory) ? withCategory : name;
  return Object.hasOwn(PHOTOS, key) ? `Images/supplies/${PHOTOS[key]}.jpg` : '';
}
