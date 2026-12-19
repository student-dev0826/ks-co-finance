'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { computeDashboardSummary, formatPct, formatPeso, todayISO } from '@/lib/finance';
import { LedgerData, UtangEntry, UtangType } from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface UtangViewProps {
  data: LedgerData;
  onAddUtang: (entry: Omit<UtangEntry, 'id'>) => Promise<void>;
  onDeleteUtang: (id: string) => Promise<void>;
}

export function UtangView({ data, onAddUtang, onDeleteUtang }: UtangViewProps) {
  const s = computeDashboardSummary(data);
  const { settings } = data;

  const [entryDate, setEntryDate] = useState(todayISO());
  const [utangType, setUtangType] = useState<UtangType>('sinking_10k');
  const [periodLabel, setPeriodLabel] = useState('');
  const [amount, setAmount] = useState<string>(String(s.sinking10kMonthlyTarget / 4));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmt = parseFloat(amount || '0');
    if (!numAmt || numAmt <= 0) return;
    setSaving(true);
    try {
      await onAddUtang({
        entry_date: entryDate,
        utang_type: utangType,
        period_label:
          periodLabel.trim() ||
          (utangType === 'monthly_3500' ? 'Monthly ₱3,500' : '₱10k Ipon'),
        amount: numAmt,
        notes: notes.trim(),
      });
      setPeriodLabel('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  }

  const months = Array.from({ length: settings.callable_utang_months }, (_, i) => i + 1);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          Utang Tracker
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          Unahin ang {formatPeso(settings.monthly_utang_target)}/buwan at mag-ipon ng {formatPeso(s.sinking10kMonthlyTarget)}/buwan sa Account 3 para ready ang {formatPeso(settings.callable_utang_total)} pag naningil.
        </p>
      </div>

      {/* 2 Clean Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="clean-card p-6">
          <div className="text-sm font-semibold text-[#13294B]">
            Utang #1 — Fixed Monthly ({formatPeso(settings.monthly_utang_target)}/mo)
          </div>
          <p className="text-3xl font-bold text-[#13294B] tabular-nums mt-3">
            {formatPeso(s.monthlyUtangPaid)}
          </p>
          <p className="text-xs text-[#5B687C] mt-2 tabular-nums">
            Total na nabayaran so far | Available utang cash: {formatPeso(s.utangFundUnallocated)}
          </p>
        </div>

        <div className="clean-card p-6 bg-[#FFFBEB]/60 border-[#FDE68A]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#B45309]">
              Utang #2 — ₱10,000 ({settings.callable_utang_months}-Month Ipon)
            </span>
            <span className="text-xs font-bold text-[#B45309] tabular-nums">
              {formatPct(s.sinking10kProgressPct)}
            </span>
          </div>
          <p className="text-3xl font-bold text-[#B45309] tabular-nums mt-3">
            {formatPeso(s.sinking10kSaved)}{' '}
            <span className="text-sm font-normal text-[#7C4A15]">
              / {formatPeso(settings.callable_utang_total)}
            </span>
          </p>
          <div className="w-full h-2.5 bg-[#FDE68A] rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-[#B45309] rounded-full transition-all"
              style={{ width: `${Math.min(100, s.sinking10kProgressPct * 100)}%` }}
            />
          </div>
          <p className="text-xs text-[#7C4A15] mt-2 tabular-nums">
            Kulang pa: {formatPeso(s.sinking10kRemaining)} (Target: {formatPeso(s.sinking10kMonthlyTarget)}/buwan o {formatPeso(s.sinking10kMonthlyTarget / 4)}/linggo)
          </p>
        </div>
      </div>

      {/* Form + 6-Month Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-6 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Mag-record ng bayad o ipon
          </h2>

          {/* Quick 1-Tap Presets */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setUtangType('monthly_3500');
                setAmount(String(settings.monthly_utang_target));
                setPeriodLabel('Monthly ₱3,500');
              }}
              className="text-xs font-semibold px-3 py-2 rounded-lg border border-[#CFD8E3] bg-[#F5F7FA] hover:border-[#13294B] text-[#13294B]"
            >
              Bayad {formatPeso(settings.monthly_utang_target)}
            </button>
            <button
              type="button"
              onClick={() => {
                setUtangType('sinking_10k');
                setAmount(String(s.sinking10kMonthlyTarget));
                setPeriodLabel('Monthly ipon');
              }}
              className="text-xs font-semibold px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] hover:border-[#B45309] text-[#B45309]"
            >
              Ipon {formatPeso(s.sinking10kMonthlyTarget)} (1 mo)
            </button>
            <button
              type="button"
              onClick={() => {
                setUtangType('sinking_10k');
                setAmount(String(s.sinking10kMonthlyTarget / 4));
                setPeriodLabel('Weekly ipon');
              }}
              className="text-xs font-semibold px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] hover:border-[#B45309] text-[#B45309]"
            >
              Ipon {formatPeso(s.sinking10kMonthlyTarget / 4)} (1 wk)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="u-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="u-date"
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="u-type" className="block text-sm font-medium text-[#13294B] mb-1">
                Uri ng Utang
              </label>
              <select
                id="u-type"
                value={utangType}
                onChange={(e) => setUtangType(e.target.value as UtangType)}
                className="field-input"
              >
                <option value="monthly_3500">Monthly Utang (₱3,500)</option>
                <option value="sinking_10k">₱10,000 Ipon (Account 3)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="u-amount" className="block text-sm font-medium text-[#13294B] mb-1">
                Amount (₱)
              </label>
              <input
                id="u-amount"
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="field-input font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="u-period" className="block text-sm font-medium text-[#13294B] mb-1">
                Label (optional)
              </label>
              <input
                id="u-period"
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Hal. Month 1 / Week 2"
                className="field-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="u-notes" className="block text-sm font-medium text-[#13294B] mb-1">
              Notes / Reference (optional)
            </label>
            <input
              id="u-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hal. GCash ref #1234 o nilagay sa Go Save"
              className="field-input"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save Utang Entry'}
          </button>
        </form>

        {/* 6-Month Visual Checklist */}
        <section className="lg:col-span-6 clean-card p-6">
          <h2 className="text-base font-semibold text-[#13294B]">
            6-Month ₱10,000 Checklist
          </h2>
          <p className="text-xs text-[#5B687C] mt-1 mb-4">
            Huwag galawin ang ipon sa Account 3 hanggang maningil.
          </p>

          <div className="space-y-2.5">
            {months.map((m) => {
              const cum = Math.min(settings.callable_utang_total, m * s.sinking10kMonthlyTarget);
              const reached = s.sinking10kSaved >= cum;
              return (
                <div
                  key={m}
                  className={`flex items-center justify-between px-4 py-3 rounded-lg border text-sm tabular-nums ${
                    reached
                      ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0D7A57]'
                      : 'bg-[#F5F7FA] border-[#E3E8F0] text-[#13294B]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {reached && <Check className="w-4 h-4 text-[#0D7A57]" />}
                    Month {m}
                  </div>
                  <span className="font-semibold">{formatPeso(cum)}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* History */}
      <section className="clean-card p-6">
        <h2 className="text-base font-semibold text-[#13294B] mb-4">
          Utang History ({data.utang.length})
        </h2>
        {data.utang.length === 0 ? (
          <p className="text-sm text-[#5B687C]">Wala pang naka-log na bayad o ipon.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pr-3 font-medium">Date</th>
                  <th className="py-2.5 px-2 font-medium">Bucket</th>
                  <th className="py-2.5 px-2 font-medium">Label</th>
                  <th className="py-2.5 px-2 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-2 font-medium">Notes</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {data.utang.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3 text-[#13294B]">{u.entry_date}</td>
                    <td className="py-3 px-2">
                      <span
                        className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                          u.utang_type === 'monthly_3500'
                            ? 'bg-[#F5F7FA] text-[#13294B]'
                            : 'bg-[#FFFBEB] text-[#B45309]'
                        }`}
                      >
                        {u.utang_type === 'monthly_3500' ? 'Monthly ₱3,500' : '₱10k Ipon'}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-[#13294B]">{u.period_label}</td>
                    <td className="py-3 px-2 text-right font-semibold text-[#13294B]">
                      {formatPeso(u.amount)}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#5B687C]">{u.notes || '-'}</td>
                    <td className="py-3 pl-2 text-right">
                      <ConfirmDeleteButton onConfirm={() => onDeleteUtang(u.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
