'use client';

import { useState } from 'react';
import { ArrowDownToLine, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import {
  computeCashDistributionPlan,
  formatPeso,
  PendingBuckets,
  todayISO,
} from '@/lib/finance';
import {
  BusinessSettings,
  CashDistribution,
  DistributionMethod,
} from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface DistributeCashCardProps {
  settings: BusinessSettings;
  pending: PendingBuckets;
  distributions: CashDistribution[];
  onAddDistribution: (entry: Omit<CashDistribution, 'id'>) => Promise<void>;
  onDeleteDistribution: (id: string) => Promise<void>;
}

export function DistributeCashCard({
  settings,
  pending,
  distributions,
  onAddDistribution,
  onDeleteDistribution,
}: DistributeCashCardProps) {
  const [distDate, setDistDate] = useState(todayISO());
  const [amountStr, setAmountStr] = useState('');
  const [method, setMethod] = useState<DistributionMethod>('proportional');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const rawInput = Math.max(0, parseFloat(amountStr || '0') || 0);
  const exceedsPending = rawInput > pending.total + 0.009 && pending.total > 0;
  const plan = computeCashDistributionPlan(rawInput, pending, method);

  const canConfirm = plan.effectiveAmount > 0 && pending.total > 0;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!canConfirm || saving) return;
    setSaving(true);
    try {
      await onAddDistribution({
        dist_date: distDate,
        amount: plan.effectiveAmount,
        method,
        puhunan_amount: plan.puhunan_amount,
        opex_amount: plan.opex_amount,
        utang_amount: plan.utang_amount,
        reserve_amount: plan.reserve_amount,
        goal_amount: plan.goal_amount,
        salary_amount: plan.salary_amount,
        notes: notes.trim() || (method === 'puhunan_first' ? 'Puhunan-first remittance' : 'Proportional cash remittance'),
      });
      setAmountStr('');
      setNotes('');
    } catch {
      // keep inputs on error
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Distribute Cash Now" className="clean-card p-6 space-y-5">
      {/* Header + Option C Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#13294B] flex items-center gap-2">
            <ArrowDownToLine className="w-4 h-4 text-[#0D7A57]" />
            Distribute Cash Now
          </h2>
          <p className="text-xs text-[#5B687C] mt-0.5">
            May cash on hand ka na gusto nang ilipat sa 3 bank accounts? I-input lang ang halaga — automatic babawas sa <strong>Pending to Distribute</strong> sa taas!
          </p>
        </div>

        {/* Option C: 1-Click Toggle (Proportional vs Puhunan First) */}
        <div
          role="group"
          aria-label="Distribution split mode"
          className="inline-flex bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-1 self-start md:self-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => setMethod('proportional')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              method === 'proportional'
                ? 'bg-white text-[#13294B] border border-[#E3E8F0] shadow-xs'
                : 'text-[#5B687C] hover:text-[#13294B]'
            }`}
          >
            Proportional Split
          </button>
          <button
            type="button"
            onClick={() => setMethod('puhunan_first')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              method === 'puhunan_first'
                ? 'bg-white text-[#0D7A57] border border-[#BBF7D0] shadow-xs'
                : 'text-[#5B687C] hover:text-[#13294B]'
            }`}
          >
            Puhunan First
          </button>
        </div>
      </div>

      {pending.total <= 0 ? (
        <div className="bg-[#ECFDF5] border border-[#BBF7D0] rounded-xl px-4 py-3 text-sm text-[#0D7A57] font-medium">
          All caught up! ₱0.00 na ang Pending to Distribute — lahat ng benta ay naideposito na sa 3 bank accounts.
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-4">
          {/* Input Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label htmlFor="dist-date" className="block text-xs font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="dist-date"
                type="date"
                required
                value={distDate}
                onChange={(e) => setDistDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>

            <div className="sm:col-span-5">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="dist-amt" className="block text-xs font-semibold text-[#13294B]">
                  Cash to Distribute (₱)
                </label>
                <button
                  type="button"
                  onClick={() => setAmountStr(String(pending.total))}
                  className="text-[11px] font-semibold text-[#0D7A57] hover:underline tabular-nums"
                >
                  Fill all pending ({formatPeso(pending.total)})
                </button>
              </div>
              <input
                id="dist-amt"
                type="number"
                min="0.01"
                step="any"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder={`Max ${pending.total.toFixed(2)}`}
                className="field-input font-bold tabular-nums"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="dist-notes" className="block text-xs font-medium text-[#13294B] mb-1">
                Notes (optional)
              </label>
              <input
                id="dist-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hal. Cash on hand deposit"
                className="field-input"
              />
            </div>
          </div>

          {exceedsPending && (
            <p className="text-xs font-medium text-[#B45309] tabular-nums">
              Note: Sobrang taas sa total pending ({formatPeso(pending.total)}). Automatic na naka-cap sa {formatPeso(pending.total)} ang ibabawas.
            </p>
          )}

          {/* Live Distribution Breakdown Preview */}
          {plan.effectiveAmount > 0 && (
            <div className="space-y-3 pt-1">
              <div className="text-xs font-semibold text-[#5B687C]">
                Eksaktong Ililipat para sa {formatPeso(plan.effectiveAmount)} ({method === 'puhunan_first' ? 'Puhunan First' : 'Proportional'}):
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0]">
                  <div className="font-semibold text-[#0D7A57] flex items-center gap-1 truncate">
                    <Lock className="w-3 h-3 shrink-0" />
                    {settings.bank_1_name}
                  </div>
                  <div className="text-lg font-bold text-[#0D7A57] mt-1">
                    {formatPeso(plan.puhunan_amount)}
                  </div>
                  <div className="text-[11px] text-[#2E6B56] mt-0.5">
                    Matitira: {formatPeso(Math.max(0, pending.puhunan - plan.puhunan_amount))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E3E8F0]">
                  <div className="font-semibold text-[#13294B] truncate">
                    {settings.bank_2_name}
                  </div>
                  <div className="text-lg font-bold text-[#13294B] mt-1">
                    {formatPeso(plan.opex_amount)}
                  </div>
                  <div className="text-[11px] text-[#5B687C] mt-0.5">
                    Matitira: {formatPeso(Math.max(0, pending.opex - plan.opex_amount))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                  <div className="font-semibold text-[#B45309] truncate">
                    {settings.bank_3_name}
                  </div>
                  <div className="text-lg font-bold text-[#B45309] mt-1">
                    {formatPeso(plan.utang_amount + plan.reserve_amount + plan.goal_amount)}
                  </div>
                  <div className="text-[10px] text-[#7C4A15] mt-0.5">
                    Utang {formatPeso(plan.utang_amount)} · Res {formatPeso(plan.reserve_amount)} · 500K {formatPeso(plan.goal_amount)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
                  <div className="font-semibold text-[#4338CA]">
                    Kinsenas Sahod Pool
                  </div>
                  <div className="text-lg font-bold text-[#4338CA] mt-1">
                    {formatPeso(plan.salary_amount)}
                  </div>
                  <div className="text-[11px] text-[#4338CA]/80 mt-0.5">
                    {formatPeso(plan.salary_amount / 2)} each partner
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canConfirm || saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0D7A57] hover:bg-[#096044] text-white text-sm font-semibold px-6 py-3 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
            >
              <ArrowDownToLine className="w-4 h-4" />
              {saving
                ? 'Saving distribution...'
                : canConfirm
                ? `Confirm Distribute (${formatPeso(plan.effectiveAmount)})`
                : 'Enter Cash Amount to Distribute'}
            </button>
          </div>
        </form>
      )}

      {/* Collapsible Distribution History */}
      {distributions.length > 0 && (
        <div className="border-t border-[#E3E8F0] pt-4">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#13294B] hover:text-[#0D7A57]"
          >
            {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            Distribution History ({distributions.length} {distributions.length === 1 ? 'remittance' : 'remittances'})
          </button>

          {showHistory && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 px-2 font-medium">Mode / Notes</th>
                    <th className="py-2 px-2 font-medium text-right">Total</th>
                    <th className="py-2 px-2 font-medium text-right">Acct 1</th>
                    <th className="py-2 px-2 font-medium text-right">Acct 2</th>
                    <th className="py-2 px-2 font-medium text-right">Acct 3</th>
                    <th className="py-2 px-2 font-medium text-right">Kinsenas</th>
                    <th className="py-2 pl-2 font-medium text-right">Undo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                  {distributions.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#13294B]">{d.dist_date}</td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-[#13294B]">
                          {d.method === 'puhunan_first' ? 'Puhunan First' : 'Proportional'}
                        </div>
                        {d.notes && <div className="text-[11px] text-[#5B687C]">{d.notes}</div>}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-[#13294B]">
                        {formatPeso(d.amount)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#0D7A57] font-semibold">
                        {formatPeso(d.puhunan_amount)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#13294B]">
                        {formatPeso(d.opex_amount)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#B45309] font-medium">
                        {formatPeso(d.utang_amount + d.reserve_amount + d.goal_amount)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#4338CA]">
                        {formatPeso(d.salary_amount)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <ConfirmDeleteButton
                          onConfirm={() => onDeleteDistribution(d.id)}
                          label="Undo cash distribution"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
