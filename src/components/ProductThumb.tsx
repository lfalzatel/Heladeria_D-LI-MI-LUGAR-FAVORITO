import React, { useEffect, useState } from 'react';
import { getAssetUrl } from '../lib/utils';
import { getItemImages } from '../utils/productImages';

/** Miniatura del producto vendido. Si una foto no carga prueba la siguiente, y al final muestra `children`. */
export function ProductThumb({ item, products, children }: {
  item: any;
  products: any[];
  children?: React.ReactNode;
}) {
  const images = getItemImages(item, products);
  const key = images.join('|');
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [key]);

  if (!images[index]) return <>{children}</>;
  return (
    <img
      key={images[index]}
      src={getAssetUrl(images[index])}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setIndex(i => i + 1)}
      className="w-full h-full object-cover"
    />
  );
}
