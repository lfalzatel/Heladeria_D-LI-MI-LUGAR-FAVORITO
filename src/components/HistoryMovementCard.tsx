import React from 'react';
import { motion } from 'motion/react';
import { cn, formatCurrency } from '../lib/utils';
import { 
  Clock, Check, XCircle, Banknote, Smartphone, 
  CreditCard, Hash, ShoppingBag, IceCream 
} from 'lucide-react';

const STATUS_CONFIG: Record<string, any> = {
  pendiente: { label: 'Pendiente', color: 'text-amber-500', bg: 'bg-amber-400/10', ring: 'ring-amber-500/20', dot: 'bg-amber-400', icon: <Clock className="w-5 h-5" /> },
  aceptado:  { label: 'Aceptado',  color: 'text-blue-500',  bg: 'bg-blue-400/10',  ring: 'ring-blue-500/20',  dot: 'bg-blue-500',  icon: <Check className="w-5 h-5" /> },
  rechazado: { label: 'Rechazado', color: 'text-red-500', bg: 'bg-red-400/10', ring: 'ring-red-500/20', dot: 'bg-red-400', icon: <XCircle className="w-5 h-5" /> },
  entregado: { label: 'Entregado', color: 'text-emerald-500', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20', dot: 'bg-emerald-500', icon: <Check className="w-5 h-5" /> },
  celebrado: { label: 'Listo',     color: 'text-emerald-500', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20', dot: 'bg-emerald-500', icon: <Check className="w-5 h-5" /> },
  completed: { label: 'Completado', color: 'text-emerald-500', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20', dot: 'bg-emerald-500', icon: <Check className="w-5 h-5" /> },
};

const PAYMENT_ICONS: Record<string, any> = {
  efectivo: <Banknote className="w-3.5 h-3.5" />,
  transferencia: <Smartphone className="w-3.5 h-3.5" />,
  tarjeta: <CreditCard className="w-3.5 h-3.5" />,
  datafono: <CreditCard className="w-3.5 h-3.5" />,
};

import { calculateSaleCostAndProfit } from '../utils/costCalculator';

interface HistoryMovementCardProps {
  id: string;
  total: number;
  date: string;
  paymentMethod: string;
  status: string;
  itemCount: number;
  items?: any[];
  title?: string;
  customerName?: string;
  totalAbonado?: number;
  onRegisterAbono?: () => void;
  onClick: () => void;
  products?: any[];
  supplies?: any[];
  profile?: any;
  packagingSupplies?: any[];
  productionCost?: number;
  profit?: number;
}

export default function HistoryMovementCard({ 
  id, 
  total, 
  date, 
  paymentMethod, 
  status, 
  itemCount, 
  items,
  title,
  customerName,
  totalAbonado = 0,
  onRegisterAbono,
  onClick,
  products = [],
  supplies = [],
  profile,
  packagingSupplies = [],
  productionCost,
  profit
}: HistoryMovementCardProps) {
  const cfg = STATUS_CONFIG[status.toLowerCase()] || STATUS_CONFIG.pendiente;
  const paymentKey = paymentMethod?.toLowerCase() || 'efectivo';
  const isCredit = ['credito', 'crédito', 'debe'].includes(paymentKey);
  const pending = total - totalAbonado;
  
  const firstItem = items && items.length > 0 ? items[0] : null;

  const isAdminOrOwner = ['admin', 'propietario', 'administrador'].includes(profile?.role || '');
  let costVal = 0;
  let profitVal = 0;
  if (isAdminOrOwner) {
    if (productionCost != null && !isNaN(Number(productionCost))) {
      costVal = Number(productionCost);
      profitVal = (profit != null && !isNaN(Number(profit))) ? Number(profit) : (total - costVal);
    } else if (products.length > 0 && supplies.length > 0) {
      const res = calculateSaleCostAndProfit({ total, items: items || [], packagingSupplies }, products, supplies);
      costVal = res.totalCost;
      profitVal = res.totalProfit;
    }
  }

  return (
    <motion.button
      layout
      onClick={onClick}
      initial={{ opacity: 0, y: 12 }} 
      animate={{ opacity: 1, y: 0 }}
      className="w-full text-left bg-white rounded-[2rem] p-5 border border-outline/10 shadow-sm hover:shadow-md hover:border-primary/20 transition-all group relative overflow-hidden active:scale-[0.98]"
    >
      <div className="flex items-start gap-4 mb-4">
        <div className={cn(
          "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 shadow-sm",
          cfg.bg, cfg.color
        )}>
          {firstItem ? <IceCream className="w-6 h-6" /> : <ShoppingBag className="w-6 h-6" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start">
            <div className="min-w-0">
              <p className="text-[10px] text-secondary font-black uppercase tracking-widest leading-none mb-1 opacity-60">
                {title || 'Orden'}
              </p>
              <h4 className="font-brand font-black text-on-surface text-base sm:text-lg leading-tight uppercase line-clamp-2">
                {firstItem ? firstItem.productName : `Order #${id.slice(-6).toUpperCase()}`}
              </h4>
              {(customerName || itemCount > 1) && (
                <div className="flex flex-col gap-0.5 mt-1">
                  {customerName && (
                    <p className="text-[10px] font-black text-primary uppercase tracking-widest truncate">
                      {customerName}
                    </p>
                  )}
                  {itemCount > 1 && (
                    <p className="text-[10px] text-secondary/40 font-bold">
                      + {itemCount - 1} {itemCount - 1 === 1 ? 'producto adicional' : 'productos adicionales'}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="text-right flex-shrink-0">
              <p className="font-brand font-black text-primary text-xl leading-none">{formatCurrency(total)}</p>
              <div className="flex items-center justify-end gap-1.5 mt-1.5 text-secondary/40">
                {PAYMENT_ICONS[paymentKey] || <Hash className="w-3.5 h-3.5" />}
                <span className="text-[9px] font-black uppercase tracking-tighter">{paymentMethod === 'credito' ? 'Debe' : paymentMethod}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-outline/5 mt-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full ring-1 shadow-sm", cfg.ring, cfg.bg)}>
            <div className={cn("w-1.5 h-1.5 rounded-full", (status === 'pendiente' || status === 'aceptado') && "animate-pulse", cfg.dot)} />
            <span className={cn("text-[9px] font-black uppercase tracking-widest", cfg.color)}>{cfg.label}</span>
          </div>

          {isCredit && (
            <div className={cn(
              "flex items-center gap-1 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider border shadow-sm",
              pending > 0 ? "bg-orange-50 border-orange-200 text-orange-600" : "bg-emerald-50 border-emerald-200 text-emerald-600"
            )}>
              {pending > 0 ? `Pendiente: ${formatCurrency(pending)}` : 'Pagado'}
            </div>
          )}

          {isCredit && onRegisterAbono && pending > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRegisterAbono();
              }}
              className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white font-black text-[9px] uppercase tracking-wider rounded-full shadow-md shadow-orange-500/10 cursor-pointer active:scale-95 transition-all"
            >
              Abonar
            </button>
          )}

          {isAdminOrOwner && (
            <div className="flex items-center gap-1.5 text-[9px]">
              <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/50">
                Costo: <span className="font-black">{formatCurrency(-costVal || 0)}</span>
              </span>
              <span className={cn("font-bold px-2 py-0.5 rounded-full border", profitVal < 0 ? "text-red-700 bg-red-50 border-red-200/50" : "text-emerald-700 bg-emerald-50 border-emerald-200/50")}>
                {profitVal < 0 ? 'Pérdida' : 'Ganancia'}: <span className="font-black">{formatCurrency(Math.abs(profitVal))}</span>
              </span>
            </div>
          )}

          <span className="text-[10px] font-black text-secondary/60 uppercase tracking-tight">
            {date}
          </span>
        </div>
        <div className="flex items-center gap-2"><span className="text-[9px] font-mono text-secondary/20 font-bold">ID: {id.slice(-8).toUpperCase()}</span><span className="text-[10px] text-primary/70 font-black uppercase tracking-widest flex items-center gap-0.5 bg-primary/5 px-2 py-1 rounded-md">Ver <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></div>
      </div>
    </motion.button>
  );
}

