import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Receipt, MapPin, MessageCircle, Send, Calendar, Clock, Banknote, CreditCard, Smartphone, Check, Truck, IceCream, Paperclip, ImageIcon, Edit3, Trash2, AlertTriangle, ShoppingBag, Plus, Minus, Save, ArrowLeftRight } from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { useTableCartStore } from '../stores/useTableCartStore';
import { compressImage } from '../utils/imageCompressor';
import { doc, updateDoc, deleteDoc, increment, deleteField, collection, query, where, getDocs, setDoc, addDoc, serverTimestamp, Timestamp, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { restoreInventory } from '../utils/inventory';
import { toast } from 'sonner';
import { playEventSound } from '../lib/soundEffects';
import { calculateSaleCostAndProfit, calculateItemCostAndProfit, findMatchingSupply } from '../utils/costCalculator';
import { localDateStr } from '../utils/dates';
import { ProductThumb } from './ProductThumb';

function formatDateTime(ts: any) {
  if (!ts) return { date: 'Reciente', time: '—' };
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return {
    date: `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`,
    time: d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
  };
}

function PaymentIcon({ method }: { method: string }) {
  const m = (method || '').toLowerCase();
  if (m.includes('efectivo') || m.includes('cash')) return <Banknote className="w-4 h-4" />;
  if (m.includes('nequi') || m.includes('daviplata') || m.includes('pse')) return <Smartphone className="w-4 h-4" />;
  if (m.includes('credito') || m.includes('debe')) return <Clock className="w-4 h-4 text-orange-500" />;
  return <CreditCard className="w-4 h-4" />;
}

interface MovementDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: any;
  profile: any;
  products?: any[];
  supplies?: any[];
  chatMessage?: string;
  setChatMessage?: (msg: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  onUpdateStatus?: (id: string, status: string, e?: React.MouseEvent) => void;
  onToggleItemPrepared?: (itemId: string, currentPrepared: boolean) => void;
  autoFocusChat?: boolean;
}

const STATUS_CONFIG: Record<string, any> = {
  pendiente: { label: 'Pendiente de aceptar', color: 'text-amber-500', bg: 'bg-amber-400/10', ring: 'ring-amber-500/20' },
  aceptado:  { label: 'En Preparación',       color: 'text-blue-500',  bg: 'bg-blue-400/10',  ring: 'ring-blue-500/20'  },
  celebrado: { label: 'Listo para entregar',  color: 'text-emerald-500', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20' },
  entregado: { label: 'Entregado',            color: 'text-emerald-600', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20' },
  completed: { label: 'Venta Completada',     color: 'text-emerald-600', bg: 'bg-emerald-400/10', ring: 'ring-emerald-500/20' },
  rechazado: { label: 'Rechazado',            color: 'text-red-500',   bg: 'bg-red-400/10',   ring: 'ring-red-500/20'   },
};

export default function MovementDetailModal({
  isOpen,
  onClose,
  data,
  profile,
  products: passedProducts,
  supplies: passedSupplies,
  chatMessage = '',
  setChatMessage,
  onSendMessage,
  isSending = false,
  onUpdateStatus,
  onToggleItemPrepared,
  triggerAbonoOpen = false,
  autoFocusChat = false
}: MovementDetailModalProps & { triggerAbonoOpen?: boolean }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatSectionRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  const [fetchedProducts, setFetchedProducts] = useState<any[]>([]);
  const [fetchedSupplies, setFetchedSupplies] = useState<any[]>([]);

  React.useEffect(() => {
    if (!isOpen) return;
    if (!passedProducts || passedProducts.length === 0) {
      const q = query(collection(db, 'products'));
      const unsub = onSnapshot(q, snap => {
        setFetchedProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      return () => unsub();
    }
  }, [isOpen, passedProducts]);

  React.useEffect(() => {
    if (!isOpen) return;
    if (!passedSupplies || passedSupplies.length === 0) {
      const q = query(collection(db, 'supplies'));
      const unsub = onSnapshot(q, snap => {
        setFetchedSupplies(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      return () => unsub();
    }
  }, [isOpen, passedSupplies]);

  const activeProducts = (passedProducts && passedProducts.length > 0) ? passedProducts : fetchedProducts;
  const activeSupplies = (passedSupplies && passedSupplies.length > 0) ? passedSupplies : fetchedSupplies;

  const isAdminOrOwner = ['admin', 'propietario', 'administrador'].includes(profile?.role || '');

  const saleMetrics = React.useMemo(() => {
    if (!isAdminOrOwner || !data || !activeProducts.length || !activeSupplies.length) {
      return null;
    }
    return calculateSaleCostAndProfit(data, activeProducts, activeSupplies);
  }, [isAdminOrOwner, data, activeProducts, activeSupplies]);

  const handleScrollToChat = () => {
    if (chatSectionRef.current) {
      chatSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 350);
  };

  React.useEffect(() => {
    if (isOpen && autoFocusChat) {
      setTimeout(() => {
        handleScrollToChat();
      }, 300);
    }
  }, [isOpen, autoFocusChat]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'edit' | 'delete' | null>(null);

  const [isEditingPackaging, setIsEditingPackaging] = useState(false);
  const [packagingSearch, setPackagingSearch] = useState('');
  const [allPackaging, setAllPackaging] = useState<any[]>([]);
  const [editingPackagingData, setEditingPackagingData] = useState<any[]>([]);
  const [isSavingPackaging, setIsSavingPackaging] = useState(false);

  // Abonos state
  const [showAbonoForm, setShowAbonoForm] = useState(false);
  const [abonoMonto, setAbonoMonto] = useState('');
  const [abonoMetodo, setAbonoMetodo] = useState<'Efectivo' | 'Transferencia' | 'Mixto'>('Efectivo');
  const [abonoFecha, setAbonoFecha] = useState(localDateStr());
  const [splitAbono, setSplitAbono] = useState({ efectivo: '', transferencia: '' });
  const [isSavingAbono, setIsSavingAbono] = useState(false);

  // Historial y edición de abonos
  const [movementAbonos, setMovementAbonos] = useState<any[]>([]);
  const [editingAbono, setEditingAbono] = useState<any | null>(null);
  const [editAbonoDate, setEditAbonoDate] = useState('');
  const [editAbonoMethod, setEditAbonoMethod] = useState<'Efectivo' | 'Transferencia' | 'Mixto'>('Efectivo');
  const [editAbonoMonto, setEditAbonoMonto] = useState('');
  const [isUpdatingAbono, setIsUpdatingAbono] = useState(false);
  const [deletingAbono, setDeletingAbono] = useState<any | null>(null);
  const [isDeletingAbono, setIsDeletingAbono] = useState(false);

  // Tabs state ('detalle' | 'chat')
  const [activeTab, setActiveTab] = useState<'detalle' | 'chat'>('detalle');

  React.useEffect(() => {
    if (isOpen) {
      if (autoFocusChat) {
        setActiveTab('chat');
        setTimeout(() => {
          chatInputRef.current?.focus();
        }, 300);
      } else {
        setActiveTab('detalle');
      }
    }
  }, [isOpen, autoFocusChat]);

  React.useEffect(() => {
    if (!isOpen || !data?.id) {
      setMovementAbonos([]);
      return;
    }
    // Un cliente solo puede leer sus propios abonos (reglas): su consulta debe filtrar por clienteId
    const viewerIsStaff = ['admin', 'propietario', 'vendedor'].includes(profile?.role || '');
    const qAbonos = viewerIsStaff || !profile?.uid
      ? query(collection(db, 'abonos'), where('pedidoId', '==', data.id))
      : query(collection(db, 'abonos'), where('pedidoId', '==', data.id), where('clienteId', '==', profile.uid));
    const unsub = onSnapshot(qAbonos, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a: any, b: any) => {
        const da = a.date || (a.createdAt?.toDate ? a.createdAt.toDate().toISOString() : '');
        const db = b.date || (b.createdAt?.toDate ? b.createdAt.toDate().toISOString() : '');
        return db.localeCompare(da);
      });
      setMovementAbonos(list);
    }, (err) => {
      console.error('Error cargando abonos:', err);
      setMovementAbonos([]);
    });
    return () => unsub();
  }, [isOpen, data?.id, profile?.uid, profile?.role]);

  React.useEffect(() => {
    if (triggerAbonoOpen && data) {
      const pending = data.total - (data.totalAbonado || 0);
      setAbonoMonto(pending.toString());
      setAbonoMetodo('Efectivo');
      setAbonoFecha(localDateStr());
      setShowAbonoForm(true);
    } else {
      setShowAbonoForm(false);
    }
  }, [triggerAbonoOpen, data]);

  // Load packaging supplies unconditionally when modal opens (for name & price resolution)
  React.useEffect(() => {
    if (!isOpen) return;
    const fetchPackaging = async () => {
      try {
        const q = query(collection(db, 'supplies'), where('category', '==', 'Desechables'));
        const snap = await getDocs(q);
        const packs: any[] = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((s: any) => s.status !== 'inactivo');
        setAllPackaging(packs.sort((a: any, b: any) => a.name.localeCompare(b.name)));
      } catch (e) {
        console.error('Error loading packaging names and prices:', e);
      }
    };
    fetchPackaging();
  }, [isOpen, data?.id]);

  // Marcar automáticamente mensajes como leídos al abrir el modal
  React.useEffect(() => {
    if (!isOpen || !data || !data.id || !profile) return;

    const msgs = data.messages || data.chatMessages || [];
    if (!Array.isArray(msgs) || msgs.length === 0) return;

    const hasUnread = msgs.some((m: any) => !m.read && m.senderId !== profile.uid && m.from !== profile.uid);
    if (!hasUnread) return;

    const updated = msgs.map((m: any) => {
      if (m.senderId !== profile.uid && m.from !== profile.uid) {
        return { ...m, read: true };
      }
      return m;
    });

    const colName = (data.isDirectPedido || data.type === 'online' || data.pedidoId) ? 'pedidos' : 'sales';
    const docRef = doc(db, colName, data.id);
    updateDoc(docRef, {
      messages: updated,
      chatMessages: updated
    }).catch(() => {
      const altCol = colName === 'pedidos' ? 'sales' : 'pedidos';
      updateDoc(doc(db, altCol, data.id), { messages: updated, chatMessages: updated }).catch(() => {});
    });

    // Actualizar objeto local data para feedback inmediato
    data.messages = updated;
    data.chatMessages = updated;
  }, [isOpen, data?.id, profile?.uid]);

  const handleSaveAbono = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const amount = Number(abonoMonto) || 0;
    const pending = data.total - (data.totalAbonado || 0);
    
    if (amount <= 0) {
      toast.error('El monto del abono debe ser mayor a cero');
      return;
    }
    if (amount > pending) {
      toast.error(`El abono no puede superar el saldo pendiente ($${pending.toLocaleString('es-CO')})`);
      return;
    }

    setIsSavingAbono(true);
    try {
      const newAbonado = (data.totalAbonado || 0) + amount;

      // Build payment info
      let paymentMethodSaved: string = abonoMetodo;
      let splitDetails: { efectivo: number; transferencia: number } | null = null;
      if (abonoMetodo === 'Mixto') {
        const ef = Number(splitAbono.efectivo) || 0;
        const tr = Number(splitAbono.transferencia) || 0;
        if (ef + tr !== amount) {
          toast.error(`La suma de Efectivo y Transferencia debe ser igual al monto ($${amount.toLocaleString('es-CO')})`);
          setIsSavingAbono(false);
          return;
        }
        paymentMethodSaved = 'Mixto';
        splitDetails = { efectivo: ef, transferencia: tr };
      }
      
      const chosenDate = abonoFecha || localDateStr();

      // Fecha (local) de la venta fiada original: el abono se contabiliza ese día
      const saleRaw = data.createdAt || data.timestamp || data.date;
      const saleDateObj = saleRaw?.toDate ? saleRaw.toDate() : (saleRaw ? new Date(saleRaw) : null);
      const saleDate = saleDateObj && !isNaN(saleDateObj.getTime())
        ? `${saleDateObj.getFullYear()}-${String(saleDateObj.getMonth() + 1).padStart(2, '0')}-${String(saleDateObj.getDate()).padStart(2, '0')}`
        : null;

      // Save abono document
      await addDoc(collection(db, 'abonos'), {
        clienteId: data.clienteId || null,
        clienteName: data.clienteName || data.userName || data.customerName || 'Cliente',
        pedidoId: data.id,
        monto: amount,
        paymentMethod: paymentMethodSaved,
        isMixto: abonoMetodo === 'Mixto',
        splitDetails,
        createdAt: serverTimestamp(),
        date: chosenDate,
        saleDate,
        hour: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
      });

      // Update original sale or pedido
      const colName = (data.isDirectPedido || data.type === 'online' || data.pedidoId) ? 'pedidos' : 'sales';
      await updateDoc(doc(db, colName, data.id), {
        totalAbonado: newAbonado
      });

      // Update local state directly so the UI responds immediately
      data.totalAbonado = newAbonado;

      toast.success('¡Abono registrado con éxito! ✓');
      setShowAbonoForm(false);
    } catch (err: any) {
      console.error(err);
      toast.error('Error al registrar abono: ' + err.message);
    } finally {
      setIsSavingAbono(false);
    }
  };

  const handleUpdateAbono = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAbono || !data) return;
    setIsUpdatingAbono(true);
    try {
      const newMonto = Number(editAbonoMonto) || editingAbono.monto;
      const montoDiff = newMonto - (editingAbono.monto || 0);
      const newTotalAbonado = Math.max(0, (data.totalAbonado || 0) + montoDiff);

      await updateDoc(doc(db, 'abonos', editingAbono.id), {
        date: editAbonoDate,
        paymentMethod: editAbonoMethod,
        monto: newMonto,
        updatedAt: serverTimestamp()
      });

      if (montoDiff !== 0) {
        const colName = (data.isDirectPedido || data.type === 'online' || data.pedidoId) ? 'pedidos' : 'sales';
        await updateDoc(doc(db, colName, data.id), {
          totalAbonado: newTotalAbonado
        });
        data.totalAbonado = newTotalAbonado;
      }

      toast.success('¡Abono actualizado con éxito! ✓');
      setEditingAbono(null);
    } catch (err: any) {
      console.error(err);
      toast.error('Error al actualizar abono: ' + err.message);
    } finally {
      setIsUpdatingAbono(false);
    }
  };

  const handleDeleteAbono = async () => {
    if (!deletingAbono || !data) return;
    setIsDeletingAbono(true);
    try {
      await deleteDoc(doc(db, 'abonos', deletingAbono.id));
      const newAbonado = Math.max(0, (data.totalAbonado || 0) - (deletingAbono.monto || 0));
      const colName = (data.isDirectPedido || data.type === 'online' || data.pedidoId) ? 'pedidos' : 'sales';
      await updateDoc(doc(db, colName, data.id), {
        totalAbonado: newAbonado
      });
      data.totalAbonado = newAbonado;

      toast.success('Abono eliminado con éxito ✓');
      setDeletingAbono(null);
    } catch (err: any) {
      console.error(err);
      toast.error('Error al eliminar abono: ' + err.message);
    } finally {
      setIsDeletingAbono(false);
    }
  };

  const handleStartEditingPackaging = async () => {
    setIsEditingPackaging(true);
    setPackagingSearch('');
    setEditingPackagingData(data.packagingSupplies || []);
    try {
      const q = query(collection(db, 'supplies'), where('category', '==', 'Desechables'));
      const snap = await getDocs(q);
      const packs: any[] = snap.docs.map(d => ({id: d.id, ...d.data()})).filter((s: any) => s.status !== 'inactivo');
      setAllPackaging(packs.sort((a: any, b: any) => a.name.localeCompare(b.name)));
    } catch (e) {
      console.error(e);
      toast.error('Error cargando empaques');
    }
  };

  const handleUpdatePackagingQuantity = (supplyId: string, delta: number) => {
    setEditingPackagingData(prev => {
      const existing = prev.find(p => p.supplyId === supplyId);
      const supply = allPackaging.find(p => p.id === supplyId);
      if (!supply) return prev;
      
      const currentQty = existing ? existing.quantity : 0;
      const newQty = Math.max(0, currentQty + delta);
      
      if (newQty === 0) {
        return prev.filter(p => p.supplyId !== supplyId);
      }
      
      if (existing) {
        return prev.map(p => p.supplyId === supplyId ? { ...p, quantity: newQty } : p);
      } else {
        return [...prev, { supplyId, name: supply.name, unitPrice: supply.lastPurchasePrice || 0, quantity: newQty }];
      }
    });
  };

  const handleSavePackaging = async () => {
    if (!data.id) return;
    setIsSavingPackaging(true);
    try {
      const oldPacks = data.packagingSupplies || [];
      const newPacks = editingPackagingData;
      
      const diffs: Record<string, number> = {}; 
      oldPacks.forEach((o: any) => {
        diffs[o.supplyId] = (diffs[o.supplyId] || 0) - o.quantity;
      });
      newPacks.forEach(n => {
        diffs[n.supplyId] = (diffs[n.supplyId] || 0) + n.quantity;
      });

      const batchPromises: Promise<void>[] = [];
      Object.entries(diffs).forEach(([supplyId, delta]) => {
        if (delta !== 0) {
          batchPromises.push(
            updateDoc(doc(db, 'supplies', supplyId), {
              stock: increment(-delta)
            })
          );
        }
      });
      await Promise.all(batchPromises);

      const isPedido = data.isDirectPedido || (data.type === 'online' && data.status !== 'entregado');
      const collectionName = isPedido ? 'pedidos' : 'sales';

      const newMetrics = calculateSaleCostAndProfit({
        ...data,
        productionCost: undefined,
        profit: undefined,
        packagingCost: undefined,
        packagingSupplies: newPacks
      }, activeProducts, activeSupplies);

      await updateDoc(doc(db, collectionName, data.id), {
        packagingSupplies: newPacks,
        productionCost: newMetrics.totalCost,
        profit: newMetrics.totalProfit,
        packagingCost: newMetrics.packagingCost
      });
      
      toast.success('Empaques actualizados y stock ajustado');
      data.packagingSupplies = newPacks; // update local for UI
      data.productionCost = newMetrics.totalCost;
      data.profit = newMetrics.totalProfit;
      data.packagingCost = newMetrics.packagingCost;
      setIsEditingPackaging(false);
    } catch (e) {
      console.error(e);
      toast.error('Error al guardar empaques');
    } finally {
      setIsSavingPackaging(false);
    }
  };

  const [isEditingPayment, setIsEditingPayment] = useState(false);
  const [editPaymentMethod, setEditPaymentMethod] = useState('');
  const [editEfectivo, setEditEfectivo] = useState(0);

  const [isEditingDate, setIsEditingDate] = useState(false);
  const [editDateTimeStr, setEditDateTimeStr] = useState('');
  const [isSavingDate, setIsSavingDate] = useState(false);

  const handleStartEditingDate = () => {
    setIsEditingDate(true);
    if (data?.createdAt) {
      const d = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      setEditDateTimeStr(`${year}-${month}-${day}T${hours}:${minutes}`);
    } else {
      setEditDateTimeStr(new Date().toISOString().slice(0, 16));
    }
  };

  const handleSaveDate = async () => {
    if (!editDateTimeStr || !data?.id) return;
    setIsSavingDate(true);
    try {
      const newDateObj = new Date(editDateTimeStr);
      if (isNaN(newDateObj.getTime())) {
        toast.error('Fecha u hora inválida');
        setIsSavingDate(false);
        return;
      }
      const isPedido = data.isDirectPedido || (data.type === 'online' && data.status !== 'entregado');
      const collectionName = isPedido ? 'pedidos' : 'sales';

      const dateIsoStr = editDateTimeStr.split('T')[0];
      const hourStr = newDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
      const timestampVal = Timestamp.fromDate(newDateObj);

      await updateDoc(doc(db, collectionName, data.id), {
        createdAt: timestampVal,
        timestamp: timestampVal,
        date: dateIsoStr,
        hour: hourStr,
      });

      data.createdAt = timestampVal;
      data.date = dateIsoStr;
      data.hour = hourStr;

      toast.success('¡Fecha y hora de la venta actualizadas!');
      setIsEditingDate(false);
    } catch (err: any) {
      console.error(err);
      toast.error('Error al guardar fecha: ' + err.message);
    } finally {
      setIsSavingDate(false);
    }
  };

  const [isEditingNote, setIsEditingNote] = useState(false);
  const [editNoteText, setEditNoteText] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  const handleStartEditingNote = () => {
    setEditNoteText(data?.note || data?.notes || data?.orderNote || '');
    setIsEditingNote(true);
  };

  const handleSaveNote = async () => {
    if (!data?.id) return;
    setIsSavingNote(true);
    try {
      const isPedido = data.isDirectPedido || (data.type === 'online' && data.status !== 'entregado');
      const collectionName = isPedido ? 'pedidos' : 'sales';
      const cleanNote = editNoteText.trim() || null;
      await updateDoc(doc(db, collectionName, data.id), {
        note: cleanNote
      });
      data.note = cleanNote;
      toast.success('Nota guardada correctamente');
      setIsEditingNote(false);
    } catch (e: any) {
      console.error(e);
      toast.error('Error al guardar la nota: ' + e.message);
    } finally {
      setIsSavingNote(false);
    }
  };

  if (!data) return null;

  const isStaff = profile?.role === 'admin' || profile?.role === 'propietario' || profile?.role === 'vendedor';
  const isPedido = data.isDirectPedido || (data.type === 'online' && data.status !== 'entregado');
  const isSale = !isPedido;
  const cfg = STATUS_CONFIG[data.status] || STATUS_CONFIG.pendiente;
  const isOnlinePedido = (data.type === 'online' || data.isDirectPedido || data.tableName === 'Pedido Online') && (
    (Array.isArray(data.messages) && data.messages.length > 0) || 
    (Array.isArray(data.chatMessages) && data.chatMessages.length > 0) ||
    !!setChatMessage
  );
  const isToday = data?.createdAt && new Date(data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt).toDateString() === new Date().toDateString();
  const canEditPayment = profile?.role === 'admin' || profile?.role === 'propietario' || profile?.role === 'administrador';

  const handleSavePayment = async () => {
    try {
      const isPedido = data.isDirectPedido || (data.type === 'online' && data.status !== 'entregado');
      const collectionName = isPedido ? 'pedidos' : 'sales';
      
      const isMixto = editPaymentMethod === 'Mixto';
      
      const updateData: any = {
        paymentMethod: editPaymentMethod,
        isMixto,
      };

      if (isMixto) {
        const total = Number(data.total) || 0;
        updateData.splitDetails = {
          efectivo: Number(editEfectivo) || 0,
          transferencia: Math.max(0, total - (Number(editEfectivo) || 0))
        };
      } else {
        updateData.splitDetails = deleteField();
      }

      let saved = false;
      let lastError = null;
      for (let i = 0; i < 2; i++) {
        try {
          await updateDoc(doc(db, collectionName, data.id), updateData);
          saved = true;
          break;
        } catch (e: any) {
          lastError = e;
          await new Promise(r => setTimeout(r, 500));
        }
      }

      if (!saved) {
        throw lastError;
      }

      data.paymentMethod = editPaymentMethod;
      data.isMixto = isMixto;
      if (isMixto) {
        data.splitDetails = updateData.splitDetails;
      } else {
        delete data.splitDetails;
      }
      setIsEditingPayment(false);
      toast.success('Pago actualizado correctamente');
    } catch (e) {
      console.error(e);
      alert('Error guardando pago. Por favor intenta de nuevo.');
    }
  };

  const executeDeleteSale = async () => {
    setIsDeleting(true);
    try {
      if (data.items?.length > 0) {
         await restoreInventory(data.items, data.packagingSupplies || []);
         const updatePromises = data.items.map((item: any) => 
           updateDoc(doc(db, 'products', item.productId), {
             salesCount: increment(-item.quantity)
           })
         );
         if (data.clienteId) {
           let pointsChange = -1;
           const hasReward = data.items.some((item: any) => item.isLoyaltyReward);
           if (hasReward) pointsChange += 9;
           updatePromises.push(
             updateDoc(doc(db, 'users', data.clienteId), {
               loyaltyPoints: increment(pointsChange)
             })
           );
         }
         await Promise.all(updatePromises).catch(e => console.error('Error restaurando extras', e));
      }

      const collectionName = data.isDirectPedido ? 'pedidos' : 'sales';
      await deleteDoc(doc(db, collectionName, data.id));

      playEventSound('delete');
      toast.success('Venta eliminada y el inventario ha sido restaurado');
      onClose();
    } catch (e: any) {
      console.error(e);
      toast.error('Error al eliminar: ' + e.message);
    } finally {
      setIsDeleting(false);
      setConfirmAction(null);
    }
  };

  const executeEditSale = async () => {
    setIsDeleting(true);
    try {
      let targetTable = data.tableId || 'directa';
      const cartsState = useTableCartStore.getState().carts;
      const currentCart = cartsState[targetTable];
      
      if (currentCart && currentCart.items && currentCart.items.length > 0) {
        const directaCart = cartsState['directa'];
        if (!directaCart || !directaCart.items || directaCart.items.length === 0) {
          targetTable = 'directa';
          toast.info(`La mesa original (${data.tableName || targetTable}) está ocupada, cargando en Venta Directa.`);
        } else {
          toast.error(`La mesa original y Venta Directa están ocupadas. Por favor despeja un carrito antes de editar.`);
          setIsDeleting(false);
          setConfirmAction(null);
          return;
        }
      }

      if (data.items?.length > 0) {
         await restoreInventory(data.items, data.packagingSupplies || []);
         const updatePromises = data.items.map((item: any) => 
           updateDoc(doc(db, 'products', item.productId), {
             salesCount: increment(-item.quantity)
           })
         );
         if (data.clienteId) {
           let pointsChange = -1;
           const hasReward = data.items.some((item: any) => item.isLoyaltyReward);
           if (hasReward) pointsChange += 9;
           updatePromises.push(
             updateDoc(doc(db, 'users', data.clienteId), {
               loyaltyPoints: increment(pointsChange)
             })
           );
         }
         await Promise.all(updatePromises).catch(e => console.error('Error restaurando extras', e));
      }

      const collectionName = data.isDirectPedido ? 'pedidos' : 'sales';
      await deleteDoc(doc(db, collectionName, data.id));

      const newCart = {
        items: data.items || [],
        note: data.note || '',
        isLocked: false,
        isTakeout: data.tableName?.toLowerCase().includes('llevar') || false,
        packagingSupplies: data.packagingSupplies || [],
        openedAt: data.createdAt ? new Date(data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt).toISOString() : new Date().toISOString()
      };

      await setDoc(doc(db, 'tables', targetTable), { currentCart: newCart }, { merge: true });
      useTableCartStore.setState({ activeTable: targetTable });

      toast.success('Venta cargada para edición');
      onClose();
      window.location.hash = '#/';
    } catch (e) {
      console.error(e);
      toast.error('Error al editar la venta');
    } finally {
      setIsDeleting(false);
      setConfirmAction(null);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !data?.id || !profile) return;

    setIsUploadingImage(true);
    try {
      const base64Image = await compressImage(file, 800, 800, 0.6);

      if (setChatMessage && onSendMessage) {
        setChatMessage(`[IMG]${base64Image}`);
        setTimeout(() => onSendMessage(), 100);
      }
    } catch (err) {
      console.error('Error procesando imagen:', err);
      alert('No se pudo procesar la imagen.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-on-surface/60 backdrop-blur-md"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }} 
            animate={{ scale: 1, opacity: 1, y: 0 }} 
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl flex flex-col h-[90vh] overflow-hidden"
          >
            {/* Header con Pestañas */}
            <div className="px-6 pt-5 pb-3 border-b border-outline/10 bg-white sticky top-0 z-20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-2xl bg-surface-container flex items-center justify-center">
                      <Receipt className="w-5 h-5 text-primary" />
                   </div>
                   <div>
                      <h3 className="font-headline font-black text-lg text-on-surface leading-none">Detalle del Movimiento</h3>
                      <p className="text-[10px] text-secondary font-black uppercase tracking-widest mt-0.5">Ref: #{data.id.slice(-6).toUpperCase()}</p>
                   </div>
                </div>
                <div className="flex items-center gap-2">
                  {(profile?.role === 'admin' || profile?.role === 'propietario') && isSale && (
                    <button 
                      onClick={() => setConfirmAction('edit')} 
                      disabled={isDeleting}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-bold text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Editar Venta</span>
                    </button>
                  )}
                  <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high transition-all active:scale-90">
                    <X className="w-5 h-5 text-secondary" />
                  </button>
                </div>
              </div>

              {/* SEGMENTED CONTROL DE PESTAÑAS (DETALLE / CHAT) */}
              {isOnlinePedido && (
                <div className="grid grid-cols-2 gap-1 p-1 mt-3 rounded-2xl bg-surface-container/60 border border-outline/10">
                  <button
                    onClick={() => setActiveTab('detalle')}
                    className={cn(
                      "py-2 px-3 rounded-xl font-headline font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer",
                      activeTab === 'detalle'
                        ? "bg-white text-primary shadow-xs font-black"
                        : "text-secondary hover:text-on-surface"
                    )}
                  >
                    <Receipt className="w-4 h-4" /> Detalle
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('chat');
                      setTimeout(() => chatInputRef.current?.focus(), 200);
                    }}
                    className={cn(
                      "py-2 px-3 rounded-xl font-headline font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer relative",
                      activeTab === 'chat'
                        ? "bg-fuchsia-500 text-white shadow-xs font-black"
                        : "text-fuchsia-600 hover:bg-fuchsia-500/10"
                    )}
                  >
                    <MessageCircle className="w-4 h-4" /> Chat en Vivo
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 custom-scrollbar flex flex-col gap-4 relative">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, x: activeTab === 'chat' ? 50 : -50, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: activeTab === 'chat' ? -50 : 50, scale: 0.98 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="flex-1 flex flex-col gap-4"
                >
                  {activeTab === 'chat' ? (
                    <div className="flex-1 flex flex-col gap-3 py-2">
                  {(() => {
                    const chatMsgs = data.messages || data.chatMessages || data.chat || [];
                    if (!Array.isArray(chatMsgs) || chatMsgs.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-12 text-center px-4 my-auto">
                          <div className="w-16 h-16 rounded-3xl bg-fuchsia-500/10 text-fuchsia-600 flex items-center justify-center mb-3 shadow-inner">
                            <MessageCircle className="w-8 h-8" />
                          </div>
                          <h4 className="font-headline font-black text-sm text-on-surface">Chat en Vivo Activo</h4>
                          <p className="text-xs text-secondary mt-1 max-w-xs leading-relaxed">
                            Inicia la conversación para coordinar el pedido o enviar comprobantes de pago.
                          </p>
                        </div>
                      );
                    }

                    return chatMsgs.map((m: any, idx: number) => {
                      const isMe = m.senderId === profile?.uid || m.from === profile?.uid;
                      const isImg = typeof m.text === 'string' && m.text.startsWith('[IMG]');
                      const imgUrl = isImg ? m.text.replace('[IMG]', '') : '';

                      return (
                        <motion.div
                          key={m.id || idx}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn("flex flex-col max-w-[85%]", isMe ? "ml-auto items-end" : "mr-auto items-start")}
                        >
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[9px] font-bold text-secondary">{m.senderName || (isMe ? 'Tú' : 'Cliente')}</span>
                            {m.timestamp && (
                              <span className="text-[8px] text-secondary/60">
                                {formatDateTime(m.timestamp).time}
                              </span>
                            )}
                          </div>

                          <div className={cn(
                            "p-3 rounded-2xl text-xs font-medium shadow-xs leading-relaxed break-words",
                            isMe 
                              ? "bg-primary text-white rounded-tr-xs shadow-primary/20" 
                              : "bg-surface-container border border-outline/10 text-on-surface rounded-tl-xs"
                          )}>
                            {isImg ? (
                              <div className="space-y-1">
                                <a href={imgUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-white/20">
                                  <img src={imgUrl} alt="Comprobante" className="max-w-[200px] max-h-[200px] object-cover hover:scale-105 transition-transform" />
                                </a>
                                <span className="text-[9px] opacity-80 flex items-center gap-1">📷 Foto / Comprobante</span>
                              </div>
                            ) : (
                              <span>{m.text}</span>
                            )}
                          </div>
                        </motion.div>
                      );
                    });
                  })()}
                </div>
              ) : (
                <>
               {(() => {
                 const { date, time } = formatDateTime(data.createdAt);
                 return (
                   <div className="grid grid-cols-2 gap-3">
                      <div className={cn("rounded-2xl px-4 py-2 flex items-center justify-between ring-1 border shadow-sm col-span-2", cfg.ring, cfg.bg)}>
                        <p className={cn("text-[9px] font-black uppercase tracking-[0.2em]", cfg.color)}>Estado</p>
                        <p className={cn("font-headline font-black text-sm", cfg.color)}>{cfg.label}</p>
                      </div>

                     {(() => {
                        const cName = data.clienteName || data.userName || data.customerName || data.nombre || data.clientName;
                        const tName = data.tableName || data.mesa;
                        const isDelivery = data.type === 'domicilio' || data.orderType === 'domicilio' || (!!data.address && data.address.trim().length > 0);
                        const isOnline   = data.type === 'online' || data.tableName === 'Pedido Online';

                        let label = 'Venta Directa POS';
                        let sub = 'Atención en mostrador';
                        let icon = <Receipt className="w-3.5 h-3.5 text-secondary/40" />;
                        let colorClass = "text-secondary/40";

                        if (cName) {
                          label = cName;
                          if (isDelivery) {
                            sub = 'Pedido a Domicilio';
                            icon = <Truck className="w-3.5 h-3.5 text-blue-600" />;
                            colorClass = "text-blue-600";
                          } else if (isOnline) {
                            sub = 'Pedido Online';
                            icon = <Smartphone className="w-3.5 h-3.5 text-purple-600" />;
                            colorClass = "text-purple-600";
                          } else if (tName && tName !== 'Pedido Online') {
                            sub = tName;
                            icon = <Check className="w-3.5 h-3.5 text-primary" />;
                            colorClass = "text-primary";
                          } else {
                            sub = 'Venta Directa POS';
                            icon = <Check className="w-3.5 h-3.5 text-primary" />;
                            colorClass = "text-primary";
                          }
                        } else if (tName && tName !== 'Pedido Online') {
                          label = tName;
                          if (tName === 'Venta Directa') {
                            sub = 'Atención en mostrador';
                            icon = <Check className="w-3.5 h-3.5 text-primary" />;
                            colorClass = "text-primary";
                          } else if (tName === 'Para Llevar') {
                            sub = 'Empacado para llevar';
                            icon = <Truck className="w-3.5 h-3.5 text-emerald-600" />;
                            colorClass = "text-emerald-600";
                          } else {
                            sub = 'Consumo en local';
                            icon = <Check className="w-3.5 h-3.5 text-blue-600" />;
                            colorClass = "text-blue-600";
                          }
                        } else if (tName === 'Pedido Online' || isOnline) {
                          label = 'Pedido Online';
                          sub = 'Venta por App/Web';
                          icon = <Smartphone className="w-3.5 h-3.5 text-purple-600" />;
                          colorClass = "text-purple-600";
                        }

                         return (
                           <div className="bg-surface-container/30 rounded-2xl px-4 py-3 flex flex-col gap-2 border border-outline/5 shadow-sm col-span-2">
                             <div>
                               <p className="text-[9px] text-secondary font-black uppercase tracking-widest">Origen de Venta</p>
                               <div className="flex items-center gap-2 mt-0.5">
                                 <div className="w-5 h-5 rounded-lg bg-white flex items-center justify-center shadow-sm flex-shrink-0">
                                    {icon}
                                 </div>
                                 <div className="flex flex-col min-w-0">
                                   <span className={cn("font-black text-sm truncate leading-none", colorClass)}>{label}</span>
                                   <span className="text-[8px] text-secondary/50 font-black uppercase tracking-widest mt-0.5">{sub}</span>
                                 </div>
                               </div>
                             </div>
                             {(data.sellerName || data.staffName || data.vendorName || data.atendidoPor) && (
                               <div className="border-t border-outline/10 pt-2">
                                 <p className="text-[9px] text-secondary font-black uppercase tracking-widest">Atendido por</p>
                                 <p className="font-bold text-xs text-on-surface mt-0.5">{data.sellerName || data.staffName || data.vendorName || data.atendidoPor}</p>
                               </div>
                             )}
                           </div>
                         );
                      })()}
                     <div className={cn("bg-surface-container/30 rounded-2xl p-3 flex flex-col gap-1 border border-outline/5 shadow-sm relative", data.paymentMethod === 'credito' && "col-span-2")}>
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] text-secondary font-black uppercase tracking-widest flex items-center gap-1"><Calendar className="w-3 h-3" /> Fecha</p>
                          {canEditPayment && !isEditingDate && (
                            <button 
                              onClick={handleStartEditingDate}
                              className="text-secondary/50 hover:text-primary transition-colors cursor-pointer"
                              title="Editar fecha y hora"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        
                        {!isEditingDate ? (
                          <>
                            <p className="font-headline font-bold text-on-surface text-xs mt-0.5">{date}</p>
                            <p className="text-[9px] text-secondary flex items-center gap-1"><Clock className="w-3 h-3" />{time}</p>
                          </>
                        ) : (
                          <div className="flex flex-col gap-2 mt-1">
                            <input
                              type="datetime-local"
                              value={editDateTimeStr}
                              onChange={(e) => setEditDateTimeStr(e.target.value)}
                              className="bg-white border border-outline/10 rounded-lg text-xs p-1.5 outline-none focus:ring-1 focus:ring-primary w-full cursor-pointer"
                            />
                            <div className="flex gap-1.5 justify-end">
                              <button
                                onClick={() => setIsEditingDate(false)}
                                className="px-2 py-1 rounded-lg bg-surface-container text-secondary text-[10px] font-bold"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={handleSaveDate}
                                disabled={isSavingDate}
                                className="px-2 py-1 rounded-lg bg-primary text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
                              >
                                {isSavingDate ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="w-3 h-3" />}
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                     <div className={cn("bg-surface-container/30 rounded-2xl p-3 flex flex-col gap-1 border border-outline/5 shadow-sm relative", data.paymentMethod === 'credito' && "col-span-2")}>
                       <div className="flex items-center justify-between">
                         <p className="text-[9px] text-secondary font-black uppercase tracking-widest">Pago</p>
                         {canEditPayment && !isEditingPayment && (
                           <button onClick={() => {
                              setIsEditingPayment(true);
                              setEditPaymentMethod(data.paymentMethod || 'Efectivo');
                              setEditEfectivo(data.splitDetails?.efectivo || data.total || 0);
                           }} className="text-secondary/50 hover:text-primary transition-colors cursor-pointer">
                             <Edit3 className="w-3.5 h-3.5" />
                           </button>
                         )}
                       </div>
                       
                       {!isEditingPayment ? (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <PaymentIcon method={data.paymentMethod} />
                            <p className="font-headline font-bold text-on-surface text-xs capitalize">{data.paymentMethod === 'credito' ? 'Debe' : (data.paymentMethod || 'Efectivo')}</p>
                            {data.isMixto && data.splitDetails && (
                              <span className="text-[9px] text-secondary font-bold ml-1">
                                (Efe: {formatCurrency(data.splitDetails.efectivo)} / Trans: {formatCurrency(data.splitDetails.transferencia)})
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2 mt-1">
                            <select
                              value={editPaymentMethod}
                              onChange={(e) => setEditPaymentMethod(e.target.value)}
                              className="bg-white border border-outline/10 rounded-lg text-xs p-1.5 outline-none focus:ring-1 focus:ring-primary w-full cursor-pointer"
                            >
                              <option value="Efectivo">Efectivo</option>
                              <option value="Nequi">Nequi</option>
                              <option value="Daviplata">Daviplata</option>
                              <option value="Tarjeta">Tarjeta</option>
                              <option value="Transferencia">Transferencia</option>
                              <option value="Mixto">Mixto</option>
                              <option value="credito">Debe (Crédito)</option>
                            </select>
                            
                            {editPaymentMethod === 'Mixto' && (
                              <div className="flex flex-col gap-1.5">
                                <div className="flex flex-col gap-0.5">
                                  <label className="text-[8px] font-black uppercase text-secondary/60">Monto Efectivo</label>
                                  <input
                                    type="number"
                                    value={editEfectivo}
                                    onChange={(e) => setEditEfectivo(Number(e.target.value) || 0)}
                                    className="bg-white border border-outline/10 rounded-lg text-xs p-1.5 outline-none focus:ring-1 focus:ring-primary w-full"
                                  />
                                </div>
                                <div className="flex flex-col gap-0.5">
                                  <label className="text-[8px] font-black uppercase text-secondary/60">Monto Transferencia (Calculado)</label>
                                  <input
                                    type="number"
                                    disabled
                                    value={data.total - editEfectivo}
                                    className="bg-surface-container border border-outline/10 rounded-lg text-xs p-1.5 w-full text-secondary"
                                  />
                                </div>
                              </div>
                            )}
                            
                            <div className="flex gap-2 mt-1">
                              <button
                                onClick={() => setIsEditingPayment(false)}
                                className="flex-1 py-1.5 text-[9px] font-bold text-secondary bg-surface-container rounded-md hover:bg-surface-container-high cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={handleSavePayment}
                                className="flex-1 py-1.5 text-[9px] font-bold text-white bg-primary rounded-md hover:bg-primary/90 cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}

                        {(data.paymentMethod === 'credito' || (data.totalAbonado && data.totalAbonado > 0) || movementAbonos.length > 0) && (
                          <div className="mt-2.5 pt-2.5 border-t border-outline/10 flex flex-col gap-2">
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-secondary font-bold">Total Deuda:</span>
                              <span className="font-black text-on-surface">{formatCurrency(data.total)}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-secondary font-bold">Total Abonado:</span>
                              <span className="font-black text-emerald-600">{formatCurrency(data.totalAbonado || 0)}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-secondary font-bold">Saldo Pendiente:</span>
                              <span className="font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                                {formatCurrency(Math.max(0, data.total - (data.totalAbonado || 0)))}
                              </span>
                            </div>

                            {data.total - (data.totalAbonado || 0) > 0 && !showAbonoForm && (
                              <button
                                onClick={() => {
                                  setAbonoMonto((data.total - (data.totalAbonado || 0)).toString());
                                  setAbonoMetodo('Efectivo');
                                  setAbonoFecha(localDateStr());
                                  setShowAbonoForm(true);
                                }}
                                className="w-full mt-1.5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-orange-500/10 active:scale-[0.98] flex items-center justify-center gap-1.5"
                              >
                                <Clock className="w-4 h-4" />
                                Registrar Abono
                              </button>
                            )}

                            {/* HISTORIAL DE ABONOS */}
                            {movementAbonos.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-outline/10 flex flex-col gap-1.5">
                                <p className="text-[9px] font-black uppercase text-secondary/70 tracking-widest">
                                  Abonos Registrados ({movementAbonos.length})
                                </p>
                                <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                                  {movementAbonos.map((abono) => (
                                    <div key={abono.id} className="p-2.5 rounded-xl bg-white border border-outline/10 flex items-center justify-between shadow-xs">
                                      <div className="flex flex-col">
                                        <span className="font-black text-xs text-emerald-700">
                                          + {formatCurrency(abono.monto)}
                                        </span>
                                        <span className="text-[9px] text-secondary font-medium">
                                          {abono.date || 'Sin fecha'} {abono.hour ? `• ${abono.hour}` : ''} • {abono.paymentMethod || 'Efectivo'}
                                        </span>
                                      </div>
                                      {canEditPayment && (
                                        <div className="flex items-center gap-1">
                                          <button
                                            onClick={() => {
                                              setEditingAbono(abono);
                                              setEditAbonoDate(abono.date || localDateStr());
                                              setEditAbonoMethod(abono.paymentMethod || 'Efectivo');
                                              setEditAbonoMonto(String(abono.monto || ''));
                                            }}
                                            className="p-1.5 rounded-lg text-secondary/70 hover:text-primary hover:bg-primary/5 transition-colors cursor-pointer"
                                            title="Editar fecha o método"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={() => setDeletingAbono(abono)}
                                            className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                            title="Eliminar abono"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                     </div>
                   </div>
                 );
               })()}

               {/* NOTA GENERAL DEL PEDIDO */}
               {((data.note || data.notes || data.orderNote) || (canEditPayment && isEditingNote)) ? (
                 <div className="bg-orange-500/10 rounded-2xl p-4 border border-orange-500/20 shadow-sm mb-4">
                   <div className="flex items-center justify-between mb-1.5">
                     <p className="text-[10px] text-orange-600 font-black uppercase tracking-widest flex items-center gap-1.5">
                       Nota General del Pedido
                     </p>
                     {canEditPayment && !isEditingNote && (
                       <button
                         onClick={handleStartEditingNote}
                         className="text-orange-600/70 hover:text-orange-800 transition-colors cursor-pointer"
                         title="Editar nota"
                       >
                         <Edit3 className="w-3.5 h-3.5" />
                       </button>
                     )}
                   </div>
                   {!isEditingNote ? (
                     <p className="font-medium text-orange-900 text-sm leading-snug break-words">
                       {data.note || data.notes || data.orderNote}
                     </p>
                   ) : (
                     <div className="flex flex-col gap-2 mt-1">
                       <textarea
                         rows={2}
                         value={editNoteText}
                         onChange={(e) => setEditNoteText(e.target.value)}
                         placeholder="Escribe la nota del pedido..."
                         className="w-full bg-white border border-orange-200 rounded-xl p-2.5 text-xs text-on-surface focus:ring-2 focus:ring-orange-400 outline-none"
                       />
                       <div className="flex gap-2 justify-end">
                         <button
                           onClick={() => setIsEditingNote(false)}
                           className="px-2.5 py-1 rounded-lg bg-surface-container text-secondary text-[10px] font-bold cursor-pointer"
                         >
                           Cancelar
                         </button>
                         <button
                           onClick={handleSaveNote}
                           disabled={isSavingNote}
                           className="px-3 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm cursor-pointer"
                         >
                           {isSavingNote ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="w-3 h-3" />}
                           Guardar
                         </button>
                       </div>
                     </div>
                   )}
                 </div>
               ) : canEditPayment && (
                 <div className="mb-4">
                   <button
                     onClick={handleStartEditingNote}
                     className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-outline/20 text-secondary hover:text-primary hover:border-primary/30 text-xs font-bold transition-all w-full justify-center bg-surface-container-low/40 cursor-pointer"
                   >
                     <Plus className="w-3.5 h-3.5" /> Agregar nota al pedido
                   </button>
                 </div>
               )}

                <section>
                  <div className="flex items-center justify-between mb-3 ml-1">
                    <h4 className="font-headline font-black text-[10px] uppercase tracking-widest text-secondary/50">Productos ({data.items?.length || 0})</h4>
                    {onToggleItemPrepared && data.items?.length > 0 && (
                      <span className="text-[10px] font-bold text-secondary">
                        {data.items.filter((i: any) => i.prepared).length} / {data.items.length} preparados
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    {data.items?.map((item: any, idx: number) => {
                      const itemCalc = isAdminOrOwner && activeProducts.length > 0 && activeSupplies.length > 0 
                        ? calculateItemCostAndProfit(item, activeProducts, activeSupplies)
                        : null;

                      return (
                        <div key={item.id || idx} className={cn(
                          "flex justify-between items-center p-2.5 rounded-2xl border transition-colors shadow-sm",
                          item.prepared ? "bg-surface border-success/30 opacity-70" : "bg-white border-outline/10 hover:border-primary/20"
                        )}>
                           <div className="flex items-center gap-3 min-w-0 flex-1">
                              {onToggleItemPrepared && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleItemPrepared(item.id, !!item.prepared);
                                  }}
                                  className={cn(
                                    "w-6 h-6 rounded-lg border-2 flex flex-shrink-0 items-center justify-center transition-colors",
                                    item.prepared ? "bg-success border-success text-white" : "border-outline/20 bg-surface-container"
                                  )}
                                >
                                  {item.prepared && <Check className="w-4 h-4" />}
                                </button>
                              )}
                              <div className="relative flex-shrink-0">
                                 <div className={cn(
                                   "w-12 h-12 rounded-xl bg-surface-container overflow-hidden flex items-center justify-center border border-outline/5 transition-all",
                                   item.prepared && "grayscale"
                                 )}>
                                    <ProductThumb item={item} products={activeProducts}>
                                      <IceCream className="w-5 h-5 text-secondary/30" />
                                    </ProductThumb>
                                 </div>
                                 <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center font-black text-[9px] shadow-sm ring-2 ring-white">
                                    {item.quantity}
                                 </div>
                              </div>
                              <div className="flex flex-col min-w-0 pr-2">
                                 <span className={cn(
                                   "font-bold text-xs leading-tight transition-all",
                                   item.prepared ? "text-secondary line-through" : "text-on-surface"
                                 )}>{item.productName}</span>
                                 <div className={cn("flex flex-wrap gap-1 mt-1", item.prepared && "opacity-60")}>
                                    {item.variantLabel && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-surface-container text-secondary text-[8px] font-black uppercase tracking-wider">
                                        {item.variantLabel}
                                      </span>
                                    )}
                                    {item.flavors?.map((f: string, i: number) => (
                                      <span key={i} className="px-1.5 py-0.5 rounded-md bg-primary/5 text-primary text-[8px] font-bold">{f}</span>
                                    ))}
                                    {item.fruitChoices?.map((f: string, i: number) => (
                                      <span key={i} className="px-1.5 py-0.5 rounded-md bg-orange-50 text-orange-600 text-[8px] font-bold">{f}</span>
                                    ))}
                                    {item.additions?.map((a: string, i: number) => (
                                      <span key={i} className="px-1.5 py-0.5 rounded-md bg-success/5 text-success text-[8px] font-bold">+{a}</span>
                                    ))}
                                 </div>
                              </div>
                           </div>
                           <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                             <span className="font-black text-primary">
                                {formatCurrency(item.subtotal || 0)}
                             </span>
                             {item.quantity > 1 && (
                               <span className="text-[9px] font-bold text-secondary italic opacity-60">
                                 {formatCurrency(item.unitPrice || 0)} c/u
                               </span>
                             )}
                             {itemCalc && (
                               <div className="flex flex-col items-end gap-0.5 mt-1">
                                 <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/50">
                                   Costo: <span className="font-black">{formatCurrency(-itemCalc.itemCost || 0)}</span>
                                 </span>
                                 <span className={cn(
                                   "text-[9px] font-bold px-1.5 py-0.5 rounded border",
                                   itemCalc.itemProfit < 0 ? "text-red-700 bg-red-50 border-red-200/50" : "text-emerald-700 bg-emerald-50 border-emerald-200/50"
                                 )}>
                                   {itemCalc.itemProfit < 0 ? 'Pérdida' : 'Ganancia'}: <span className="font-black">{formatCurrency(Math.abs(itemCalc.itemProfit))}</span>
                                 </span>
                               </div>
                             )}
                           </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                  {data.packagingSupplies && data.packagingSupplies.filter((p: any) => p.quantity > 0).length > 0 && (
                    <section className="mt-2 mb-2">
                      <div className="flex items-center justify-between mb-3 ml-1">
                        <h4 className="font-headline font-black text-[10px] uppercase tracking-widest text-indigo-500/80">Empaques / Desechables Para Llevar</h4>
                        {isAdminOrOwner && saleMetrics && saleMetrics.packagingCost > 0 && (
                          <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200/60">
                            Costo total empaques: {formatCurrency(saleMetrics.packagingCost)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-2.5">
                        {data.packagingSupplies.filter((p: any) => p.quantity > 0).map((supply: any, idx: number) => {
                          const matchedSupply = findMatchingSupply(supply.name || supply.supplyId, activeSupplies);
                          const packUnitCost = Number(matchedSupply?.lastPurchasePrice || supply.unitPrice || 0);
                          const packTotalCost = packUnitCost * supply.quantity;
                          const hasRecordedCost = packUnitCost > 0;
                          const fullName = supply.name || allPackaging.find((p: any) => p.id === supply.supplyId)?.name || 'Insumo de empaque';

                          return (
                            <div key={supply.supplyId || idx} className="flex flex-col p-3 rounded-2xl border border-indigo-100/70 bg-indigo-50/20 shadow-sm gap-2">
                              <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center border border-indigo-100 flex-shrink-0 mt-0.5">
                                  <ShoppingBag className="w-4 h-4 text-indigo-500" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  {/* Renglón 1: Nombre completo */}
                                  <p className="font-black text-xs text-indigo-950 leading-snug">
                                    {fullName}
                                  </p>
                                  {/* Renglón 2: Tipo de insumo */}
                                  <p className="text-[10px] text-indigo-400 font-medium mt-0.5">
                                    Empaque / Desechable
                                  </p>
                                </div>
                              </div>

                              {/* Renglón 3: Cantidad, Costo y Alerta explícita si costo es cero */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-100/50 text-[11px]">
                                <div className="flex items-center gap-1.5 bg-indigo-100/60 px-2.5 py-1 rounded-xl">
                                  <span className="text-[10px] font-bold text-indigo-700">Cantidad:</span>
                                  <span className="font-black text-indigo-950 text-xs">{supply.quantity} {supply.quantity === 1 ? 'unidad' : 'unidades'}</span>
                                </div>

                                {isAdminOrOwner && (
                                  hasRecordedCost ? (
                                    <div className="flex items-center gap-1.5 bg-indigo-50 px-2.5 py-1 rounded-xl border border-indigo-200/50">
                                      <span className="text-[10px] font-bold text-indigo-700">Costo:</span>
                                      <span className="font-black text-indigo-950 text-xs">{formatCurrency(packTotalCost)}</span>
                                      {supply.quantity > 1 && (
                                        <span className="text-[10px] text-indigo-600/70 font-medium">({formatCurrency(packUnitCost)} c/u)</span>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 text-amber-800">
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                                      <span className="text-[10px] font-bold">
                                        Costo: <span className="font-black">$0</span> — Insumo sin compra registrada
                                      </span>
                                    </div>
                                  )
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                 {(() => {
                   const packagingCost = saleMetrics ? (saleMetrics.packagingCost || 0) : 0;
                   const prodCostOnly = saleMetrics ? Math.max(0, saleMetrics.totalCost - packagingCost) : 0;
                   const hasPackagingSupplies = (data.packagingSupplies && data.packagingSupplies.filter((p: any) => p.quantity > 0).length > 0);
                   const showPackagingCard = saleMetrics && (packagingCost > 0 || hasPackagingSupplies);
                   const netProfit = Number(data.total || 0) - prodCostOnly - packagingCost;
                   const finalProfit = !saleMetrics ? 0 : showPackagingCard ? netProfit : saleMetrics.totalProfit;

                   return (
                     <div className={cn(
                       "grid gap-2.5 sm:gap-3 w-full",
                       showPackagingCard ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
                     )}>
                        {data.address && (
                          <div className="bg-surface-container/30 rounded-3xl p-4 flex flex-col gap-1 border border-outline/5 shadow-sm col-span-full">
                             <p className="text-[9px] text-secondary font-black uppercase tracking-widest">Entrega en</p>
                             <div className="flex items-start gap-2">
                                <MapPin className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />
                                <p className="text-[10px] font-bold text-on-surface leading-tight">{data.address}</p>
                             </div>
                          </div>
                        )}

                        {/* Tarjeta 1: Total Cobrado */}
                        <div className="bg-primary rounded-3xl p-3.5 sm:p-4 flex flex-col gap-1 shadow-lg shadow-primary/20">
                           <p className="text-[9px] text-white/70 font-black uppercase tracking-widest leading-none">Total Cobrado</p>
                           <p className="text-lg sm:text-xl font-headline font-black text-white leading-none mt-1">{formatCurrency(data.total)}</p>
                           <p className="text-[8px] text-white/60 font-bold mt-0.5 leading-none">Cobrado al cliente</p>
                        </div>

                        {saleMetrics && (
                          <>
                            {/* Tarjeta 2: Costo Producción */}
                            <div className="bg-amber-600 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-1 shadow-lg shadow-amber-600/20">
                               <p className="text-[9px] text-white/70 font-black uppercase tracking-widest leading-none">Costo Producción</p>
                               <p className="text-lg sm:text-xl font-headline font-black text-white leading-none mt-1">
                                 {formatCurrency(showPackagingCard ? prodCostOnly : saleMetrics.totalCost)}
                                </p>
                               <p className="text-[8px] text-amber-100/80 font-bold mt-0.5 leading-none">Helados / Ingredientes</p>
                            </div>

                            {/* Tarjeta 3: Costo Empaques / Desechables (Solo si aplica) */}
                            {showPackagingCard && (
                              <div className="bg-indigo-600 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-1 shadow-lg shadow-indigo-600/20">
                                 <p className="text-[9px] text-white/80 font-black uppercase tracking-widest leading-none">Costo Empaques</p>
                                 <p className="text-lg sm:text-xl font-headline font-black text-white leading-none mt-1">
                                   {formatCurrency(packagingCost)}
                                 </p>
                                 <p className="text-[8px] text-indigo-100 font-bold mt-0.5 leading-none">Descontado de ganancia</p>
                              </div>
                            )}

                            {/* Tarjeta 4: Ganancia Neta */}
                            <div className={cn("rounded-3xl p-3.5 sm:p-4 flex flex-col gap-1 shadow-lg", finalProfit < 0 ? "bg-red-600 shadow-red-600/20" : "bg-emerald-600 shadow-emerald-600/20")}>
                               <p className="text-[9px] text-white/70 font-black uppercase tracking-widest leading-none">{finalProfit < 0 ? 'Pérdida Neta' : 'Ganancia Neta'}</p>
                               <p className="text-lg sm:text-xl font-headline font-black text-white leading-none mt-1">
                                 {formatCurrency(Math.abs(finalProfit))}
                               </p>
                               <p className="text-[8px] text-white/80 font-bold mt-0.5 leading-none">Total − Todos los Costos</p>
                            </div>
                          </>
                        )}
                     </div>
                   );
                 })()}

               {isOnlinePedido && (
                 <section>
                 </section>
               )}

               {(() => {
                 const canDelete = (profile?.role === 'admin' || profile?.role === 'propietario' || profile?.role === 'administrador');
                 const canEditPackaging = (data.status === 'entregado' || data.status === 'completed' || data.type === 'sale') && (data.isTakeout || data.tableName === 'Para Llevar');

                 if (!canDelete && !canEditPackaging) return null;

                 return (
                   <div className="grid grid-cols-2 gap-3 w-full mt-2 pb-2">
                     {canDelete && (
                       <button 
                         onClick={() => setConfirmAction('delete')}
                         disabled={isDeleting}
                         className={cn(
                           "py-3 px-3 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 font-headline font-black text-[10px] sm:text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] disabled:opacity-50 text-center",
                           !canEditPackaging ? "col-span-2 py-3.5" : "col-span-1"
                         )}
                       >
                         <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-500" />
                         <span className="leading-tight">{isDeleting ? 'Eliminando...' : 'Eliminar Venta'}</span>
                       </button>
                     )}

                     {canEditPackaging && (
                       <button 
                         onClick={() => { setPackagingSearch(''); handleStartEditingPackaging(); }}
                         className={cn(
                           "py-3 px-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 font-headline font-black text-[10px] sm:text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] text-center",
                           !canDelete ? "col-span-2 py-3.5" : "col-span-1"
                         )}
                       >
                         <ShoppingBag className="w-4 h-4 flex-shrink-0 text-indigo-600" />
                         <span className="leading-tight">Modificar Empaques</span>
                       </button>
                     )}
                   </div>
                 );
               })()}
                </>
              )}
                </motion.div>
              </AnimatePresence>
              </div>

            {data && (
              (data.status !== 'entregado' && data.status !== 'rechazado' && data.status !== 'completed') ||
              (data.status === 'rechazado' && isStaff)
            ) && (onUpdateStatus || !isStaff) && (
              <div className="p-4 bg-white border-t border-outline/10 flex gap-2 rounded-b-[2.5rem]">

                {onUpdateStatus && data.status === 'pendiente' && (
                  <>
                    <button
                      onClick={(e) => { onUpdateStatus(data.id, 'aceptado', e); onClose(); }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-[11px] font-black uppercase tracking-wider hover:bg-emerald-500 hover:text-white transition-all active:scale-95"
                    >
                      <Check className="w-4 h-4 stroke-[3]" /> Aceptar
                    </button>
                    <button
                      onClick={(e) => {
                        if (window.confirm('¿Estás seguro de que deseas rechazar este pedido?')) {
                          onUpdateStatus(data.id, 'rechazado', e);
                          onClose();
                        }
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-red-50 text-red-500 border border-red-200 text-[11px] font-black uppercase tracking-wider hover:bg-red-500 hover:text-white transition-all active:scale-95"
                    >
                      <X className="w-4 h-4 stroke-[3]" /> Rechazar
                    </button>
                  </>
                )}

                {onUpdateStatus && data.status === 'rechazado' && isStaff && (
                  <button
                    onClick={(e) => {
                      if (window.confirm('¿Deseas revertir el rechazo de este pedido y cambiar su estado a Aceptado (En Preparación)?')) {
                        onUpdateStatus(data.id, 'aceptado', e);
                        onClose();
                      }
                    }}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-amber-500 text-white text-[11px] font-black uppercase tracking-wider hover:bg-amber-600 transition-all active:scale-95 shadow-md shadow-amber-200"
                  >
                    <Check className="w-4 h-4 stroke-[3]" /> Revertir Rechazo (Aceptar)
                  </button>
                )}

                {onUpdateStatus && data.status === 'aceptado' && (
                  <button
                    onClick={(e) => { onUpdateStatus(data.id, 'celebrado', e); onClose(); }}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-500 text-white text-[11px] font-black uppercase tracking-wider hover:bg-blue-600 transition-all active:scale-95 shadow-md shadow-blue-200"
                  >
                    <Truck className="w-4 h-4" /> Pedido En Camino
                  </button>
                )}

                {onUpdateStatus && data.status === 'celebrado' && (
                  <button
                    onClick={(e) => { onUpdateStatus(data.id, 'entregado', e); onClose(); }}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-emerald-500 text-white text-[11px] font-black uppercase tracking-wider hover:bg-emerald-600 transition-all active:scale-95 shadow-md shadow-emerald-200"
                  >
                    <Check className="w-4 h-4 stroke-[3]" /> Marcar Entregado
                  </button>
                )}

                {!onUpdateStatus && (data.status === 'aceptado' || data.status === 'celebrado') && (
                  <button
                    onClick={(e) => onClose()}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-all active:scale-95",
                      data.status === 'celebrado'
                        ? "bg-emerald-500 text-white shadow-md shadow-emerald-200 hover:bg-emerald-600"
                        : "bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100"
                    )}
                  >
                    <Check className="w-4 h-4" /> {data.status === 'celebrado' ? 'Confirmar Recibido' : 'En Preparación...'}
                  </button>
                )}
              </div>
            )}

            {isOnlinePedido && setChatMessage && onSendMessage && (
              <div ref={chatSectionRef} className="p-4 bg-white border-t border-outline/10 flex items-center gap-2 rounded-b-[2.5rem]">
                 <input
                   ref={fileInputRef}
                   type="file"
                   accept="image/*"
                   className="hidden"
                   onChange={handleImageUpload}
                 />
                 <button
                   onClick={() => fileInputRef.current?.click()}
                   disabled={isUploadingImage || isSending}
                   title="Adjuntar comprobante de pago"
                   className="w-11 h-11 rounded-2xl bg-surface-container border border-outline/20 flex items-center justify-center text-secondary hover:text-primary hover:border-primary/30 transition-all active:scale-90 disabled:opacity-40 flex-shrink-0"
                 >
                   {isUploadingImage ? (
                     <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                   ) : (
                     <Paperclip className="w-4 h-4" />
                   )}
                 </button>

                 <div className="flex-1 bg-surface-container-lowest border border-outline/20 rounded-2xl flex items-center px-4 py-2 group focus-within:ring-2 ring-primary/20 transition-all">
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatMessage}
                      onChange={e => setChatMessage(e.target.value)}
                      onFocus={() => { if (activeTab !== 'chat') setActiveTab('chat'); }}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !chatMessage.startsWith('[IMG]')) {
                          if (activeTab !== 'chat') setActiveTab('chat');
                          onSendMessage();
                        }
                      }}
                      placeholder="Escribe un mensaje..."
                      className="flex-1 bg-transparent text-xs font-bold py-2 outline-none placeholder:text-secondary/30"
                    />
                 </div>
                 <button 
                   onClick={() => {
                     if (activeTab !== 'chat') setActiveTab('chat');
                     onSendMessage();
                   }}
                   disabled={!chatMessage.trim() || isSending || isUploadingImage}
                   className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/30 active:scale-90 transition-all disabled:opacity-30 flex-shrink-0"
                 >
                   <Send className="w-5 h-5" />
                 </button>
              </div>
            )}

            {(!isOnlinePedido || activeTab !== 'chat' || !setChatMessage) && (
              <div className="p-4 sm:p-6 bg-white border-t border-outline/10 rounded-b-[2.5rem] flex-shrink-0 z-20">
                <button 
                  onClick={onClose}
                  className="w-full py-3.5 sm:py-4 rounded-2xl bg-on-surface text-white font-headline font-black text-xs sm:text-sm uppercase tracking-widest shadow-xl active:scale-[0.98] transition-all hover:bg-black text-center"
                >
                  Cerrar Detalle
                </button>
              </div>
            )}

             <AnimatePresence>
               {isEditingPackaging && (
                 <motion.div 
                   initial={{ opacity: 0, y: 50 }}
                   animate={{ opacity: 1, y: 0 }}
                   exit={{ opacity: 0, y: 50 }}
                   className="absolute inset-0 bg-surface-container-lowest z-50 flex flex-col rounded-[2.5rem] overflow-hidden"
                 >
                   <div className="p-5 bg-indigo-50 border-b border-indigo-100 flex justify-between items-center">
                     <div>
                       <h3 className="font-black text-indigo-900 text-lg">Modificar Empaques</h3>
                       <p className="text-xs text-indigo-600">Ajusta los desechables de esta venta</p>
                     </div>
                     <button onClick={() => setIsEditingPackaging(false)} className="p-2 bg-white rounded-full text-indigo-400 hover:text-indigo-600">
                       <X className="w-5 h-5" />
                     </button>
                   </div>
                   
                   <div className="p-4 bg-indigo-50/50 border-b border-indigo-100 flex items-center gap-2">
                     <ShoppingBag className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                     <input
                       type="text"
                       placeholder="Buscar empaques..."
                       value={packagingSearch}
                       onChange={(e) => setPackagingSearch(e.target.value)}
                       className="flex-1 bg-white border border-indigo-100 rounded-xl text-xs px-3 py-2 outline-none focus:border-indigo-300 shadow-sm placeholder:text-slate-400"
                     />
                   </div>
                   
                   <div className="flex-1 overflow-y-auto p-4 space-y-2">
                     {allPackaging
                       .filter(s => s.name.toLowerCase().includes(packagingSearch.toLowerCase()))
                       .map(supply => {
                       const qty = editingPackagingData.find(p => p.supplyId === supply.id)?.quantity || 0;
                       return (
                         <div 
                           key={supply.id} 
                           onClick={() => handleUpdatePackagingQuantity(supply.id, 1)}
                           className={cn(
                             "flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none",
                             qty > 0 
                               ? "bg-indigo-50/60 border-indigo-200 shadow-md" 
                               : "bg-white border-indigo-50/30 opacity-70 hover:opacity-100 shadow-sm"
                           )}
                         >
                           <div>
                             <p className={cn("text-sm font-bold", qty > 0 ? "text-indigo-950" : "text-slate-500")}>{supply.name}</p>
                             <p className="text-[10px] text-indigo-400">{supply.stock} en inventario</p>
                           </div>
                           <div 
                             onClick={(e) => e.stopPropagation()}
                             className="flex items-center gap-3 bg-indigo-50/50 rounded-xl p-1 border border-indigo-100"
                           >
                             <button onClick={() => handleUpdatePackagingQuantity(supply.id, -1)} disabled={qty <= 0} className="w-8 h-8 flex items-center justify-center bg-white rounded-lg shadow-sm text-indigo-600 disabled:opacity-30">
                               <Minus className="w-4 h-4" />
                             </button>
                             <span className="font-black text-indigo-900 w-4 text-center">{qty}</span>
                             <button onClick={() => handleUpdatePackagingQuantity(supply.id, 1)} className="w-8 h-8 flex items-center justify-center bg-indigo-500 rounded-lg shadow-sm text-white">
                               <Plus className="w-4 h-4" />
                             </button>
                           </div>
                         </div>
                       );
                     })}
                   </div>

                   <div className="p-4 border-t border-outline/10 bg-white">
                     <button 
                       onClick={handleSavePackaging}
                       disabled={isSavingPackaging}
                       className="w-full py-4 rounded-2xl bg-indigo-600 text-white font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 disabled:opacity-50"
                     >
                       <Save className="w-4 h-4" />
                       {isSavingPackaging ? 'Guardando...' : 'Guardar Cambios'}
                     </button>
                   </div>
                 </motion.div>
               )}
             </AnimatePresence>

             <AnimatePresence>
                {confirmAction && (
                  <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setConfirmAction(null)}
                      className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm"
                    />
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.9, opacity: 0, y: 20 }}
                      className="relative bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl flex flex-col items-center text-center gap-4 border border-outline/5 z-[260]"
                    >
                      <div className={cn(
                        "w-14 h-14 rounded-2xl flex items-center justify-center",
                        confirmAction === 'edit' ? "bg-primary/10 text-primary" : "bg-red-50 text-red-500"
                      )}>
                        {confirmAction === 'edit' ? <Edit3 className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7" />}
                      </div>
                      
                      <div>
                        <h4 className="font-headline font-black text-lg text-on-surface">
                          {confirmAction === 'edit' ? '¿Deseas editar esta venta?' : '¿Eliminar esta venta?'}
                        </h4>
                        <p className="text-xs text-secondary font-semibold mt-2 leading-relaxed px-2">
                          {confirmAction === 'edit' 
                            ? 'Los productos volverán a la caja para agregar o modificar ítems. Al cobrar, se conservará la fecha y hora original de la venta.'
                            : 'Esta acción no se puede deshacer. Se restaurarán los insumos al inventario y se eliminará el registro monetario definitivamente.'
                          }
                        </p>
                      </div>

                      <div className="flex gap-3 w-full mt-2">
                        <button
                          onClick={() => setConfirmAction(null)}
                          disabled={isDeleting}
                          className="flex-1 h-12 rounded-xl border border-outline/10 text-xs font-bold text-secondary hover:bg-surface-container transition-all"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={confirmAction === 'edit' ? executeEditSale : executeDeleteSale}
                          disabled={isDeleting}
                          className={cn(
                            "flex-1 h-12 rounded-xl text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg transition-all",
                            confirmAction === 'edit' 
                              ? "bg-primary hover:scale-[1.02] shadow-primary/15" 
                              : "bg-red-600 hover:scale-[1.02] shadow-red-600/15"
                          )}
                        >
                          {isDeleting ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          ) : (
                            confirmAction === 'edit' ? 'Sí, Editar' : 'Sí, Eliminar'
                          )}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* Modal para Registrar Abono */}
              <AnimatePresence>
                {showAbonoForm && (
                  <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setShowAbonoForm(false)}
                      className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm"
                    />
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.9, opacity: 0, y: 20 }}
                      className="relative bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl flex flex-col gap-4 border border-outline/5 z-[260]"
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-outline/5">
                        <div className="flex items-center gap-2">
                          <Clock className="w-5 h-5 text-orange-500" />
                          <h3 className="font-headline font-black text-lg text-on-surface">Registrar Abono</h3>
                        </div>
                        <button 
                          onClick={() => setShowAbonoForm(false)} 
                          className="p-1 rounded-full hover:bg-surface-container text-secondary transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <form onSubmit={handleSaveAbono} className="flex flex-col gap-4">
                        <div className="bg-orange-50 rounded-2xl p-4 border border-orange-100 flex flex-col gap-1">
                          <p className="text-[10px] text-orange-600 font-black uppercase tracking-widest">Saldo Pendiente Actual</p>
                          <p className="text-xl font-headline font-black text-orange-950">
                            {formatCurrency(data.total - (data.totalAbonado || 0))}
                          </p>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Fecha del Abono *</label>
                          <input
                            type="date"
                            required
                            value={abonoFecha}
                            onChange={e => setAbonoFecha(e.target.value)}
                            className="w-full bg-surface-container-low border border-outline/10 focus:border-primary focus:ring-1 focus:ring-primary rounded-xl py-2.5 px-4 font-bold text-on-surface outline-none transition-all text-xs"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Monto a Abonar ($) *</label>
                          <input
                            type="number"
                            required
                            min="1"
                            max={data.total - (data.totalAbonado || 0)}
                            value={abonoMonto}
                            onChange={e => setAbonoMonto(e.target.value)}
                            placeholder="Ej. 5000"
                            className="w-full bg-surface-container-low border border-outline/10 focus:border-primary focus:ring-1 focus:ring-primary rounded-xl py-3 px-4 font-bold text-on-surface outline-none transition-all"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Método de Pago *</label>
                          <div className="grid grid-cols-3 gap-2 mt-1">
                            <button
                              type="button"
                              onClick={() => setAbonoMetodo('Efectivo')}
                              className={cn(
                                "py-3 rounded-xl border-2 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all",
                                abonoMetodo === 'Efectivo' 
                                  ? "border-primary bg-primary/5 text-primary" 
                                  : "border-outline/10 text-secondary hover:bg-surface-container"
                              )}
                            >
                              <Banknote className="w-4 h-4" />
                              Efectivo
                            </button>
                            <button
                              type="button"
                              onClick={() => setAbonoMetodo('Transferencia')}
                              className={cn(
                                "py-3 rounded-xl border-2 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all",
                                abonoMetodo === 'Transferencia' 
                                  ? "border-primary bg-primary/5 text-primary" 
                                  : "border-outline/10 text-secondary hover:bg-surface-container"
                              )}
                            >
                              <Smartphone className="w-4 h-4" />
                              Transfer.
                            </button>
                            <button
                              type="button"
                              onClick={() => setAbonoMetodo('Mixto')}
                              className={cn(
                                "py-3 rounded-xl border-2 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all",
                                abonoMetodo === 'Mixto' 
                                  ? "border-primary bg-primary/5 text-primary" 
                                  : "border-outline/10 text-secondary hover:bg-surface-container"
                              )}
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                              Mixto
                            </button>
                          </div>

                          {abonoMetodo === 'Mixto' && (
                            <div className="mt-2 flex flex-col gap-2">
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-black uppercase text-secondary/60">Monto Efectivo</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={splitAbono.efectivo}
                                  onChange={e => setSplitAbono(prev => ({ ...prev, efectivo: e.target.value, transferencia: String(Math.max(0, (Number(abonoMonto) || 0) - (Number(e.target.value) || 0))) }))}
                                  placeholder="0"
                                  className="w-full bg-surface-container-low border border-outline/10 focus:border-primary focus:ring-1 focus:ring-primary rounded-xl py-2.5 px-4 font-bold text-on-surface outline-none transition-all text-sm"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-black uppercase text-secondary/60">Monto Transferencia</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={splitAbono.transferencia}
                                  onChange={e => setSplitAbono(prev => ({ ...prev, transferencia: e.target.value, efectivo: String(Math.max(0, (Number(abonoMonto) || 0) - (Number(e.target.value) || 0))) }))}
                                  placeholder="0"
                                  className="w-full bg-surface-container-low border border-outline/10 focus:border-primary focus:ring-1 focus:ring-primary rounded-xl py-2.5 px-4 font-bold text-on-surface outline-none transition-all text-sm"
                                />
                              </div>
                              {(() => {
                                const ef = Number(splitAbono.efectivo) || 0;
                                const tr = Number(splitAbono.transferencia) || 0;
                                const total = Number(abonoMonto) || 0;
                                const diff = ef + tr - total;
                                if (total > 0 && diff !== 0) {
                                  return (
                                    <p className={cn("text-[10px] font-bold", diff > 0 ? "text-red-500" : "text-amber-500")}>
                                      {diff > 0 ? `Excede por ${formatCurrency(diff)}` : `Faltan ${formatCurrency(-diff)}`}
                                    </p>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 mt-2">
                          <button
                            type="button"
                            disabled={isSavingAbono}
                            onClick={() => setShowAbonoForm(false)}
                            className="py-3.5 px-4 rounded-xl border border-outline/10 text-on-surface font-bold text-xs hover:bg-surface-container-low transition-all disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={isSavingAbono}
                            className="py-3.5 px-4 rounded-xl bg-primary hover:bg-primary/95 text-white font-bold text-xs transition-all flex items-center justify-center disabled:opacity-50"
                          >
                            {isSavingAbono ? 'Registrando...' : 'Registrar'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}

                {/* MODAL EDITAR ABONO */}
                {editingAbono && (
                  <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setEditingAbono(null)}
                      className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm"
                    />
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.9, opacity: 0, y: 20 }}
                      className="relative bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl flex flex-col gap-4 border border-outline/5 z-[260]"
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-outline/5">
                        <div className="flex items-center gap-2">
                          <Edit3 className="w-5 h-5 text-primary" />
                          <h3 className="font-headline font-black text-lg text-on-surface">Editar Abono</h3>
                        </div>
                        <button 
                          onClick={() => setEditingAbono(null)} 
                          className="p-1 rounded-full hover:bg-surface-container text-secondary transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <form onSubmit={handleUpdateAbono} className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Fecha del Abono</label>
                          <input
                            type="date"
                            required
                            value={editAbonoDate}
                            onChange={e => setEditAbonoDate(e.target.value)}
                            className="w-full bg-surface-container-low border border-outline/10 focus:border-primary rounded-xl py-2 px-3 text-xs font-bold text-on-surface outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Monto ($)</label>
                          <input
                            type="number"
                            required
                            min="1"
                            value={editAbonoMonto}
                            onChange={e => setEditAbonoMonto(e.target.value)}
                            className="w-full bg-surface-container-low border border-outline/10 focus:border-primary rounded-xl py-2 px-3 text-xs font-bold text-on-surface outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black uppercase text-secondary tracking-wide">Método de Pago</label>
                          <select
                            value={editAbonoMethod}
                            onChange={e => setEditAbonoMethod(e.target.value as any)}
                            className="w-full bg-surface-container-low border border-outline/10 focus:border-primary rounded-xl py-2 px-3 text-xs font-bold text-on-surface outline-none cursor-pointer"
                          >
                            <option value="Efectivo">Efectivo</option>
                            <option value="Transferencia">Transferencia</option>
                            <option value="Mixto">Mixto</option>
                          </select>
                        </div>

                        <div className="flex gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setEditingAbono(null)}
                            className="flex-1 py-2.5 rounded-xl border border-outline/20 font-bold text-xs text-secondary hover:bg-surface-container"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={isUpdatingAbono}
                            className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary/90 font-black text-xs text-white uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-md shadow-primary/20"
                          >
                            {isUpdatingAbono ? 'Guardando...' : 'Guardar'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}

                {/* MODAL ELIMINAR ABONO */}
                {deletingAbono && (
                  <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setDeletingAbono(null)}
                      className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm"
                    />
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.9, opacity: 0, y: 20 }}
                      className="relative bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl flex flex-col gap-4 border border-outline/5 z-[260]"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                        <Trash2 className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <h3 className="font-headline font-black text-lg text-on-surface">¿Eliminar Abono?</h3>
                        <p className="text-xs text-secondary mt-1">
                          Se eliminará el abono de <strong className="text-on-surface">{formatCurrency(deletingAbono.monto)}</strong> del día <strong className="text-on-surface">{deletingAbono.date || 'registrado'}</strong>.
                        </p>
                        <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl mt-3 border border-amber-200/50">
                          El saldo pendiente aumentará automáticamente y los reportes de ingresos se actualizarán de inmediato.
                        </p>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDeletingAbono(null)}
                          className="flex-1 py-2.5 rounded-xl border border-outline/20 font-bold text-xs text-secondary hover:bg-surface-container cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteAbono}
                          disabled={isDeletingAbono}
                          className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 font-black text-xs text-white uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-md shadow-red-600/20 cursor-pointer"
                        >
                          {isDeletingAbono ? 'Eliminando...' : 'Sí, Eliminar'}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
}

