import React, { useEffect, useState } from 'react';
import { getAssetUrl } from '../lib/utils';
import { getSupplyImage } from '../utils/supplyImages';

/** Foto del insumo; si no tiene (o no carga) muestra lo que venga en `children`, normalmente un ícono. */
export function SupplyImage({ supply, children }: {
  supply: { name?: string; category?: string; imageUrl?: string | null };
  children?: React.ReactNode;
}) {
  const src = getSupplyImage(supply);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) return <>{children}</>;
  return (
    <img
      src={getAssetUrl(src)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}
