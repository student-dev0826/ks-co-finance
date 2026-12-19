'use client';

import { useState } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { BusinessSettings } from '@/lib/types';

interface SettingsViewProps {
  settings: BusinessSettings;
  onSaveSettings: (s: BusinessSettings) => Promise<void>;
  onResetLocal: (empty: boolean) => void;
}

export function SettingsView({
  settings,
  onSaveSettings,
  onResetLocal,
}: SettingsViewProps) {
  const [form, setForm] = useState<BusinessSettings>({ ...settings });
  const [saving, setSaving] = useState(false);

  const splitTotal =
    Math.round(
      (form.utang_pct +
        form.opex_pct +
        form.reserve_pct +
        form.goal_pct +
        form.salary_pct) *
        1000
    ) / 10;
  const splitValid = Math.abs(splitTotal - 100) < 0.05;

  function setNum(key: keyof BusinessSettings, val: string) {
    const n = parseFloat(val || '0');
    setForm((prev) => ({ ...prev, [key]: Number.isFinite(n) ? n : 0 }));
  }

  function setPct(key: keyof BusinessSettings, val: string) {
    const n = parseFloat(val || '0');
    setForm((prev) => ({ ...prev, [key]: Number.isFinite(n) ? n / 100 : 0 }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!splitValid) return;
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#13294B]">
          Settings
        </h1>
        <p className="text-sm text-[#5B687C] mt-1">
          I-adjust dito ang profit split %, ₱500K goal target, live seller rates, utang targets, at partner names.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Partner Names */}
        <section className="clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">Partner Names (Kinsenas)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p1-name" className="block text-sm font-medium text-[#13294B] mb-1">
                Partner 1
              </label>
              <input
                id="p1-name"
                type="text"
                value={form.partner_1_name}
                onChange={(e) => setForm((p) => ({ ...p, partner_1_name: e.target.value }))}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="p2-name" className="block text-sm font-medium text-[#13294B] mb-1">
                Partner 2
              </label>
              <input
                id="p2-name"
                type="text"
                value={form.partner_2_name}
                onChange={(e) => setForm((p) => ({ ...p, partner_2_name: e.target.value }))}
                className="field-input"
              />
            </div>
          </div>
        </section>

        {/* 5-Way Profit Split */}
        <section className="clean-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#13294B]">
              Profit Distribution Split (Dapat 100%)
            </h2>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full tabular-nums ${
                splitValid ? 'bg-[#ECFDF5] text-[#0D7A57]' : 'bg-[#FEF2F2] text-[#DC2626]'
              }`}
            >
              Total: {splitTotal}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#B45309] mb-1">
                Utang (%)
              </label>
              <input
                type="number"
                step="1"
                value={Number((form.utang_pct * 100).toFixed(1))}
                onChange={(e) => setPct('utang_pct', e.target.value)}
                className="field-input font-semibold tabular-nums border-[#FDE68A] bg-[#FFFBEB]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#13294B] mb-1">
                OPEX (%)
              </label>
              <input
                type="number"
                step="1"
                value={Number((form.opex_pct * 100).toFixed(1))}
                onChange={(e) => setPct('opex_pct', e.target.value)}
                className="field-input font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0D7A57] mb-1">
                Reserve (%)
              </label>
              <input
                type="number"
                step="1"
                value={Number((form.reserve_pct * 100).toFixed(1))}
                onChange={(e) => setPct('reserve_pct', e.target.value)}
                className="field-input font-semibold tabular-nums border-[#BBF7D0] bg-[#ECFDF5]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4338CA] mb-1">
                500K Goal (%)
              </label>
              <input
                type="number"
                step="1"
                value={Number((form.goal_pct * 100).toFixed(1))}
                onChange={(e) => setPct('goal_pct', e.target.value)}
                className="field-input font-semibold tabular-nums border-[#C7D2FE] bg-[#EEF2FF]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4338CA] mb-1">
                Kinsenas (%)
              </label>
              <input
                type="number"
                step="1"
                value={Number((form.salary_pct * 100).toFixed(1))}
                onChange={(e) => setPct('salary_pct', e.target.value)}
                className="field-input font-semibold tabular-nums border-[#C7D2FE] bg-[#EEF2FF]/40"
              />
            </div>
          </div>

          {!splitValid && (
            <p className="text-xs font-medium text-[#DC2626]">
              Ayusin ang 5 porsyento para mag-total ng eksaktong 100%.
            </p>
          )}
        </section>

        {/* Savings Goal, Utang, Live Seller & Fallback Cost */}
        <section className="clean-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#13294B]">
            Targets &amp; Defaults
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Savings Goal Name
              </label>
              <input
                type="text"
                value={form.savings_goal_name}
                onChange={(e) => setForm((p) => ({ ...p, savings_goal_name: e.target.value }))}
                className="field-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Savings Goal Target (₱)
              </label>
              <input
                type="number"
                value={form.savings_goal_target}
                onChange={(e) => setNum('savings_goal_target', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Fallback Cost / Watch (₱)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.watch_cost}
                onChange={(e) => setNum('watch_cost', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Live Seller Base Pay (₱)
              </label>
              <input
                type="number"
                value={form.live_seller_base_pay}
                onChange={(e) => setNum('live_seller_base_pay', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Delivered Commission (₱)
              </label>
              <input
                type="number"
                value={form.live_seller_commission}
                onChange={(e) => setNum('live_seller_commission', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Monthly Utang (₱)
              </label>
              <input
                type="number"
                value={form.monthly_utang_target}
                onChange={(e) => setNum('monthly_utang_target', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Callable Utang Total (₱)
              </label>
              <input
                type="number"
                value={form.callable_utang_total}
                onChange={(e) => setNum('callable_utang_total', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B687C] mb-1">
                Sinking Fund Months
              </label>
              <input
                type="number"
                min="1"
                value={form.callable_utang_months}
                onChange={(e) => setNum('callable_utang_months', e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving || !splitValid}
          className="bg-[#13294B] hover:bg-[#1E3B68] text-white text-sm font-semibold py-3 px-6 rounded-lg min-h-[46px] transition-colors disabled:opacity-40"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {/* Database / Demo Mode */}
      <section className="clean-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#13294B]">Database Sync</h2>
        {isSupabaseConfigured ? (
          <p className="text-sm text-[#0D7A57]">
            Connected sa Supabase. Live ang sync sa phones n’yong dalawa.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-[#5B687C]">
              Naka-<strong>Local Preview</strong> ka ngayon. Pag ready na, ilagay lang ang Supabase keys sa <code>.env.local</code> o Vercel para mag-sync sa dalawang phones.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onResetLocal(true)}
                className="text-xs font-semibold px-4 py-2.5 rounded-lg border border-[#13294B] text-[#13294B] hover:bg-[#13294B] hover:text-white transition-colors"
              >
                Clear Sample Data (Start at ₱0)
              </button>
              <button
                type="button"
                onClick={() => onResetLocal(false)}
                className="text-xs font-medium px-4 py-2.5 rounded-lg border border-[#CFD8E3] text-[#5B687C] hover:border-[#13294B] hover:text-[#13294B] transition-colors"
              >
                Restore Sample Data
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
