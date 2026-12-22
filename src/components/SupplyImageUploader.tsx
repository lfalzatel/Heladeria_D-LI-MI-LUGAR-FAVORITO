import React, { useRef, useState } from 'react';
import { Camera, Package, X } from 'lucide-react';
import { toast } from 'sonner';
import { compressImage } from '../utils/imageCompressor';
import { SupplyImage } from './SupplyImage';

/** Cuadrito con la foto del insumo: al tocarlo se toma o se elige una imagen. */
export function SupplyImageUploader({ name, category, imageUrl, onChange }: {
  name: string;
  category: string;
  imageUrl: string;
  onChange: (url: string) => void;
}) {
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir la misma foto
    if (!file) return;
    setProcessing(true);
    try {
      // Miniatura liviana: la lista de insumos se descarga completa
      onChange(await compressImage(file, 200, 200, 0.7));
    } catch (error) {
      console.error('Error al procesar la foto del insumo:', error);
      toast.error('No se pudo usar esa imagen. Prueba con otra.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="relative w-14 h-14 shrink-0">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={processing}
        aria-label="Cambiar foto del insumo"
        className="w-full h-full rounded-2xl bg-surface-container border border-outline/20 overflow-hidden flex items-center justify-center"
      >
        {processing
          ? <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          : <SupplyImage supply={{ name, category, imageUrl }}><Package className="w-5 h-5 text-secondary/40" /></SupplyImage>}
      </button>
      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center pointer-events-none">
        <Camera className="w-3 h-3" />
      </span>
      {imageUrl && !processing && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Quitar foto"
          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border border-outline/20 shadow-sm text-secondary flex items-center justify-center"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
}
