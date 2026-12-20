'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  Lock,
  Pencil,
  Plus,
  Printer,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  exportBatchToExcel,
  exportSalesLogToExcel,
  printBatchDetails,
  printSalesLog,
} from '@/lib/exportSales';
import {
  computeSaleSplit,
  formatPct,
  formatPeso,
  todayISO,
} from '@/lib/finance';
import {
  BatchSaleItem,
  BusinessSettings,
  DailySale,
  PaymentMethod,
  SaleType,
} from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface NightlyClosingViewProps {
  settings: BusinessSettings;
  sales: DailySale[];
  currentAvgCost: number;
  remainingStock: number;
  onAddSale: (sale: Omit<DailySale, 'id'>) => Promise<void>;
  onUpdateSale: (
    id: string,
    updates: Omit<DailySale, 'id' | 'created_at'>
  ) => Promise<void>;
  onUpdateSaleDate: (id: string, newDate: string) => Promise<void>;
  onToggleTransferred: (id: string, transferred: boolean) => Promise<void>;
  onDeleteSale: (id: string) => Promise<void>;
}

interface DraftSaleItem {
  draftId: string;
  sale_date: string;
  sale_type: SaleType;
  quantity: number;
  total_price: number;
  what_you_earned: number;
  unit_cost_snapshot: number;
  capital: number;
  payment_method: PaymentMethod;
  notes: string;
}

const DRAFT_STORAGE_KEY = 'ks_co_daily_sales_draft_v1';
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'GCash', 'COD', 'Bank'];

function summarizeBatchItems(
  items: BatchSaleItem[],
  saleDate: string,
  transferred: boolean,
  fallbackCost: number,
  customOverrideNote?: string
): Omit<DailySale, 'id' | 'created_at'> {
  const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
  const sumTotalPrice = items.reduce((sum, i) => sum + i.total_price, 0);
  const sumEarned = items.reduce((sum, i) => sum + i.what_you_earned, 0);
  const sumCapital = items.reduce((sum, i) => sum + i.capital, 0);
  const avgUnitSnapshot =
    totalQty > 0
      ? Math.round((sumCapital / totalQty) * 100) / 100
      : fallbackCost;

  const pmTotals: Record<PaymentMethod, number> = {
    Cash: 0,
    GCash: 0,
    COD: 0,
    Bank: 0,
  };
  let onlineQty = 0;
  let wholesaleQty = 0;
  const customNotes: string[] = [];

  for (const i of items) {
    pmTotals[i.payment_method] += i.what_you_earned;
    if (i.sale_type === 'wholesale') wholesaleQty += i.quantity;
    else onlineQty += i.quantity;
    if (i.notes) customNotes.push(i.notes);
  }

  let dominantPm: PaymentMethod = items[0]?.payment_method || 'GCash';
  let highestPmVal = -1;
  for (const pm of PAYMENT_METHODS) {
    if (pmTotals[pm] > highestPmVal) {
      highestPmVal = pmTotals[pm];
      dominantPm = pm;
    }
  }

  const saleTypeResult: SaleType =
    wholesaleQty > 0 && onlineQty === 0 ? 'wholesale' : 'online';

  let finalNotes = customOverrideNote?.trim() || '';
  if (!finalNotes) {
    const pmParts = PAYMENT_METHODS.filter((pm) => pmTotals[pm] > 0).map(
      (pm) => `${pm}: ${formatPeso(pmTotals[pm])}`
    );
    const summaryParts: string[] = [];
    if (items.length > 1) summaryParts.push(`Batch (${items.length} entries)`);
    if (pmParts.length > 1) summaryParts.push(pmParts.join(', '));
    if (customNotes.length > 0) summaryParts.push(customNotes.slice(0, 3).join('; '));
    finalNotes = summaryParts.join(' — ');
  }

  return {
    sale_date: saleDate,
    sale_type: saleTypeResult,
    quantity: totalQty,
    total_price: Math.round(sumTotalPrice * 100) / 100,
    what_you_earned: Math.round(sumEarned * 100) / 100,
    unit_cost_snapshot: avgUnitSnapshot,
    capital: Math.round(sumCapital * 100) / 100,
    payment_method: dominantPm,
    transferred,
    notes: finalNotes,
    batch_items: items.map((i) => ({ ...i, sale_date: saleDate })),
  };
}

