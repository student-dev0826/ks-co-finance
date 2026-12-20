'use client';

import { useState } from 'react';
import { computeStockSummary, formatPeso, todayISO } from '@/lib/finance';
import { InventoryAudit, LedgerData, StockBatch } from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface StocksViewProps {
  data: LedgerData;
  onAddStock: (entry: Omit<StockBatch, 'id'>) => Promise<void>;
  onDeleteStock: (id: string) => Promise<void>;
  onAddAudit: (entry: Omit<InventoryAudit, 'id'>) => Promise<void>;
  onDeleteAudit: (id: string) => Promise<void>;
}

export function StocksView({
  data,
  onAddStock,
  onDeleteStock,
  onAddAudit,
  onDeleteAudit,
}: StocksViewProps) {
  const { settings, stocks, sales, audits } = data;
  const summary = computeStockSummary(stocks, sales, settings.watch_cost);

  // Add Stock Batch Form (Quantity + Total Cost -> Auto Cost / pc)
  const [batchDate, setBatchDate] = useState(todayISO());
  const [supplier, setSupplier] = useState('');
  const [qty, setQty] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [notes, setNotes] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Sunday Physical Count Form
  const [auditDate, setAuditDate] = useState(todayISO());
  const [actualCounted, setActualCounted] = useState(String(Math.max(0, summary.remainingQty)));
  const [auditNotes, setAuditNotes] = useState('');
  const [savingAudit, setSavingAudit] = useState(false);

  const qtyNum = Math.max(0, parseInt(qty || '0', 10) || 0);
  const totalNum = Math.max(0, parseFloat(totalCost || '0') || 0);
  const unitNum = qtyNum > 0 && totalNum > 0 ? totalNum / qtyNum : 0;

  // Preview of Moving Weighted Average AFTER adding this batch
  const projectedQty = Math.max(0, summary.remainingQty) + qtyNum;
  const projectedVal = Math.max(0, summary.remainingValue) + totalNum;
  const projectedAvg =
    projectedQty > 0 ? Math.round((projectedVal / projectedQty) * 100) / 100 : summary.currentAvgCost;

  async function handleStockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (qtyNum <= 0 || totalNum <= 0) return;
    setSavingStock(true);
    try {
      await onAddStock({
        batch_date: batchDate,
        supplier: supplier.trim() || 'Restock Batch',
        quantity: qtyNum,
        unit_cost: Math.round(unitNum * 100) / 100,
        total_cost: Math.round(totalNum * 100) / 100,
        notes: notes.trim(),
      });
      setSupplier('');
      setQty('');
      setTotalCost('');
      setNotes('');
    } catch {
      // Error banner is displayed by FinanceApp; keep form values so user doesn't retype
    } finally {
      setSavingStock(false);
    }
  }

  const countedNum = Math.max(0, parseInt(actualCounted || '0', 10) || 0);
  const auditVariance = countedNum - summary.remainingQty;
  const auditVarianceCost = auditVariance * summary.currentAvgCost;

  async function handleAuditSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingAudit(true);
    try {
      await onAddAudit({
        audit_date: auditDate,
        expected_stock: summary.remainingQty,
        actual_counted: countedNum,
        unit_cost_snapshot: summary.currentAvgCost,
        notes: auditNotes.trim(),
      });
      setAuditNotes('');
    } finally {
      setSavingAudit(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          Stocks &amp; Average Capital
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          Automatic na kinocompute ang Moving Average Cost ng natitirang relo. Future sales lang ang magbabago—hindi magagalaw ang lumang records.
        </p>
      </div>

      {/* 3 Clean Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="clean-card p-6 bg-[#ECFDF5]/60 border-[#BBF7D0]">
          <div className="text-xs font-semibold text-[#0D7A57]">
            Current Avg Cost / Watch
          </div>
          <div className="text-3xl font-bold text-[#0D7A57] tabular-nums mt-2">
            {formatPeso(summary.currentAvgCost)}
          </div>
          <div className="text-xs text-[#2E6B56] mt-2">
            Ito ang gagamitin sa susunod na Daily Sales
          </div>
        </div>

        <div className="clean-card p-6">
          <div className="text-xs font-medium text-[#5B687C]">
            Remaining Stock on Hand
          </div>
          <div
            className={`text-3xl font-bold tabular-nums mt-2 ${
              summary.remainingQty < 0 ? 'text-[#DC2626]' : 'text-[#13294B]'
            }`}
          >
            {summary.remainingQty.toLocaleString('en-PH')} pcs
          </div>
          <div className="text-xs text-[#5B687C] mt-2 tabular-nums">
            Bought: {summary.totalBoughtQty} | Sold: {summary.totalSoldQty}
          </div>
        </div>

        <div className="clean-card p-6">
          <div className="text-xs font-medium text-[#5B687C]">
            Remaining Stock Value
          </div>
          <div className="text-3xl font-bold text-[#13294B] tabular-nums mt-2">
            {formatPeso(summary.remainingValue)}
          </div>
          <div className="text-xs text-[#5B687C] mt-2">
            Puhunang nakatali pa sa physical stocks
          </div>
        </div>
      </div>

      {/* Add New Stock Batch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleStockSubmit} className="lg:col-span-6 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Add Incoming Stock Batch
          </h2>
          <p className="text-xs text-[#5B687C]">
            Isama sa Total Cost ang shipping fee galing supplier para totoong puhunan per relo.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="st-date"
                type="date"
                required
                value={batchDate}
                onChange={(e) => setBatchDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="st-sup" className="block text-sm font-medium text-[#13294B] mb-1">
                Supplier / Batch Name
              </label>
              <input
                id="st-sup"
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Hal. Supplier A Restock"
                className="field-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="st-qty" className="block text-xs font-medium text-[#13294B] mb-1">
                Quantity (pcs)
              </label>
              <input
                id="st-qty"
                type="number"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="100"
                className="field-input font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="st-total" className="block text-xs font-semibold text-[#13294B] mb-1">
                Total Cost (₱)
              </label>
              <input
                id="st-total"
                type="number"
                min="0.01"
                step="any"
                required
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
                placeholder="9200"
                className="field-input font-semibold tabular-nums"
              />
            </div>
            <div>
              <div className="block text-xs font-semibold text-[#0D7A57] mb-1">
                Cost / pc (Auto)
              </div>
              <div className="min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5]/60 text-sm font-bold text-[#0D7A57] tabular-nums flex items-center">
                {unitNum > 0 ? formatPeso(unitNum) : '₱0.00'}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="st-notes" className="block text-sm font-medium text-[#13294B] mb-1">
              Notes (optional)
            </label>
            <input
              id="st-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hal. Kasama ₱400 Lalamove shipping"
              className="field-input"
            />
          </div>

          {qtyNum > 0 && totalNum > 0 && (
            <div className="bg-[#ECFDF5] border border-[#BBF7D0] rounded-lg px-4 py-3 text-xs text-[#0D7A57] tabular-nums">
              New Avg Cost after adding this batch:{' '}
              <strong>{formatPeso(projectedAvg)}/relo</strong>{' '}
              (from {formatPeso(summary.currentAvgCost)}). Future sales lang ang magbabago!
            </div>
          )}

          <button
            type="submit"
            disabled={savingStock || qtyNum <= 0 || totalNum <= 0}
            className="w-full bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {savingStock ? 'Saving batch...' : 'Add Stock Batch'}
          </button>
        </form>

        {/* Weekly Sunday Physical Count Check */}
        <form onSubmit={handleAuditSubmit} className="lg:col-span-6 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Sunday Physical Stock Count
          </h2>
          <p className="text-xs text-[#5B687C]">
            Bilangin ang aktwal na relo tuwing Linggo at ikumpara sa system stock ({summary.remainingQty} pcs).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="au-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Audit Date
              </label>
              <input
                id="au-date"
                type="date"
                required
                value={auditDate}
                onChange={(e) => setAuditDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="au-cnt" className="block text-sm font-semibold text-[#13294B] mb-1">
                Aktwal na Bilang (pcs)
              </label>
              <input
                id="au-cnt"
                type="number"
                min="0"
                required
                value={actualCounted}
                onChange={(e) => setActualCounted(e.target.value)}
                className="field-input font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="au-notes" className="block text-sm font-medium text-[#13294B] mb-1">
              Notes (optional)
            </label>
            <input
              id="au-notes"
              type="text"
              value={auditNotes}
              onChange={(e) => setAuditNotes(e.target.value)}
              placeholder="Hal. Kumpleto lahat, 0 nawawala"
              className="field-input"
            />
          </div>

          <div
            className={`px-4 py-3 rounded-lg border text-xs font-semibold tabular-nums ${
              auditVariance === 0
                ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0D7A57]'
                : auditVariance < 0
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
            }`}
          >
            {auditVariance === 0
              ? `Tugma! System: ${summary.remainingQty} pcs = Actual: ${countedNum} pcs.`
              : auditVariance < 0
              ? `Kulang ng ${Math.abs(auditVariance)} relo (${formatPeso(auditVarianceCost)} bawas sa puhunan).`
              : `Sobra ng +${auditVariance} relo (${formatPeso(auditVarianceCost)}).`}
          </div>

          <button
            type="submit"
            disabled={savingAudit}
            className="w-full border border-[#13294B] text-[#13294B] hover:bg-[#13294B] hover:text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {savingAudit ? 'Saving count...' : 'Save Sunday Count'}
          </button>
        </form>
      </div>

      {/* Stock Batches History Table */}
      <section className="clean-card p-6">
        <h2 className="text-base font-semibold text-[#13294B] mb-4">
          Stock Batches History ({stocks.length})
        </h2>
        {stocks.length === 0 ? (
          <p className="text-sm text-[#5B687C]">Wala pang naka-log na stock batch.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pr-3 font-medium">Date</th>
                  <th className="py-2.5 px-2 font-medium">Supplier / Notes</th>
                  <th className="py-2.5 px-2 font-medium text-right">Quantity</th>
                  <th className="py-2.5 px-2 font-medium text-right">Cost / pc</th>
                  <th className="py-2.5 px-2 font-medium text-right">Total Cost</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {stocks.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-3 font-medium text-[#13294B]">{b.batch_date}</td>
                    <td className="py-3 px-2">
                      <div className="font-medium text-[#13294B]">{b.supplier}</div>
                      {b.notes && <div className="text-xs text-[#5B687C]">{b.notes}</div>}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#13294B]">
                      {b.quantity} pcs
                    </td>
                    <td className="py-3 px-2 text-right text-[#5B687C]">
                      {formatPeso(b.unit_cost)}
                    </td>
                    <td className="py-3 px-2 text-right font-bold text-[#0D7A57]">
                      {formatPeso(b.total_cost)}
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <ConfirmDeleteButton onConfirm={() => onDeleteStock(b.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#13294B] bg-[#F5F7FA] font-bold text-[#13294B] tabular-nums">
                  <td colSpan={2} className="py-3 px-2 text-xs">TOTAL STOCKS BOUGHT</td>
                  <td className="py-3 px-2 text-right">{summary.totalBoughtQty} pcs</td>
                  <td className="py-3 px-2 text-right">
                    {summary.totalBoughtQty > 0
                      ? formatPeso(summary.totalBoughtCost / summary.totalBoughtQty)
                      : '₱0.00'}
                  </td>
                  <td className="py-3 px-2 text-right text-[#0D7A57]">
                    {formatPeso(summary.totalBoughtCost)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Past Audits (Compact) */}
      {audits.length > 0 && (
        <section className="clean-card p-6">
          <h2 className="text-base font-semibold text-[#13294B] mb-4">
            Past Sunday Counts ({audits.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 px-2 font-medium text-right">Expected</th>
                  <th className="py-2 px-2 font-medium text-right">Actual</th>
                  <th className="py-2 px-2 font-medium text-right">Variance</th>
                  <th className="py-2 px-2 font-medium">Notes</th>
                  <th className="py-2 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {audits.map((a) => {
                  const v = a.actual_counted - a.expected_stock;
                  const vc = v * a.unit_cost_snapshot;
                  return (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 text-[#13294B]">{a.audit_date}</td>
                      <td className="py-2.5 px-2 text-right">{a.expected_stock} pcs</td>
                      <td className="py-2.5 px-2 text-right font-semibold">{a.actual_counted} pcs</td>
                      <td
                        className={`py-2.5 px-2 text-right font-semibold ${
                          v === 0 ? 'text-[#0D7A57]' : v < 0 ? 'text-[#DC2626]' : 'text-[#B45309]'
                        }`}
                      >
                        {v} ({formatPeso(vc)})
                      </td>
                      <td className="py-2.5 px-2 text-xs text-[#5B687C]">{a.notes || '-'}</td>
                      <td className="py-2.5 pl-2 text-right">
                        <ConfirmDeleteButton onConfirm={() => onDeleteAudit(a.id)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
