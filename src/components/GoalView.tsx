'use client';

import { useState } from 'react';
import { Target } from 'lucide-react';
import { computeDashboardSummary, formatPct, formatPeso, todayISO } from '@/lib/finance';
import { GoalDeposit, LedgerData } from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface GoalViewProps {
  data: LedgerData;
  onAddDeposit: (entry: Omit<GoalDeposit, 'id'>) => Promise<void>;
  onDeleteDeposit: (id: string) => Promise<void>;
}

export function GoalView({ data, onAddDeposit, onDeleteDeposit }: GoalViewProps) {
  const s = computeDashboardSummary(data);
  const { settings, goalDeposits } = data;

  const [depositDate, setDepositDate] = useState(todayISO());
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmt = parseFloat(amount || '0');
    if (!numAmt || numAmt <= 0) return;
    setSaving(true);
    try {
      await onAddDeposit({
        deposit_date: depositDate,
        amount: numAmt,
        notes: notes.trim() || 'Extra ipon deposit',
      });
      setAmount('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  }

  const paceTargets = [15000, 25000, 40000];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          {settings.savings_goal_name} Savings
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          Automatic na naiipon mula sa {formatPct(settings.goal_pct)} ng Net Profit (parked sa {settings.bank_3_name}) + puwede kayong mag-dagdag ng extra ipon anytime.
        </p>
      </div>

      {/* Main Progress Card */}
      <section className="clean-card p-6 bg-[#EEF2FF]/50 border-[#C7D2FE] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-[#4338CA]">
            <Target className="w-5 h-5" />
            {formatPeso(s.goalTotalSaved)}{' '}
            <span className="text-sm font-normal text-[#312E81]">
              / {formatPeso(settings.savings_goal_target)}
            </span>
          </div>
          <span className="text-sm font-bold text-[#4338CA] tabular-nums">
            {formatPct(s.goalProgressPct)} Complete
          </span>
        </div>

        <div className="w-full h-4 bg-white border border-[#C7D2FE] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#4338CA] rounded-full transition-all"
            style={{ width: `${Math.min(100, s.goalProgressPct * 100)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm tabular-nums">
          <div className="bg-white border border-[#E0E7FF] rounded-lg p-3.5">
            <div className="text-xs text-[#5B687C]">From {formatPct(settings.goal_pct)} Profit</div>
            <div className="font-bold text-[#13294B] mt-0.5">{formatPeso(s.goalFundedFromSales)}</div>
          </div>
          <div className="bg-white border border-[#E0E7FF] rounded-lg p-3.5">
            <div className="text-xs text-[#5B687C]">Extra Deposits</div>
            <div className="font-bold text-[#4338CA] mt-0.5">{formatPeso(s.extraGoalDeposits)}</div>
          </div>
          <div className="bg-white border border-[#E0E7FF] rounded-lg p-3.5">
            <div className="text-xs text-[#5B687C]">Kulang Pa</div>
            <div className="font-bold text-[#0D7A57] mt-0.5">{formatPeso(s.goalRemaining)}</div>
          </div>
        </div>
      </section>

      {/* Extra Deposit Form + Timeline Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-6 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Add Extra Ipon Deposit
          </h2>
          <p className="text-xs text-[#5B687C]">
            Gamitin ito kung may bonus cash o sobrang ipon na gusto n’yong idagdag bukod sa automatic {formatPct(settings.goal_pct)} mula sa Daily Sales.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="g-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="g-date"
                type="date"
                required
                value={depositDate}
                onChange={(e) => setDepositDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="g-amt" className="block text-sm font-medium text-[#13294B] mb-1">
                Amount (₱)
              </label>
              <input
                id="g-amt"
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1000"
                className="field-input font-semibold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="g-notes" className="block text-sm font-medium text-[#13294B] mb-1">
              Notes (optional)
            </label>
            <input
              id="g-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hal. Bonus galing malakas na wholesale week"
              className="field-input"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#4338CA] hover:bg-[#3730A3] text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Add Extra Deposit'}
          </button>
        </form>

        {/* Pace Guide */}
        <section className="lg:col-span-6 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Estimated Timeline to {formatPeso(settings.savings_goal_target)}
          </h2>
          <p className="text-xs text-[#5B687C]">
            Pag natapos na ang ₱10k utang sa 6 months, itaas ang Goal % sa Settings (25%–35%) para mas mabilis maabot!
          </p>

          <div className="space-y-2.5 tabular-nums">
            {paceTargets.map((monthly) => {
              const monthsLeft = Math.ceil(s.goalRemaining / monthly);
              const yrs = Math.floor(monthsLeft / 12);
              const remMos = monthsLeft % 12;
              const label =
                yrs > 0
                  ? `${yrs} yr${yrs > 1 ? 's' : ''}${remMos > 0 ? ` ${remMos} mo${remMos > 1 ? 's' : ''}` : ''}`
                  : `${monthsLeft} month${monthsLeft === 1 ? '' : 's'}`;
              return (
                <div
                  key={monthly}
                  className="flex items-center justify-between px-4 py-3 rounded-lg bg-[#F5F7FA] border border-[#E3E8F0] text-sm"
                >
                  <span className="text-[#5B687C]">
                    At <strong className="text-[#13294B]">{formatPeso(monthly)}/mo</strong> ipon
                  </span>
                  <span className="font-bold text-[#4338CA]">~{label}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Extra Deposits History */}
      <section className="clean-card p-6">
        <h2 className="text-base font-semibold text-[#13294B] mb-4">
          Extra Deposits Log ({goalDeposits.length})
        </h2>
        {goalDeposits.length === 0 ? (
          <p className="text-sm text-[#5B687C]">
            Wala pang extra deposits—automatic nang pumapasok dito ang {formatPct(settings.goal_pct)} ng Net Profit mula sa Daily Sales.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                  <th className="py-2.5 pr-3 font-medium">Date</th>
                  <th className="py-2.5 px-2 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-2 font-medium">Notes</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                {goalDeposits.map((g) => (
                  <tr key={g.id}>
                    <td className="py-3 pr-3 text-[#13294B]">{g.deposit_date}</td>
                    <td className="py-3 px-2 text-right font-bold text-[#4338CA]">
                      {formatPeso(g.amount)}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#5B687C]">{g.notes || '-'}</td>
                    <td className="py-3 pl-2 text-right">
                      <ConfirmDeleteButton onConfirm={() => onDeleteDeposit(g.id)} />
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
