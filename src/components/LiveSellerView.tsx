'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  computeDashboardSummary,
  computeShiftMetrics,
  formatPct,
  formatPeso,
  todayISO,
} from '@/lib/finance';
import { LedgerData, LiveSellerShift } from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface LiveSellerViewProps {
  data: LedgerData;
  onAddShift: (entry: Omit<LiveSellerShift, 'id'>) => Promise<void>;
  onTogglePaid: (id: string, status: 'pending' | 'paid') => Promise<void>;
  onDeleteShift: (id: string) => Promise<void>;
}

export function LiveSellerView({
  data,
  onAddShift,
  onTogglePaid,
  onDeleteShift,
}: LiveSellerViewProps) {
  const { settings, shifts } = data;
  const summary = computeDashboardSummary(data);
  const currentAvgCost = summary.stockSummary.currentAvgCost;

  const [shiftDate, setShiftDate] = useState(todayISO());
  const [sellerName, setSellerName] = useState('Live Seller 1');
  const [hoursLive, setHoursLive] = useState('4');
  const [checkedOut, setCheckedOut] = useState('0');
  const [delivered, setDelivered] = useState('0');
  const [rts, setRts] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const draft: LiveSellerShift = {
    id: 'draft',
    shift_date: shiftDate,
    seller_name: sellerName,
    hours_live: Math.max(0, parseFloat(hoursLive || '0') || 0),
    checked_out_qty: Math.max(0, parseInt(checkedOut || '0', 10) || 0),
    delivered_qty: Math.max(0, parseInt(delivered || '0', 10) || 0),
    rts_qty: Math.max(0, parseInt(rts || '0', 10) || 0),
    payout_status: 'pending',
    notes,
  };
  const preview = computeShiftMetrics(draft, settings, currentAvgCost);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sellerName.trim() || draft.hours_live <= 0) return;
    setSaving(true);
    try {
      await onAddShift({
        shift_date: shiftDate,
        seller_name: sellerName.trim(),
        hours_live: draft.hours_live,
        checked_out_qty: draft.checked_out_qty,
        delivered_qty: draft.delivered_qty,
        rts_qty: draft.rts_qty,
        payout_status: 'pending',
        notes: notes.trim(),
      });
      setCheckedOut('0');
      setDelivered('0');
      setRts('0');
      setNotes('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          Live Seller Payroll &amp; Tracker
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          Hiwalay sa OPEX expenses. {formatPeso(settings.live_seller_base_pay)}/shift (4–5 hrs) + {formatPeso(settings.live_seller_commission)} commission sa Delivered orders lang. Pag minarkahang Paid, automatic nang bawas sa Account 2!
        </p>
      </div>

      {/* 4 Clean Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="clean-card p-5">
          <div className="text-xs font-medium text-[#5B687C]">Total Delivered</div>
          <div className="text-2xl font-bold text-[#13294B] tabular-nums mt-2">
            {summary.totalDeliveredShifts} pcs
          </div>
          <div className="text-xs text-[#5B687C] mt-1">
            {shifts.length} logged shift{shifts.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="clean-card p-5">
          <div className="text-xs font-medium text-[#5B687C]">Total Paid Payroll</div>
          <div className="text-2xl font-bold text-[#13294B] tabular-nums mt-2">
            {formatPeso(summary.paidLiveSellerPay)}
          </div>
          <div className="text-xs text-[#5B687C] mt-1">Nabawas sa Account 2</div>
        </div>
        <div className="clean-card p-5 bg-[#FFFBEB]/60 border-[#FDE68A]">
          <div className="text-xs font-medium text-[#B45309]">Pending Payout</div>
          <div className="text-2xl font-bold text-[#B45309] tabular-nums mt-2">
            {formatPeso(summary.pendingLiveSellerPay)}
          </div>
          <div className="text-xs text-[#7C4A15] mt-1">Hindi pa nababayaran</div>
        </div>
        <div className="clean-card p-5 bg-[#ECFDF5]/60 border-[#BBF7D0]">
          <div className="text-xs font-medium text-[#0D7A57]">Est. Net Profit</div>
          <div
            className={`text-2xl font-bold tabular-nums mt-2 ${
              summary.totalLiveSellerProfit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
            }`}
          >
            {formatPeso(summary.totalLiveSellerProfit)}
          </div>
          <div className="text-xs text-[#2E6B56] mt-1">Kita after fees &amp; sahod</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">Log Live Shift</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ls-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="ls-date"
                type="date"
                required
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ls-name" className="block text-sm font-medium text-[#13294B] mb-1">
                Seller Name
              </label>
              <input
                id="ls-name"
                type="text"
                required
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="ls-hrs" className="block text-sm font-medium text-[#13294B] mb-1">
                Hours Live
              </label>
              <input
                id="ls-hrs"
                type="number"
                min="0.5"
                step="0.5"
                required
                value={hoursLive}
                onChange={(e) => setHoursLive(e.target.value)}
                className="field-input font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="ls-co" className="block text-xs font-medium text-[#5B687C] mb-1">
                Checked Out
              </label>
              <input
                id="ls-co"
                type="number"
                min="0"
                value={checkedOut}
                onChange={(e) => setCheckedOut(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ls-del" className="block text-xs font-semibold text-[#0D7A57] mb-1">
                Delivered (Comm)
              </label>
              <input
                id="ls-del"
                type="number"
                min="0"
                value={delivered}
                onChange={(e) => setDelivered(e.target.value)}
                className="field-input font-semibold tabular-nums border-[#BBF7D0] bg-[#ECFDF5]/40"
              />
            </div>
            <div>
              <label htmlFor="ls-rts" className="block text-xs font-semibold text-[#B45309] mb-1">
                RTS / Cancelled
              </label>
              <input
                id="ls-rts"
                type="number"
                min="0"
                value={rts}
                onChange={(e) => setRts(e.target.value)}
                className="field-input font-semibold tabular-nums border-[#FDE68A] bg-[#FFFBEB]/40"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ls-notes" className="block text-sm font-medium text-[#13294B] mb-1">
              Notes (optional)
            </label>
            <input
              id="ls-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hal. 7PM–11PM TikTok Live"
              className="field-input"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save Live Shift'}
          </button>
        </form>

        {/* Live Payout Preview */}
        <aside className="lg:col-span-5 clean-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#13294B]">Payout Summary</h3>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                preview.quotaStatus === 'hit_target'
                  ? 'bg-[#ECFDF5] text-[#0D7A57]'
                  : preview.quotaStatus === 'break_even'
                  ? 'bg-[#FFFBEB] text-[#B45309]'
                  : 'bg-[#FEF2F2] text-[#DC2626]'
              }`}
            >
              {preview.quotaStatus === 'hit_target'
                ? 'Hit Target (12+)'
                : preview.quotaStatus === 'break_even'
                ? 'Break-even (6–11)'
                : 'Below Quota (<6)'}
            </span>
          </div>

          <div className="divide-y divide-[#EEF2F6] text-sm tabular-nums">
            <div className="py-2.5 flex justify-between">
              <span className="text-[#5B687C]">Base pay</span>
              <span className="font-semibold text-[#13294B]">{formatPeso(preview.basePay)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#5B687C]">
                Commission ({draft.delivered_qty} × ₱{settings.live_seller_commission})
              </span>
              <span className="font-semibold text-[#13294B]">{formatPeso(preview.commission)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="font-semibold text-[#13294B]">Total Live Seller Pay</span>
              <span className="font-bold text-[#B45309]">{formatPeso(preview.totalPay)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#5B687C]">RTS Rate</span>
              <span className="font-medium text-[#13294B]">{formatPct(preview.rtsRate)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="font-semibold text-[#13294B]">Est. Kita ng KS. Co</span>
              <span
                className={`font-bold ${
                  preview.estNetProfitAfterPay >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                }`}
              >
                {formatPeso(preview.estNetProfitAfterPay)}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* History */}
      <section className="clean-card p-6">
        <h2 className="text-base font-semibold text-[#13294B] mb-4">
          Shift History ({shifts.length})
        </h2>
        {shifts.length === 0 ? (
          <p className="text-sm text-[#5B687C]">Wala pang naka-log na live shift.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pr-3 font-medium">Date &amp; Seller</th>
                  <th className="py-2.5 px-2 font-medium text-right">Del / RTS</th>
                  <th className="py-2.5 px-2 font-medium text-right">Total Pay</th>
                  <th className="py-2.5 px-2 font-medium text-right">Est. Profit</th>
                  <th className="py-2.5 px-2 font-medium text-center">Payout</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {shifts.map((sh) => {
                  const m = computeShiftMetrics(sh, settings, currentAvgCost);
                  return (
                    <tr key={sh.id}>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-[#13294B]">
                          {sh.shift_date} ({sh.seller_name})
                        </div>
                        <div className="text-xs text-[#5B687C]">
                          {sh.hours_live} hrs {sh.notes ? `— ${sh.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right">
                        <span className="font-semibold text-[#0D7A57]">{sh.delivered_qty}</span> /{' '}
                        <span className="text-[#B45309]">{sh.rts_qty}</span>
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#13294B]">
                        {formatPeso(m.totalPay)}
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-semibold ${
                          m.estNetProfitAfterPay >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatPeso(m.estNetProfitAfterPay)}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            onTogglePaid(sh.id, sh.payout_status === 'paid' ? 'pending' : 'paid')
                          }
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                            sh.payout_status === 'paid'
                              ? 'bg-[#ECFDF5] text-[#0D7A57] border-[#BBF7D0]'
                              : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {sh.payout_status === 'paid' ? 'Paid' : 'Unpaid'}
                        </button>
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <ConfirmDeleteButton onConfirm={() => onDeleteShift(sh.id)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
