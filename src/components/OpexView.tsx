'use client';

import { useState } from 'react';
import { computeDashboardSummary, formatPeso, todayISO } from '@/lib/finance';
import { LedgerData, OpexExpense } from '@/lib/types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

const CATEGORIES = [
  'Packaging & Boxes',
  'Ads & Boost',
  'Internet & Utilities',
  'Shipping & Waybills',
  'Business Supplies',
  'RTS / Return Fees',
  'Other OPEX',
];

interface OpexViewProps {
  data: LedgerData;
  onAddOpex: (entry: Omit<OpexExpense, 'id'>) => Promise<void>;
  onDeleteOpex: (id: string) => Promise<void>;
}

export function OpexView({ data, onAddOpex, onDeleteOpex }: OpexViewProps) {
  const s = computeDashboardSummary(data);

  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [approvedBoth, setApprovedBoth] = useState(true);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmt = parseFloat(amount || '0');
    if (!numAmt || numAmt <= 0 || !description.trim()) return;
    setSaving(true);
    try {
      await onAddOpex({
        expense_date: expenseDate,
        category,
        description: description.trim(),
        amount: numAmt,
        approved_both: approvedBoth,
      });
      setDescription('');
      setAmount('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          OPEX (Business Expenses)
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          Gastos lang ng negosyo dito (boxes, bubble wrap, ads, internet, RTS fees). Hiwalay ang pasahod sa Live Seller — nasa <strong>Live Seller</strong> tab iyon!
        </p>
      </div>

      {/* 4 Clean Separated Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="clean-card p-5">
          <div className="text-xs font-medium text-[#5B687C]">Pumasok sa Account 2</div>
          <div className="text-2xl font-bold text-[#0D7A57] tabular-nums mt-2">
            {formatPeso(s.totalOpexFunded)}
          </div>
        </div>
        <div className="clean-card p-5">
          <div className="text-xs font-medium text-[#5B687C]">Business OPEX Spent</div>
          <div className="text-2xl font-bold text-[#13294B] tabular-nums mt-2">
            {formatPeso(s.totalOpexSpent)}
          </div>
        </div>
        <div className="clean-card p-5 bg-[#FFFBEB]/60 border-[#FDE68A]">
          <div className="text-xs font-medium text-[#B45309]">Live Seller Paid (Hiwalay)</div>
          <div className="text-2xl font-bold text-[#B45309] tabular-nums mt-2">
            {formatPeso(s.paidLiveSellerPay)}
          </div>
        </div>
        <div className="clean-card p-5">
          <div className="text-xs font-medium text-[#5B687C]">Natitira sa Account 2</div>
          <div
            className={`text-2xl font-bold tabular-nums mt-2 ${
              s.acct2OpexBalance < 0 ? 'text-[#DC2626]' : 'text-[#13294B]'
            }`}
          >
            {formatPeso(s.acct2OpexBalance)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-5 clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">Add OPEX Expense</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="o-date" className="block text-sm font-medium text-[#13294B] mb-1">
                Date
              </label>
              <input
                id="o-date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="o-cat" className="block text-sm font-medium text-[#13294B] mb-1">
                Category
              </label>
              <select
                id="o-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field-input"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="o-desc" className="block text-sm font-medium text-[#13294B] mb-1">
              Saan ginastos?
            </label>
            <input
              id="o-desc"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hal. 200 pcs watch boxes at bubble wrap"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="o-amt" className="block text-sm font-medium text-[#13294B] mb-1">
              Amount (₱)
            </label>
            <input
              id="o-amt"
              type="number"
              min="1"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="field-input font-semibold tabular-nums"
            />
          </div>

          <label className="flex items-center gap-3 text-sm text-[#13294B] cursor-pointer">
            <input
              type="checkbox"
              checked={approvedBoth}
              onChange={(e) => setApprovedBoth(e.target.checked)}
              className="w-4 h-4 accent-[#0D7A57]"
            />
            Alam at aprubado ng parehong partner
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold py-3 px-4 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Add Expense'}
          </button>
        </form>

        <section className="lg:col-span-7 clean-card p-6">
          <h2 className="text-base font-semibold text-[#13294B] mb-4">
            Expense History ({data.opex.length})
          </h2>
          {data.opex.length === 0 ? (
            <p className="text-sm text-[#5B687C]">Wala pang naka-log na OPEX expense.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E3E8F0] text-xs text-[#5B687C]">
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 px-2 font-medium">Category</th>
                    <th className="py-2.5 px-2 font-medium">Details</th>
                    <th className="py-2.5 px-2 font-medium text-right">Amount</th>
                    <th className="py-2.5 pl-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6] tabular-nums">
                  {data.opex.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3 pr-3 text-[#13294B]">{e.expense_date}</td>
                      <td className="py-3 px-2 text-xs font-medium text-[#5B687C]">
                        {e.category}
                      </td>
                      <td className="py-3 px-2 text-[#13294B]">
                        <div>{e.description}</div>
                        {!e.approved_both && (
                          <span className="text-xs text-[#B45309]">
                            For partner review
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#13294B]">
                        {formatPeso(e.amount)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <ConfirmDeleteButton onConfirm={() => onDeleteOpex(e.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