export function NightlyClosingView({
  settings,
  sales,
  currentAvgCost,
  remainingStock,
  onAddSale,
  onUpdateSale,
  onUpdateSaleDate,
  onToggleTransferred,
  onDeleteSale,
}: NightlyClosingViewProps) {
  const [sessionDate, setSessionDate] = useState(todayISO());
  const [saleType, setSaleType] = useState<SaleType>('online');

  // Form Inputs
  const qtyInputRef = useRef<HTMLInputElement>(null);
  const [quantity, setQuantity] = useState('');
  const [totalPrice, setTotalPrice] = useState('');
  const [whatYouEarned, setWhatYouEarned] = useState('');
  const [wholesaleUnitPrice, setWholesaleUnitPrice] = useState('99');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [notes, setNotes] = useState('');
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingDraftUnitCost, setEditingDraftUnitCost] = useState<number | null>(null);

  // Draft Staging Table
  const [drafts, setDrafts] = useState<DraftSaleItem[]>([]);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [batchTransferred, setBatchTransferred] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filter table by Session Date
  const [filterDate, setFilterDate] = useState<string>('all');

  // View Modal
  const [viewingSale, setViewingSale] = useState<DailySale | null>(null);

  // Edit Sales Log Modal
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTransferred, setEditTransferred] = useState(false);
  const [editItems, setEditItems] = useState<BatchSaleItem[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftSaleItem[];
        if (Array.isArray(parsed)) setDrafts(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setDraftLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // ignore storage errors
    }
  }, [drafts, draftLoaded]);

  useEffect(() => {
    if (!viewingSale && !editingSaleId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setViewingSale(null);
        setEditingSaleId(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingSale, editingSaleId]);

  const activeUnitCost =
    editingDraftId && editingDraftUnitCost !== null
      ? editingDraftUnitCost
      : currentAvgCost;

  const qtyNum = Math.max(0, parseInt(quantity || '0', 10) || 0);
  const wsPriceNum = Math.max(0, parseFloat(wholesaleUnitPrice || '0') || 0);

  const computedTotalPrice =
    saleType === 'wholesale'
      ? qtyNum * wsPriceNum
      : Math.max(0, parseFloat(totalPrice || '0') || 0);

  const computedEarned =
    saleType === 'wholesale'
      ? computedTotalPrice
      : Math.max(0, parseFloat(whatYouEarned || '0') || 0);

  const lockedCapital = Math.round(qtyNum * activeUnitCost * 100) / 100;

  const formPreview = computeSaleSplit(
    {
      total_price: computedTotalPrice,
      what_you_earned: computedEarned,
      capital: lockedCapital,
    },
    settings
  );

  const canSaveForm =
    qtyNum > 0 &&
    computedTotalPrice > 0 &&
    (saleType === 'wholesale' || computedEarned > 0);

  const draftTotals = useMemo(() => {
    return drafts.reduce(
      (acc, item) => {
        const sp = computeSaleSplit(item, settings);
        acc.qty += item.quantity;
        acc.totalPrice += item.total_price;
        acc.earned += item.what_you_earned;
        acc.fees += sp.fees;
        acc.capital += sp.capital;
        acc.profit += sp.profit;
        return acc;
      },
      { qty: 0, totalPrice: 0, earned: 0, fees: 0, capital: 0, profit: 0 }
    );
  }, [drafts, settings]);

  const slipSource =
    drafts.length > 0 && !editingDraftId
      ? {
          isBatch: true,
          count: drafts.length,
          qty: draftTotals.qty,
          total_price: draftTotals.totalPrice,
          what_you_earned: draftTotals.earned,
          capital: draftTotals.capital,
        }
      : {
          isBatch: false,
          count: 0,
          qty: qtyNum,
          total_price: computedTotalPrice,
          what_you_earned: computedEarned,
          capital: lockedCapital,
        };

  const slip = computeSaleSplit(
    {
      total_price: slipSource.total_price,
      what_you_earned: slipSource.what_you_earned,
      capital: slipSource.capital,
    },
    settings
  );

  function resetForm() {
    setQuantity('');
    setTotalPrice('');
    setWhatYouEarned('');
    setNotes('');
    setEditingDraftId(null);
    setEditingDraftUnitCost(null);
  }

  function handleAddOrUpdateDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!canSaveForm) return;

    const payload: DraftSaleItem = {
      draftId:
        editingDraftId ||
        `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sale_date: sessionDate,
      sale_type: saleType,
      quantity: qtyNum,
      total_price: Math.round(computedTotalPrice * 100) / 100,
      what_you_earned: Math.round(computedEarned * 100) / 100,
      unit_cost_snapshot: activeUnitCost,
      capital: lockedCapital,
      payment_method: paymentMethod,
      notes: notes.trim(),
    };

    if (editingDraftId) {
      setDrafts((prev) =>
        prev.map((d) => (d.draftId === editingDraftId ? payload : d))
      );
    } else {
      setDrafts((prev) => [...prev, payload]);
    }
    resetForm();
    requestAnimationFrame(() => {
      qtyInputRef.current?.focus();
    });
  }

  function handleStartEditDraft(item: DraftSaleItem) {
    setEditingDraftId(item.draftId);
    setEditingDraftUnitCost(item.unit_cost_snapshot);
    setSessionDate(item.sale_date);
    setSaleType(item.sale_type);
    setQuantity(String(item.quantity));
    if (item.sale_type === 'wholesale') {
      const unitP = item.quantity > 0 ? item.total_price / item.quantity : 99;
      setWholesaleUnitPrice(String(Math.round(unitP * 100) / 100));
      setTotalPrice('');
      setWhatYouEarned('');
    } else {
      setTotalPrice(String(item.total_price));
      setWhatYouEarned(String(item.what_you_earned));
    }
    setPaymentMethod(item.payment_method);
    setNotes(item.notes);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleUpdateDraftDate(draftId: string, newDate: string) {
    if (!newDate) return;
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, sale_date: newDate } : d))
    );
  }

  function handleRemoveDraft(draftId: string) {
    if (editingDraftId === draftId) resetForm();
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  }

  async function handleSubmitDraftBatch() {
    if (drafts.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const byDate = new Map<string, DraftSaleItem[]>();
      for (const item of drafts) {
        const list = byDate.get(item.sale_date) || [];
        list.push(item);
        byDate.set(item.sale_date, list);
      }

      for (const [dateKey, items] of byDate.entries()) {
        const batchItems: BatchSaleItem[] = items.map((i) => ({
          sale_date: i.sale_date,
          sale_type: i.sale_type,
          quantity: i.quantity,
          total_price: i.total_price,
          what_you_earned: i.what_you_earned,
          unit_cost_snapshot: i.unit_cost_snapshot,
          capital: i.capital,
          payment_method: i.payment_method,
          notes: i.notes,
        }));

        const consolidated = summarizeBatchItems(
          batchItems,
          dateKey,
          batchTransferred,
          currentAvgCost
        );
        await onAddSale(consolidated);
      }

      setDrafts([]);
      setBatchTransferred(false);
      resetForm();
    } catch {
      // keep drafts intact if DB save fails
    } finally {
      setSubmitting(false);
    }
  }

  // Open Edit Modal for a permanent Sales Log row
  function openEditSaleModal(sale: DailySale) {
    setViewingSale(null);
    setEditingSaleId(sale.id);
    setEditDate(sale.sale_date);
    setEditTransferred(sale.transferred);
    const items: BatchSaleItem[] =
      sale.batch_items && sale.batch_items.length > 0
        ? sale.batch_items.map((i) => ({ ...i }))
        : [
            {
              sale_date: sale.sale_date,
              sale_type: sale.sale_type,
              quantity: sale.quantity,
              total_price: sale.total_price,
              what_you_earned: sale.what_you_earned,
              unit_cost_snapshot: sale.unit_cost_snapshot,
              capital: sale.capital,
              payment_method: sale.payment_method,
              notes: sale.notes,
            },
          ];
    setEditItems(items);
  }

  function updateEditItem(
    index: number,
    patch: Partial<BatchSaleItem>
  ) {
    setEditItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const next = { ...item, ...patch };
        // Auto-sync capital whenever quantity or unit_cost_snapshot changes
        if ('quantity' in patch || 'unit_cost_snapshot' in patch) {
          next.capital =
            Math.round(Math.max(0, next.quantity) * Math.max(0, next.unit_cost_snapshot) * 100) /
            100;
        }
        // For wholesale, earned equals total_price unless manually adjusted later
        if (next.sale_type === 'wholesale' && 'total_price' in patch && !('what_you_earned' in patch)) {
          next.what_you_earned = next.total_price;
        }
        return next;
      })
    );
  }

  function addRowToEditModal() {
    setEditItems((prev) => [
      ...prev,
      {
        sale_date: editDate || todayISO(),
        sale_type: 'online',
        quantity: 1,
        total_price: 0,
        what_you_earned: 0,
        unit_cost_snapshot: currentAvgCost,
        capital: currentAvgCost,
        payment_method: 'COD',
        notes: '',
      },
    ]);
  }

  function removeRowFromEditModal(index: number) {
    setEditItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveEditedSale(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSaleId || editItems.length === 0 || savingEdit) return;
    const validItems = editItems.filter((i) => i.quantity > 0);
    if (validItems.length === 0) return;
    setSavingEdit(true);
    try {
      const updated = summarizeBatchItems(
        validItems,
        editDate,
        editTransferred,
        currentAvgCost
      );
      await onUpdateSale(editingSaleId, updated);
      setEditingSaleId(null);
    } catch {
      // keep modal open on error
    } finally {
      setSavingEdit(false);
    }
  }

  const editPreview = useMemo(() => {
    if (!editingSaleId || editItems.length === 0) return null;
    const qty = editItems.reduce((s, i) => s + (i.quantity || 0), 0);
    const total = editItems.reduce((s, i) => s + (i.total_price || 0), 0);
    const earned = editItems.reduce((s, i) => s + (i.what_you_earned || 0), 0);
    const cap = editItems.reduce((s, i) => s + (i.capital || 0), 0);
    const sp = computeSaleSplit(
      { total_price: total, what_you_earned: earned, capital: cap },
      settings
    );
    return { qty, total, earned, cap, fees: sp.fees, profit: sp.profit };
  }, [editingSaleId, editItems, settings]);

  const uniqueDates = useMemo(() => {
    const set = new Set(sales.map((s) => s.sale_date));
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [sales]);

  const filteredSales = useMemo(() => {
    if (filterDate === 'all') return sales;
    return sales.filter((s) => s.sale_date === filterDate);
  }, [sales, filterDate]);

  const totals = useMemo(() => {
    return filteredSales.reduce(
      (acc, row) => {
        const sp = computeSaleSplit(row, settings);
        acc.qty += row.quantity;
        acc.totalPrice += row.total_price;
        acc.earned += row.what_you_earned;
        acc.fees += sp.fees;
        acc.capital += sp.capital;
        acc.profit += sp.profit;
        acc.acct2 += sp.opexFund;
        acc.acct3 += sp.utangFund + sp.reserveFund + sp.goalFund;
        acc.salary += sp.partner1Salary + sp.partner2Salary;
        return acc;
      },
      {
        qty: 0,
        totalPrice: 0,
        earned: 0,
        fees: 0,
        capital: 0,
        profit: 0,
        acct2: 0,
        acct3: 0,
        salary: 0,
      }
    );
  }, [filteredSales, settings]);

  const liveRemainingStock = remainingStock - draftTotals.qty;

  return (
    <div className="space-y-8">
      {/* Header + Single Top Session Date Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
            Daily Sales
          </h1>
          <p className="text-sm text-[#5B687C] mt-1">
            I-add muna isa-isa sa Draft ang mga orders, i-edit kung may mali, tapos isang click na Submit sa Sales Log!
          </p>
        </div>

        <div className="clean-card px-4 py-3 flex items-center gap-3 shrink-0 bg-white">
          <Calendar className="w-4 h-4 text-[#13294B] shrink-0" />
          <div>
            <label htmlFor="session-date" className="block text-[11px] font-semibold text-[#5B687C]">
              Active Session Date
            </label>
            <input
              id="session-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="text-sm font-bold text-[#13294B] tabular-nums bg-transparent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2-Column Workspace: Input Form + Exact Bank Transfer Slip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddOrUpdateDraft}
          className={`lg:col-span-7 clean-card p-6 space-y-5 ${
            editingDraftId ? 'ring-2 ring-[#4338CA]' : ''
          }`}
        >
          {editingDraftId && (
            <div className="bg-[#EEF2FF] border border-[#C7D2FE] rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-[#312E81]">
              <span className="font-semibold">Editing Draft Entry</span>
              <button
                type="button"
                onClick={resetForm}
                className="font-semibold underline hover:text-[#13294B]"
              >
                Cancel edit
              </button>
            </div>
          )}

          {/* 2-Mode Switch: TikTok/Online vs Wholesale */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F5F7FA] rounded-lg border border-[#E3E8F0]">
            <button
              type="button"
              onClick={() => {
                setSaleType('online');
                if (!editingDraftId) setPaymentMethod('COD');
              }}
              className={`py-2.5 text-sm font-semibold rounded-md transition-colors ${
                saleType === 'online'
                  ? 'bg-white text-[#13294B] shadow-xs border border-[#E3E8F0]'
                  : 'text-[#5B687C] hover:text-[#13294B]'
              }`}
            >
              TikTok / Online
            </button>
            <button
              type="button"
              onClick={() => {
                setSaleType('wholesale');
                if (!editingDraftId) setPaymentMethod('GCash');
              }}
              className={`py-2.5 text-sm font-semibold rounded-md transition-colors ${
                saleType === 'wholesale'
                  ? 'bg-white text-[#13294B] shadow-xs border border-[#E3E8F0]'
                  : 'text-[#5B687C] hover:text-[#13294B]'
              }`}
            >
              Wholesale / Direct
            </button>
          </div>

          {saleType === 'online' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="s-qty" className="block text-sm font-medium text-[#13294B] mb-1">
                    Quantity (pcs)
                  </label>
                  <input
                    ref={qtyInputRef}
                    id="s-qty"
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="0"
                    className="field-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="s-total" className="block text-sm font-medium text-[#13294B] mb-1">
                    Total Price (₱)
                  </label>
                  <input
                    id="s-total"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    placeholder="0.00"
                    className="field-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="s-earned" className="block text-sm font-semibold text-[#0D7A57] mb-1">
                    What You Earned (₱)
                  </label>
                  <input
                    id="s-earned"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={whatYouEarned}
                    onChange={(e) => setWhatYouEarned(e.target.value)}
                    placeholder="TikTok Shop net"
                    className="field-input font-semibold tabular-nums border-[#BBF7D0] bg-[#ECFDF5]/40"
                  />
                </div>
              </div>
              {computedTotalPrice > 0 && (
                <div className="flex items-center justify-between text-xs text-[#5B687C] bg-[#F5F7FA] px-3.5 py-2.5 rounded-lg tabular-nums">
                  <span>Auto Fees (Total Price − What You Earned):</span>
                  <span className="font-bold text-[#B45309]">{formatPeso(formPreview.fees)}</span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ws-qty" className="block text-sm font-medium text-[#13294B] mb-1">
                    Quantity (pcs)
                  </label>
                  <input
                    ref={qtyInputRef}
                    id="ws-qty"
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="0"
                    className="field-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="ws-price" className="block text-sm font-medium text-[#13294B] mb-1">
                    Price per pc (₱ — Free-form)
                  </label>
                  <input
                    id="ws-price"
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={wholesaleUnitPrice}
                    onChange={(e) => setWholesaleUnitPrice(e.target.value)}
                    className="field-input font-semibold tabular-nums"
                  />
                </div>
              </div>
              {qtyNum > 0 && (
                <div className="flex items-center justify-between text-xs text-[#0D7A57] bg-[#ECFDF5]/60 px-3.5 py-2.5 rounded-lg tabular-nums">
                  <span>Direct Wholesale Total (₱0 Platform Fee):</span>
                  <span className="font-bold">{formatPeso(computedTotalPrice)}</span>
                </div>
              )}
            </>
          )}

          {/* Payment Method + Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="s-pm" className="block text-sm font-medium text-[#13294B] mb-1">
                Payment Method
              </label>
              <select
                id="s-pm"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="field-input"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="s-notes" className="block text-sm font-medium text-[#13294B] mb-1">
                Notes (optional)
              </label>
              <input
                id="s-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hal. Buyer name o 12AM order"
                className="field-input"
              />
            </div>
          </div>

          {/* Locked Capital Info Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B687C] border-t border-[#E3E8F0] pt-3 tabular-nums">
            <span>
              Locked Capital rate: <strong className="text-[#13294B]">{formatPeso(activeUnitCost)}/relo</strong>
            </span>
            <span>
              Stock left: <strong>{liveRemainingStock} pcs</strong>
              {draftTotals.qty > 0 ? ` (${draftTotals.qty} in draft)` : ''}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!canSaveForm}
              className={`flex-1 inline-flex items-center justify-center gap-2 text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40 ${
                editingDraftId
                  ? 'bg-[#4338CA] hover:bg-[#3730A3]'
                  : 'bg-[#13294B] hover:bg-[#1E3B68]'
              }`}
            >
              {editingDraftId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingDraftId
                ? `Update Draft (${sessionDate})`
                : `Save Sale to Draft (${sessionDate})`}
            </button>
            {editingDraftId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-3 rounded-lg border border-[#CFD8E3] text-sm font-medium text-[#5B687C] hover:text-[#13294B]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Live Transfer Slip */}
        <aside className="lg:col-span-5 clean-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#13294B]">
              {slipSource.isBatch ? 'Draft Batch Hatian' : 'Auto Computation & Hatian'}
            </h2>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                slipSource.isBatch
                  ? 'bg-[#EEF2FF] text-[#4338CA]'
                  : 'bg-[#F5F7FA] text-[#5B687C]'
              }`}
            >
              {slipSource.isBatch
                ? `${slipSource.count} orders · ${slipSource.qty} pcs`
                : `${slipSource.qty} pcs`}
            </span>
          </div>

          <div className="text-sm space-y-1.5 border-b border-[#E3E8F0] pb-3.5 tabular-nums">
            <div className="flex justify-between text-[#5B687C]">
              <span>Total Price</span>
              <span className="font-medium text-[#13294B]">{formatPeso(slipSource.total_price)}</span>
            </div>
            <div className="flex justify-between text-[#5B687C]">
              <span>Fees (Auto)</span>
              <span className="text-[#B45309]">-{formatPeso(slip.fees)}</span>
            </div>
            <div className="flex justify-between text-[#5B687C]">
              <span>What You Earned</span>
              <span className="font-semibold text-[#13294B]">{formatPeso(slipSource.what_you_earned)}</span>
            </div>
            <div className="flex justify-between text-[#5B687C]">
              <span>Capital (Locked)</span>
              <span className="font-semibold text-[#0D7A57]">-{formatPeso(slip.capital)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#EEF2F6]">
              <span className="font-semibold text-[#13294B]">Net Profit</span>
              <span
                className={`font-bold ${
                  slip.profit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                }`}
              >
                {formatPeso(slip.profit)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0D7A57] flex items-center gap-1 truncate">
                  <Lock className="w-3 h-3 shrink-0" />
                  {settings.bank_1_name}
                </div>
                <div className="text-[11px] text-[#2E6B56]">100% Capital (Puhunan)</div>
              </div>
              <span className="text-base font-bold text-[#0D7A57] tabular-nums shrink-0">
                {formatPeso(slip.capital)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E3E8F0] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#13294B] truncate">
                  {settings.bank_2_name}
                </div>
                <div className="text-[11px] text-[#5B687C]">
                  OPEX ({formatPct(settings.opex_pct)})
                </div>
              </div>
              <span className="text-base font-bold text-[#13294B] tabular-nums shrink-0">
                {formatPeso(slip.opexFund)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#B45309] truncate">
                  {settings.bank_3_name}
                </span>
                <span className="text-base font-bold text-[#B45309] tabular-nums shrink-0">
                  {formatPeso(slip.utangFund + slip.reserveFund + slip.goalFund)}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-[#7C4A15] tabular-nums">
                <span>Utang ({formatPct(settings.utang_pct)})</span>
                <span>{formatPeso(slip.utangFund)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#0D7A57] tabular-nums">
                <span>Reserve ({formatPct(settings.reserve_pct)})</span>
                <span>{formatPeso(slip.reserveFund)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#4338CA] tabular-nums">
                <span>{settings.savings_goal_name} ({formatPct(settings.goal_pct)})</span>
                <span>{formatPeso(slip.goalFund)}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EEF2FF]/70 border border-[#C7D2FE] flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#4338CA]">
                  Kinsenas Sahod ({formatPct(settings.salary_pct)})
                </div>
                <div className="text-[11px] text-[#4338CA]/80 tabular-nums">
                  {formatPeso(slip.partner1Salary)} each partner (15 &amp; 30)
                </div>
              </div>
              <span className="text-base font-bold text-[#4338CA] tabular-nums shrink-0">
                {formatPeso(slip.partner1Salary + slip.partner2Salary)}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* DRAFT STAGING TABLE */}
      {drafts.length > 0 && (
        <section className="clean-card p-6 border-2 border-[#4338CA]/40 bg-[#EEF2FF]/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#13294B]">
                Draft Sales ({drafts.length} {drafts.length === 1 ? 'order' : 'orders'} ready to submit)
              </h2>
              <p className="text-xs text-[#5B687C] mt-0.5">
                I-review o i-edit muna ang mga entries dito bago pindutin ang <strong>Submit to Sales Log</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDrafts([]);
                resetForm();
              }}
              className="text-xs font-medium text-[#DC2626] hover:underline self-start sm:self-center"
            >
              Clear all drafts
            </button>
          </div>

          <div className="overflow-x-auto bg-white rounded-xl border border-[#E3E8F0]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pl-3 pr-2 font-medium">Date (Editable)</th>
                  <th className="py-2.5 px-2 font-medium">Mode / Pay</th>
                  <th className="py-2.5 px-2 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-2 font-medium text-right">Total Price</th>
                  <th className="py-2.5 px-2 font-medium text-right">Earned</th>
                  <th className="py-2.5 px-2 font-medium text-right">Fees</th>
                  <th className="py-2.5 px-2 font-medium text-right">Capital</th>
                  <th className="py-2.5 px-2 font-medium text-right">Profit</th>
                  <th className="py-2.5 pl-2 pr-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {drafts.map((item) => {
                  const sp = computeSaleSplit(item, settings);
                  const isEditing = editingDraftId === item.draftId;
                  return (
                    <tr
                      key={item.draftId}
                      className={isEditing ? 'bg-[#EEF2FF]/60' : ''}
                    >
                      <td className="py-2.5 pl-3 pr-2">
                        <input
                          type="date"
                          aria-label="Edit draft row date"
                          value={item.sale_date}
                          onChange={(e) => handleUpdateDraftDate(item.draftId, e.target.value)}
                          className="text-xs font-semibold text-[#13294B] bg-white border border-[#CFD8E3] hover:border-[#13294B] focus:border-[#13294B] rounded-lg px-2.5 py-1.5 min-h-[36px] tabular-nums"
                        />
                        {item.notes && (
                          <div className="text-[11px] text-[#5B687C] mt-0.5 max-w-[160px] truncate">
                            {item.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-xs">
                        <div className="font-medium text-[#13294B]">
                          {item.sale_type === 'wholesale' ? 'Wholesale' : 'Online'}
                        </div>
                        <div className="text-[#5B687C]">{item.payment_method}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#13294B]">
                        {formatPeso(item.total_price)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                        {formatPeso(item.what_you_earned)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#B45309]">
                        {formatPeso(sp.fees)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <div className="font-semibold text-[#0D7A57]">{formatPeso(sp.capital)}</div>
                        <div className="text-[10px] text-[#5B687C]">@ ₱{item.unit_cost_snapshot}</div>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-bold ${
                          sp.profit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatPeso(sp.profit)}
                      </td>
                      <td className="py-2.5 pl-2 pr-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEditDraft(item)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#CFD8E3] bg-white hover:border-[#4338CA] text-[#13294B]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraft(item.draftId)}
                            aria-label="Remove from draft"
                            className="p-2 text-[#8C98A9] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#4338CA] bg-[#EEF2FF]/60 font-bold text-[#13294B] tabular-nums">
                  <td colSpan={2} className="py-3 pl-3 pr-2 text-xs text-[#4338CA]">
                    DRAFT TOTAL ({drafts.length} {drafts.length === 1 ? 'order' : 'orders'})
                  </td>
                  <td className="py-3 px-2 text-right">{draftTotals.qty}</td>
                  <td className="py-3 px-2 text-right">{formatPeso(draftTotals.totalPrice)}</td>
                  <td className="py-3 px-2 text-right">{formatPeso(draftTotals.earned)}</td>
                  <td className="py-3 px-2 text-right text-[#B45309]">{formatPeso(draftTotals.fees)}</td>
                  <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(draftTotals.capital)}</td>
                  <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(draftTotals.profit)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <label className="flex items-center gap-2.5 text-sm text-[#13294B] cursor-pointer">
              <input
                type="checkbox"
                checked={batchTransferred}
                onChange={(e) => setBatchTransferred(e.target.checked)}
                className="w-4 h-4 accent-[#0D7A57]"
              />
              Nailipat ko na ang kabuuang distribution ng batch na ito sa 3 bank accounts
            </label>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitDraftBatch}
              className="inline-flex items-center justify-center gap-2 bg-[#0D7A57] hover:bg-[#096044] text-white text-sm font-semibold px-6 py-3 rounded-lg min-h-[46px] transition-colors disabled:opacity-40 shrink-0"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit to Sales Log'}
            </button>
          </div>
        </section>
      )}

      {/* Permanent Sales Log Table */}
      <section className="clean-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#13294B]">
              Sales Log ({filteredSales.length})
            </h2>
            <p className="text-xs text-[#5B687C]">
              I-click ang <strong>View</strong> para makita ang batch entries, o <strong>Edit</strong> para baguhin ang detalye.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="filter-date" className="text-xs font-medium text-[#5B687C]">
              Filter:
            </label>
            <select
              id="filter-date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="text-xs font-semibold text-[#13294B] bg-[#F5F7FA] border border-[#CFD8E3] rounded-lg px-3 py-2"
            >
              <option value="all">All Dates ({sales.length})</option>
              {uniqueDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {filteredSales.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    exportSalesLogToExcel(
                      filteredSales,
                      settings,
                      filterDate === 'all' ? 'All_Dates' : filterDate
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0D7A57] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printSalesLog(
                      filteredSales,
                      settings,
                      filterDate === 'all' ? 'All Dates' : filterDate
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-[#CFD8E3] bg-white hover:border-[#13294B] text-[#13294B] transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {filterDate !== 'all' && filteredSales.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F5F7FA] border border-[#E3E8F0] rounded-xl p-4 text-xs tabular-nums">
            <div>
              <div className="text-[#5B687C]">Acct 1 Puhunan</div>
              <div className="text-sm font-bold text-[#0D7A57] mt-0.5">{formatPeso(totals.capital)}</div>
            </div>
            <div>
              <div className="text-[#5B687C]">Acct 2 OPEX</div>
              <div className="text-sm font-bold text-[#13294B] mt-0.5">{formatPeso(totals.acct2)}</div>
            </div>
            <div>
              <div className="text-[#5B687C]">Acct 3 (Utang+Res+500K)</div>
              <div className="text-sm font-bold text-[#B45309] mt-0.5">{formatPeso(totals.acct3)}</div>
            </div>
            <div>
              <div className="text-[#5B687C]">Kinsenas Pool</div>
              <div className="text-sm font-bold text-[#4338CA] mt-0.5">{formatPeso(totals.salary)}</div>
            </div>
          </div>
        )}

        {filteredSales.length === 0 ? (
          <p className="text-sm text-[#5B687C]">Wala pang naka-submit na sales log.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pr-3 font-medium">Date (Editable)</th>
                  <th className="py-2.5 px-2 font-medium">Mode / Pay</th>
                  <th className="py-2.5 px-2 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-2 font-medium text-right">Total Price</th>
                  <th className="py-2.5 px-2 font-medium text-right">Earned</th>
                  <th className="py-2.5 px-2 font-medium text-right">Fees</th>
                  <th className="py-2.5 px-2 font-medium text-right">Capital</th>
                  <th className="py-2.5 px-2 font-medium text-right">Profit</th>
                  <th className="py-2.5 px-2 font-medium text-center">Bank</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {filteredSales.map((sale) => {
                  const sp = computeSaleSplit(sale, settings);
                  return (
                    <tr key={sale.id}>
                      <td className="py-2.5 pr-3">
                        <input
                          type="date"
                          aria-label={`Change date for sale ${sale.id}`}
                          value={sale.sale_date}
                          onChange={(e) => {
                            if (e.target.value) onUpdateSaleDate(sale.id, e.target.value);
                          }}
                          className="text-xs font-semibold text-[#13294B] bg-white border border-[#CFD8E3] hover:border-[#13294B] focus:border-[#13294B] rounded-lg px-2.5 py-1.5 min-h-[36px] tabular-nums"
                        />
                        {sale.notes && (
                          <div className="text-[11px] text-[#5B687C] mt-0.5 max-w-[180px] truncate">
                            {sale.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-xs">
                        <div className="font-medium text-[#13294B]">
                          {sale.sale_type === 'wholesale' ? 'Wholesale' : 'Online'}
                        </div>
                        <div className="text-[#5B687C]">{sale.payment_method}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                        {sale.quantity}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#13294B]">
                        {formatPeso(sale.total_price)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                        {formatPeso(sale.what_you_earned)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#B45309]">
                        {formatPeso(sp.fees)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <div className="font-semibold text-[#0D7A57]">{formatPeso(sp.capital)}</div>
                        <div className="text-[10px] text-[#5B687C]">@ ₱{sale.unit_cost_snapshot}</div>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-bold ${
                          sp.profit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatPeso(sp.profit)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleTransferred(sale.id, !sale.transferred)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            sale.transferred
                              ? 'bg-[#ECFDF5] text-[#0D7A57] border-[#BBF7D0]'
                              : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {sale.transferred ? 'Done' : 'Pending'}
                        </button>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingSale(sale)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#CFD8E3] bg-[#F5F7FA] hover:border-[#13294B] text-[#13294B]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {sale.batch_items && sale.batch_items.length > 0
                              ? `(${sale.batch_items.length})`
                              : 'View'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditSaleModal(sale)}
                            aria-label="Edit sales log entry"
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#CFD8E3] bg-white hover:border-[#4338CA] text-[#13294B]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <ConfirmDeleteButton onConfirm={() => onDeleteSale(sale.id)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#13294B] bg-[#F5F7FA] font-bold text-[#13294B] tabular-nums">
                  <td colSpan={2} className="py-3 px-2 text-xs">
                    TOTAL ({filterDate === 'all' ? 'All Dates' : filterDate})
                  </td>
                  <td className="py-3 px-2 text-right">{totals.qty}</td>
                  <td className="py-3 px-2 text-right">{formatPeso(totals.totalPrice)}</td>
                  <td className="py-3 px-2 text-right">{formatPeso(totals.earned)}</td>
                  <td className="py-3 px-2 text-right text-[#B45309]">{formatPeso(totals.fees)}</td>
                  <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(totals.capital)}</td>
                  <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(totals.profit)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* POP-UP MODAL: View Batch Details */}
      {viewingSale && (() => {
        const modalSplit = computeSaleSplit(viewingSale, settings);
        const modalItems: BatchSaleItem[] =
          viewingSale.batch_items && viewingSale.batch_items.length > 0
            ? viewingSale.batch_items
            : [
                {
                  sale_date: viewingSale.sale_date,
                  sale_type: viewingSale.sale_type,
                  quantity: viewingSale.quantity,
                  total_price: viewingSale.total_price,
                  what_you_earned: viewingSale.what_you_earned,
                  unit_cost_snapshot: viewingSale.unit_cost_snapshot,
                  capital: viewingSale.capital,
                  payment_method: viewingSale.payment_method,
                  notes: viewingSale.notes,
                },
              ];

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sales batch details"
            onClick={() => setViewingSale(null)}
            className="fixed inset-0 z-50 bg-[#13294B]/45 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] bg-white border border-[#E3E8F0] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="px-6 py-4 bg-[#13294B] text-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <h3 className="text-base font-bold">Sales Batch Details</h3>
                    <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                      {modalItems.length} {modalItems.length === 1 ? 'entry' : 'entries'} · {viewingSale.quantity} pcs · Net Profit {formatPeso(modalSplit.profit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 border border-white/20 rounded-lg px-2.5 py-1.5">
                    <label htmlFor="modal-sale-date" className="text-[11px] text-slate-200 font-medium">
                      Date:
                    </label>
                    <input
                      id="modal-sale-date"
                      type="date"
                      value={viewingSale.sale_date}
                      onChange={async (e) => {
                        const newDate = e.target.value;
                        if (!newDate) return;
                        setViewingSale((prev) => (prev ? { ...prev, sale_date: newDate } : null));
                        await onUpdateSaleDate(viewingSale.id, newDate);
                      }}
                      className="text-xs font-bold text-white bg-transparent focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingSale(null)}
                  aria-label="Close modal"
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                  <div className="bg-[#ECFDF5] border border-[#BBF7D0] rounded-xl p-3">
                    <div className="text-[#0D7A57] font-semibold truncate">{settings.bank_1_name}</div>
                    <div className="text-base font-bold text-[#0D7A57] mt-1">
                      {formatPeso(modalSplit.capital)}
                    </div>
                  </div>
                  <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-xl p-3">
                    <div className="text-[#13294B] font-semibold truncate">{settings.bank_2_name}</div>
                    <div className="text-base font-bold text-[#13294B] mt-1">
                      {formatPeso(modalSplit.opexFund)}
                    </div>
                  </div>
                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3 space-y-0.5">
                    <div className="text-[#B45309] font-semibold truncate">{settings.bank_3_name}</div>
                    <div className="text-base font-bold text-[#B45309]">
                      {formatPeso(modalSplit.utangFund + modalSplit.reserveFund + modalSplit.goalFund)}
                    </div>
                    <div className="text-[10px] text-[#7C4A15]">
                      Utang {formatPeso(modalSplit.utangFund)} · Res {formatPeso(modalSplit.reserveFund)} · 500K {formatPeso(modalSplit.goalFund)}
                    </div>
                  </div>
                  <div className="bg-[#EEF2FF] border border-[#C7D2FE] rounded-xl p-3 space-y-0.5">
                    <div className="text-[#4338CA] font-semibold">Kinsenas Pool</div>
                    <div className="text-base font-bold text-[#4338CA]">
                      {formatPeso(modalSplit.partner1Salary + modalSplit.partner2Salary)}
                    </div>
                    <div className="text-[10px] text-[#4338CA]/80">
                      {formatPeso(modalSplit.partner1Salary)} each partner
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-[#E3E8F0] rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F5F7FA] border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                        <th className="py-2.5 pl-4 pr-2 font-medium">#</th>
                        <th className="py-2.5 px-2 font-medium">Mode / Payment</th>
                        <th className="py-2.5 px-2 font-medium text-right">Qty</th>
                        <th className="py-2.5 px-2 font-medium text-right">Total Price</th>
                        <th className="py-2.5 px-2 font-medium text-right">Earned</th>
                        <th className="py-2.5 px-2 font-medium text-right">Fees</th>
                        <th className="py-2.5 px-2 font-medium text-right">Capital</th>
                        <th className="py-2.5 px-2 font-medium text-right">Profit</th>
                        <th className="py-2.5 pl-2 pr-4 font-medium">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                      {modalItems.map((it, idx) => {
                        const sp = computeSaleSplit(it, settings);
                        return (
                          <tr key={idx}>
                            <td className="py-2.5 pl-4 pr-2 text-xs text-[#5B687C]">{idx + 1}</td>
                            <td className="py-2.5 px-2 text-xs">
                              <div className="font-semibold text-[#13294B]">
                                {it.sale_type === 'wholesale' ? 'Wholesale' : 'Online'}
                              </div>
                              <div className="text-[#5B687C]">{it.payment_method}</div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                              {it.quantity}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[#13294B]">
                              {formatPeso(it.total_price)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-medium text-[#13294B]">
                              {formatPeso(it.what_you_earned)}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[#B45309]">
                              {formatPeso(sp.fees)}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[#0D7A57] font-medium">
                              {formatPeso(sp.capital)}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-bold ${
                                sp.profit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                              }`}
                            >
                              {formatPeso(sp.profit)}
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-xs text-[#5B687C]">
                              {it.notes || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#13294B] bg-[#F5F7FA] font-bold text-[#13294B] tabular-nums">
                        <td colSpan={2} className="py-3 pl-4 pr-2 text-xs">BATCH TOTAL</td>
                        <td className="py-3 px-2 text-right">{viewingSale.quantity}</td>
                        <td className="py-3 px-2 text-right">{formatPeso(viewingSale.total_price)}</td>
                        <td className="py-3 px-2 text-right">{formatPeso(viewingSale.what_you_earned)}</td>
                        <td className="py-3 px-2 text-right text-[#B45309]">{formatPeso(modalSplit.fees)}</td>
                        <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(modalSplit.capital)}</td>
                        <td className="py-3 px-2 text-right text-[#0D7A57]">{formatPeso(modalSplit.profit)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#E3E8F0] bg-[#F5F7FA] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditSaleModal(viewingSale)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border border-[#13294B] text-[#13294B] hover:bg-[#13294B] hover:text-white transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => exportBatchToExcel(viewingSale, modalItems, settings)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0D7A57] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => printBatchDetails(viewingSale, modalItems, settings)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border border-[#CFD8E3] bg-white hover:border-[#13294B] text-[#13294B] transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingSale(null)}
                  className="bg-[#13294B] hover:bg-[#1E3B68] text-white text-xs font-semibold px-5 py-2 rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* POP-UP MODAL: Edit Sales Log & Batch Items */}
      {editingSaleId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit sales log entry"
          onClick={() => setEditingSaleId(null)}
          className="fixed inset-0 z-50 bg-[#13294B]/45 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEditedSale}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[90vh] bg-white border border-[#E3E8F0] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 bg-[#4338CA] text-white flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold">Edit Sales Log</h3>
                <p className="text-xs text-indigo-100 mt-0.5">
                  I-edit ang date, quantity, presyo, earned, o individual items. Kusang mag-a-update ang totals at bank balances.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSaleId(null)}
                aria-label="Close edit modal"
                className="p-2 rounded-lg text-indigo-100 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Top Date & Transferred Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F5F7FA] border border-[#E3E8F0] rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <label htmlFor="edit-log-date" className="text-xs font-semibold text-[#13294B]">
                    Session Date:
                  </label>
                  <input
                    id="edit-log-date"
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="text-sm font-bold text-[#13294B] bg-white border border-[#CFD8E3] rounded-lg px-3 py-1.5 tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-[#13294B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editTransferred}
                    onChange={(e) => setEditTransferred(e.target.checked)}
                    className="w-4 h-4 accent-[#0D7A57]"
                  />
                  Nailipat na sa 3 bank accounts
                </label>
              </div>

              {/* Editable Batch Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#13294B]">
                    Order Items ({editItems.length})
                  </h4>
                  <button
                    type="button"
                    onClick={addRowToEditModal}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] bg-[#EEF2FF] hover:bg-[#E0E7FF] px-3 py-1.5 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>

                {editItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-[#E3E8F0] bg-white space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#5B687C]">Order #{idx + 1}</span>
                      {editItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRowFromEditModal(idx)}
                          className="text-xs font-medium text-[#DC2626] hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-[#5B687C] mb-1">Mode</label>
                        <select
                          value={it.sale_type}
                          onChange={(e) =>
                            updateEditItem(idx, { sale_type: e.target.value as SaleType })
                          }
                          className="field-input text-xs min-h-[38px] py-1.5"
                        >
                          <option value="online">Online</option>
                          <option value="wholesale">Wholesale</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5B687C] mb-1">Payment</label>
                        <select
                          value={it.payment_method}
                          onChange={(e) =>
                            updateEditItem(idx, {
                              payment_method: e.target.value as PaymentMethod,
                            })
                          }
                          className="field-input text-xs min-h-[38px] py-1.5"
                        >
                          {PAYMENT_METHODS.map((pm) => (
                            <option key={pm} value={pm}>
                              {pm}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5B687C] mb-1">Qty</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={it.quantity}
                          onChange={(e) =>
                            updateEditItem(idx, {
                              quantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                            })
                          }
                          className="field-input text-xs font-semibold min-h-[38px] py-1.5 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5B687C] mb-1">Total Price (₱)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={it.total_price}
                          onChange={(e) =>
                            updateEditItem(idx, {
                              total_price: Math.max(0, parseFloat(e.target.value || '0') || 0),
                            })
                          }
                          className="field-input text-xs font-semibold min-h-[38px] py-1.5 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#0D7A57] font-semibold mb-1">
                          Earned (₱)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={it.what_you_earned}
                          onChange={(e) =>
                            updateEditItem(idx, {
                              what_you_earned: Math.max(0, parseFloat(e.target.value || '0') || 0),
                            })
                          }
                          className="field-input text-xs font-semibold min-h-[38px] py-1.5 tabular-nums border-[#BBF7D0]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5B687C] mb-1">Cost/pc (₱)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={it.unit_cost_snapshot}
                          onChange={(e) =>
                            updateEditItem(idx, {
                              unit_cost_snapshot: Math.max(
                                0,
                                parseFloat(e.target.value || '0') || 0
                              ),
                            })
                          }
                          className="field-input text-xs font-semibold min-h-[38px] py-1.5 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="text"
                        value={it.notes}
                        onChange={(e) => updateEditItem(idx, { notes: e.target.value })}
                        placeholder="Notes (optional)"
                        className="field-input text-xs min-h-[36px] py-1.5 flex-1"
                      />
                      <div className="text-xs text-[#5B687C] tabular-nums shrink-0">
                        Capital: <strong className="text-[#0D7A57]">{formatPeso(it.capital)}</strong> | Profit:{' '}
                        <strong className="text-[#0D7A57]">
                          {formatPeso(it.what_you_earned - it.capital)}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Updated Totals */}
              {editPreview && (
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-[#F5F7FA] border border-[#E3E8F0] rounded-xl p-4 text-xs tabular-nums">
                  <div>
                    <div className="text-[#5B687C]">Total Qty</div>
                    <div className="font-bold text-[#13294B] mt-0.5">{editPreview.qty} pcs</div>
                  </div>
                  <div>
                    <div className="text-[#5B687C]">Total Price</div>
                    <div className="font-bold text-[#13294B] mt-0.5">{formatPeso(editPreview.total)}</div>
                  </div>
                  <div>
                    <div className="text-[#5B687C]">Earned</div>
                    <div className="font-bold text-[#13294B] mt-0.5">{formatPeso(editPreview.earned)}</div>
                  </div>
                  <div>
                    <div className="text-[#5B687C]">Fees</div>
                    <div className="font-bold text-[#B45309] mt-0.5">{formatPeso(editPreview.fees)}</div>
                  </div>
                  <div>
                    <div className="text-[#5B687C]">Capital</div>
                    <div className="font-bold text-[#0D7A57] mt-0.5">{formatPeso(editPreview.cap)}</div>
                  </div>
                  <div>
                    <div className="text-[#5B687C]">Net Profit</div>
                    <div className="font-bold text-[#0D7A57] mt-0.5">{formatPeso(editPreview.profit)}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#E3E8F0] bg-[#F5F7FA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSaleId(null)}
                className="px-4 py-2.5 rounded-lg border border-[#CFD8E3] bg-white text-xs font-medium text-[#5B687C]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-semibold px-5 py-2.5 rounded-lg disabled:opacity-40"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
