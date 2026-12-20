'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Lock,
  NotebookPen,
  Pencil,
  Plus,
  Target,
} from 'lucide-react';
import {
  computeDashboardSummary,
  formatPct,
  formatPeso,
  getKinsenasInfo,
  todayISO,
} from '@/lib/finance';
import { BusinessSettings, CashDistribution, LedgerData, PaymentMethod } from '@/lib/types';
import { DistributeCashCard } from './DistributeCashCard';
import { SalesChart } from './SalesChart';

export type NavTab =
  | 'overview'
  | 'closing'
  | 'stocks'
  | 'utang'
  | 'goal'
  | 'opex'
  | 'live'
  | 'settings';

interface OverviewViewProps {
  data: LedgerData;
  onNavigate: (tab: NavTab) => void;
  onReleasePayday: (p1: number, p2: number, date: string, notes: string) => Promise<void>;
  onSaveBankGuide: (s: BusinessSettings) => Promise<void>;
  onAddDistribution: (entry: Omit<CashDistribution, 'id'>) => Promise<void>;
  onDeleteDistribution: (id: string) => Promise<void>;
}

const PAY_METHODS: PaymentMethod[] = ['Cash', 'GCash', 'COD', 'Bank'];

export function OverviewView({
  data,
  onNavigate,
  onReleasePayday,
  onSaveBankGuide,
  onAddDistribution,
  onDeleteDistribution,
}: OverviewViewProps) {
  const s = computeDashboardSummary(data);
  const { settings, payouts } = data;
  const kinsenas = getKinsenasInfo();

  const [confirmPayday, setConfirmPayday] = useState(false);
  const [releasing, setReleasing] = useState(false);

  // Inline editable Bank Guide & Partner Notepad
  const [editingGuide, setEditingGuide] = useState(false);
  const [savingGuide, setSavingGuide] = useState(false);
  const [guideDraft, setGuideDraft] = useState({
    bank_1_name: settings.bank_1_name,
    bank_1_note: settings.bank_1_note,
    bank_2_name: settings.bank_2_name,
    bank_2_note: settings.bank_2_note,
    bank_3_name: settings.bank_3_name,
    bank_3_note: settings.bank_3_note,
    partner_notepad: settings.partner_notepad,
  });

  const totalKinsenasPool = s.partner1Available + s.partner2Available;
  const canRelease = s.partner1Available > 0 || s.partner2Available > 0;

  async function handleReleaseKinsenas() {
    if (!canRelease || releasing) return;
    setReleasing(true);
    try {
      await onReleasePayday(
        Math.max(0, Number(s.partner1Available.toFixed(2))),
        Math.max(0, Number(s.partner2Available.toFixed(2))),
        todayISO(),
        kinsenas.periodLabel
      );
      setConfirmPayday(false);
    } finally {
      setReleasing(false);
    }
  }

  async function handleSaveGuide(e: React.FormEvent) {
    e.preventDefault();
    setSavingGuide(true);
    try {
      await onSaveBankGuide({
        ...settings,
        ...guideDraft,
      });
      setEditingGuide(false);
    } finally {
      setSavingGuide(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
            Summary
          </h1>
          <p className="text-sm text-[#5B687C] mt-1">
            Lahat ng balances ng KS. Co sa 3 bank accounts, Kinsenas sahod, at bank guide n’yong dalawa.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('closing')}
          className="inline-flex items-center justify-center gap-2 bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold px-5 py-3 rounded-lg min-h-[44px] transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Daily Sales
        </button>
      </div>

      {/* Pending Transfer Reminder */}
      {s.pendingTransfersCount > 0 && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#92400E]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              May <strong>{s.pendingTransfersCount}</strong> daily sales entry na hindi pa nalilipat sa bank accounts.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('closing')}
            className="text-sm font-semibold text-[#92400E] hover:text-[#13294B] inline-flex items-center gap-1 shrink-0"
          >
            Buksan ang Daily Sales
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SECTION 1: Your 3 Bank Accounts (BIG = Pending to Distribute, Sub = Already Deposited in Bank) */}
      <section aria-label="Three business bank accounts" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#5B687C]">
              Pending to Distribute (3 Bank Accounts)
            </h2>
            <span className="text-xs font-bold text-[#13294B] bg-white border border-[#E3E8F0] px-2.5 py-0.5 rounded-full tabular-nums">
              Total Pending: {formatPeso(s.totalPendingToDistribute)}
            </span>
          </div>
          <span className="text-xs text-[#5B687C] tabular-nums">
            Current Avg Cost: <strong className="text-[#13294B]">{formatPeso(s.stockSummary.currentAvgCost)}/relo</strong> ({s.stockSummary.remainingQty} pcs left)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Account 1: Puhunan */}
          <div className="clean-card p-6 bg-[#ECFDF5]/60 border-[#BBF7D0]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0D7A57] truncate">
                {settings.bank_1_name}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A57] bg-white px-2.5 py-1 rounded-full border border-[#BBF7D0] shrink-0">
                <Lock className="w-3 h-3" />
                Pending
              </span>
            </div>
            <p className="text-3xl font-bold text-[#0D7A57] tabular-nums mt-4">
              {formatPeso(s.pendingPuhunan)}
            </p>
            <div className="text-xs text-[#2E6B56] mt-3 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>Already in Bank</span>
                <span className="font-semibold">{formatPeso(s.puhunanDistributed)}</span>
              </div>
              <div className="flex justify-between">
                <span>Lifetime Capital</span>
                <span>{formatPeso(s.acct1Puhunan)}</span>
              </div>
            </div>
          </div>

          {/* Account 2: OPEX */}
          <div className="clean-card p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#13294B] truncate">
                {settings.bank_2_name}
              </span>
              <span className="text-xs font-medium text-[#5B687C] tabular-nums shrink-0">
                Pending ({formatPct(settings.opex_pct)})
              </span>
            </div>
            <p className="text-3xl font-bold text-[#13294B] tabular-nums mt-4">
              {formatPeso(s.pendingOpex)}
            </p>
            <div className="text-xs text-[#5B687C] mt-3 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>Already in Bank</span>
                <span className="font-semibold text-[#0D7A57]">{formatPeso(s.opexDistributed)}</span>
              </div>
              <div className="flex justify-between">
                <span>OPEX + Live Seller Paid</span>
                <span className="font-medium text-[#B45309]">
                  -{formatPeso(s.totalOpexSpent + s.paidLiveSellerPay)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Net Account 2 Balance</span>
                <span
                  className={`font-semibold ${
                    s.acct2OpexBalance < 0 ? 'text-[#DC2626]' : 'text-[#13294B]'
                  }`}
                >
                  {formatPeso(s.acct2OpexBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Account 3: Utang + Reserve + 500K Goal */}
          <div className="clean-card p-6 bg-[#FFFBEB]/60 border-[#FDE68A]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#B45309] truncate">
                {settings.bank_3_name}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] bg-white px-2.5 py-1 rounded-full border border-[#FDE68A] shrink-0">
                <Lock className="w-3 h-3" />
                Pending
              </span>
            </div>
            <p className="text-3xl font-bold text-[#13294B] tabular-nums mt-4">
              {formatPeso(s.pendingAcct3)}
            </p>
            <div className="text-xs text-[#7C4A15] mt-3 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>Pending Utang ({formatPct(settings.utang_pct)})</span>
                <span className="font-semibold">{formatPeso(s.pendingUtang)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pending Reserve ({formatPct(settings.reserve_pct)})</span>
                <span className="font-semibold text-[#0D7A57]">{formatPeso(s.pendingReserve)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pending {settings.savings_goal_name}</span>
                <span className="font-semibold text-[#4338CA]">{formatPeso(s.pendingGoal)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-[#FDE68A]">
                <span>Already in Bank</span>
                <span className="font-bold text-[#13294B]">{formatPeso(s.acct3Deposited)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1.5: Owner's Kinsenas Salary (Right below 3 Bank Accounts!) */}
      <section aria-label="Owner Kinsenas Salary" className="clean-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#4338CA] bg-[#EEF2FF] px-3 py-1 rounded-full">
              <CalendarClock className="w-3.5 h-3.5" />
              Sahod ng Owners ({kinsenas.periodLabel})
            </div>
            <div className="text-2xl font-bold text-[#13294B] tabular-nums pt-1">
              {formatPeso(totalKinsenasPool)}{' '}
              <span className="text-sm font-normal text-[#5B687C]">
                naipon (Pending transfer: {formatPeso(s.pendingSalary)} | Set aside: {formatPeso(s.salaryDistributed)})
              </span>
            </div>
            <p className="text-xs text-[#5B687C]">
              {kinsenas.isPaydayToday
                ? `Kinsenas ngayon (${kinsenas.nextPaydayLabel})! Puwede na mag-release ng sahod.`
                : `Next Kinsenas payday: ${kinsenas.nextPaydayLabel} (${kinsenas.daysLeft} day${kinsenas.daysLeft === 1 ? '' : 's'} left). Tuwing 15 at 30 lang ang kuhanan.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[300px]">
            <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-3.5">
              <div className="text-xs text-[#5B687C]">{settings.partner_1_name}</div>
              <div className="text-lg font-bold text-[#4338CA] tabular-nums mt-1">
                {formatPeso(s.partner1Available)}
              </div>
            </div>
            <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-3.5">
              <div className="text-xs text-[#5B687C]">{settings.partner_2_name}</div>
              <div className="text-lg font-bold text-[#4338CA] tabular-nums mt-1">
                {formatPeso(s.partner2Available)}
              </div>
            </div>
          </div>
        </div>

        {canRelease && (
          <div className="mt-5 pt-4 border-t border-[#E3E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {!confirmPayday ? (
              <>
                <span className="text-xs text-[#5B687C]">
                  I-click lang ito tuwing 15 o 30 pagkatapos mong i-transfer ang sahod sa personal accounts n’yo.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmPayday(true)}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-[#4338CA] text-[#4338CA] hover:bg-[#4338CA] hover:text-white text-sm font-semibold min-h-[44px] transition-colors shrink-0"
                >
                  Release Kinsenas ({kinsenas.nextPaydayLabel})
                </button>
              </>
            ) : (
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#EEF2FF] border border-[#C7D2FE] px-4 py-3 rounded-lg">
                <span className="text-sm text-[#312E81] font-medium">
                  Release {formatPeso(s.partner1Available)} kay {settings.partner_1_name} at {formatPeso(s.partner2Available)} kay {settings.partner_2_name}?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={releasing}
                    onClick={handleReleaseKinsenas}
                    className="px-4 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold hover:bg-[#3730A3]"
                  >
                    {releasing ? 'Releasing...' : 'Yes, Release'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPayday(false)}
                    className="px-3 py-2 rounded-lg bg-white border border-[#CFD8E3] text-xs font-medium text-[#5B687C]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {payouts.length > 0 && (
          <div className="mt-4 pt-4 border-t border-[#E3E8F0] space-y-1">
            <div className="text-xs font-medium text-[#5B687C] mb-1.5">Recent Kinsenas Releases</div>
            {payouts.slice(0, 3).map((p) => (
              <div key={p.id} className="flex justify-between text-xs text-[#13294B] tabular-nums">
                <span>
                  {p.payout_date} ({p.notes || 'Kinsenas'})
                </span>
                <span className="font-semibold">
                  {formatPeso(p.partner_1_amount + p.partner_2_amount)} total
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 1.8: Distribute Cash Now (Partial Remittance Calculator & Tracker) */}
      <DistributeCashCard
        settings={settings}
        pending={s.pendingBuckets}
        distributions={data.distributions}
        onAddDistribution={onAddDistribution}
        onDeleteDistribution={onDeleteDistribution}
      />

      {/* SECTION 2: Sales & Profit Graph (Per Day / Per Week / Per Month) */}
      <SalesChart sales={data.sales} settings={settings} />

      {/* SECTION 3: Bank Accounts Guide & Partner Notepad */}
      <section aria-label="Bank accounts guide and notepad" className="clean-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <NotebookPen className="w-4 h-4 text-[#13294B]" />
            <h2 className="text-base font-semibold text-[#13294B]">
              Bank Guide &amp; Partner Notepad
            </h2>
          </div>
          {!editingGuide && (
            <button
              type="button"
              onClick={() => {
                setGuideDraft({
                  bank_1_name: settings.bank_1_name,
                  bank_1_note: settings.bank_1_note,
                  bank_2_name: settings.bank_2_name,
                  bank_2_note: settings.bank_2_note,
                  bank_3_name: settings.bank_3_name,
                  bank_3_note: settings.bank_3_note,
                  partner_notepad: settings.partner_notepad,
                });
                setEditingGuide(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#13294B] bg-[#F5F7FA] hover:bg-[#E3E8F0] px-3 py-1.5 rounded-lg transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Bank Names &amp; Notes
            </button>
          )}
        </div>

        {!editingGuide ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-3.5">
                <div className="font-semibold text-[#0D7A57]">{settings.bank_1_name}</div>
                <p className="text-xs text-[#5B687C] mt-1 leading-relaxed">
                  {settings.bank_1_note}
                </p>
              </div>
              <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-3.5">
                <div className="font-semibold text-[#13294B]">{settings.bank_2_name}</div>
                <p className="text-xs text-[#5B687C] mt-1 leading-relaxed">
                  {settings.bank_2_note}
                </p>
              </div>
              <div className="bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-3.5">
                <div className="font-semibold text-[#B45309]">{settings.bank_3_name}</div>
                <p className="text-xs text-[#5B687C] mt-1 leading-relaxed">
                  {settings.bank_3_note}
                </p>
              </div>
            </div>

            {settings.partner_notepad && (
              <div className="bg-[#FFFBEB]/50 border border-[#FDE68A] rounded-lg px-4 py-3 text-xs text-[#7C4A15] whitespace-pre-wrap leading-relaxed">
                <span className="font-semibold text-[#B45309] block mb-1">Partner Notepad:</span>
                {settings.partner_notepad}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveGuide} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#0D7A57]">
                  Account 1 Bank Name (Puhunan)
                </label>
                <input
                  type="text"
                  value={guideDraft.bank_1_name}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_1_name: e.target.value }))}
                  placeholder="Hal. SeaBank — Puhunan"
                  className="field-input text-sm"
                />
                <input
                  type="text"
                  value={guideDraft.bank_1_note}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_1_note: e.target.value }))}
                  placeholder="Ano ilalagay dito?"
                  className="field-input text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#13294B]">
                  Account 2 Bank Name (OPEX)
                </label>
                <input
                  type="text"
                  value={guideDraft.bank_2_name}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_2_name: e.target.value }))}
                  placeholder="Hal. GCash Business"
                  className="field-input text-sm"
                />
                <input
                  type="text"
                  value={guideDraft.bank_2_note}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_2_note: e.target.value }))}
                  placeholder="Ano ilalagay dito?"
                  className="field-input text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#B45309]">
                  Account 3 Bank Name (Savings &amp; Utang)
                </label>
                <input
                  type="text"
                  value={guideDraft.bank_3_name}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_3_name: e.target.value }))}
                  placeholder="Hal. GoTyme (3 Go Save)"
                  className="field-input text-sm"
                />
                <input
                  type="text"
                  value={guideDraft.bank_3_note}
                  onChange={(e) => setGuideDraft((p) => ({ ...p, bank_3_note: e.target.value }))}
                  placeholder="Ano ilalagay dito?"
                  className="field-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                Partner Notepad (Reminders, due dates, transfer notes)
              </label>
              <textarea
                rows={3}
                value={guideDraft.partner_notepad}
                onChange={(e) => setGuideDraft((p) => ({ ...p, partner_notepad: e.target.value }))}
                className="field-input text-sm min-h-[84px]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingGuide}
                className="bg-[#13294B] hover:bg-[#1E3B68] text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
              >
                {savingGuide ? 'Saving...' : 'Save Bank Guide'}
              </button>
              <button
                type="button"
                onClick={() => setEditingGuide(false)}
                className="text-xs font-medium px-3.5 py-2.5 rounded-lg border border-[#CFD8E3] text-[#5B687C]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* SECTION 4: Payment Method Totals + Utang & ₱500K Goal Shortcuts */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Payment Method Breakdown */}
        <div className="clean-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#13294B]">
            Pumasok by Payment Method
          </h3>
          <div className="space-y-2 text-sm tabular-nums">
            {PAY_METHODS.map((pm) => (
              <div key={pm} className="flex justify-between">
                <span className="text-[#5B687C]">{pm}</span>
                <span className="font-semibold text-[#13294B]">
                  {formatPeso(s.paymentTotals[pm])}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#5B687C]">
            Based sa What You Earned (totoong pumasok).
          </p>
        </div>

        {/* Utang Progress */}
        <div className="clean-card p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#13294B]">Utang Progress</h3>
              <span className="text-xs font-bold text-[#B45309] tabular-nums">
                {formatPct(s.sinking10kProgressPct)} ng ₱10k
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#E3E8F0] rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-[#B45309] rounded-full"
                style={{ width: `${Math.min(100, s.sinking10kProgressPct * 100)}%` }}
              />
            </div>
            <div className="text-xs text-[#5B687C] mt-2 space-y-0.5 tabular-nums">
              <div>₱10k Ipon: {formatPeso(s.sinking10kSaved)}</div>
              <div>Monthly ₱3.5k Paid: {formatPeso(s.monthlyUtangPaid)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('utang')}
            className="text-xs font-semibold text-[#13294B] hover:text-[#0D7A57] inline-flex items-center gap-1"
          >
            Buksan ang Utang tab <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* ₱500K Goal Progress */}
        <div className="clean-card p-5 flex flex-col justify-between gap-4 bg-[#EEF2FF]/40 border-[#C7D2FE]">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#4338CA] flex items-center gap-1.5">
                <Target className="w-4 h-4" />
                {settings.savings_goal_name}
              </h3>
              <span className="text-xs font-bold text-[#4338CA] tabular-nums">
                {formatPct(s.goalProgressPct)}
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#E0E7FF] rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-[#4338CA] rounded-full"
                style={{ width: `${Math.min(100, s.goalProgressPct * 100)}%` }}
              />
            </div>
            <div className="text-xs text-[#312E81] mt-2 space-y-0.5 tabular-nums">
              <div className="font-semibold">Saved: {formatPeso(s.goalTotalSaved)}</div>
              <div>Target: {formatPeso(settings.savings_goal_target)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('goal')}
            className="text-xs font-semibold text-[#4338CA] hover:text-[#13294B] inline-flex items-center gap-1"
          >
            Buksan ang {settings.savings_goal_name} tab <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
