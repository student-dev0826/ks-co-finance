'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Target,
  Video,
  Watch,
} from 'lucide-react';
import { computeStockSummary } from '@/lib/finance';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  addAudit,
  addGoalDeposit,
  addOpex,
  addSalaryPayout,
  addSale,
  addShift,
  addStockBatch,
  addUtang,
  deleteAudit,
  deleteGoalDeposit,
  deleteOpex,
  deleteSale,
  deleteShift,
  deleteStockBatch,
  deleteUtang,
  loadLedger,
  resetLocalDemo,
  saveSettings,
  toggleSaleTransferred,
  toggleShiftPaid,
  updateSaleDate,
} from '@/lib/store';
import {
  BusinessSettings,
  DailySale,
  GoalDeposit,
  InventoryAudit,
  LedgerData,
  LiveSellerShift,
  OpexExpense,
  StockBatch,
  UtangEntry,
} from '@/lib/types';
import { AuthGate } from './AuthGate';
import { GoalView } from './GoalView';
import { LiveSellerView } from './LiveSellerView';
import { NightlyClosingView } from './NightlyClosingView';
import { OpexView } from './OpexView';
import { NavTab, OverviewView } from './OverviewView';
import { SettingsView } from './SettingsView';
import { StocksView } from './StocksView';
import { UtangView } from './UtangView';

const EXCEL_TABS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Summary', icon: LayoutDashboard },
  { id: 'closing', label: 'Daily Sales', icon: Calculator },
  { id: 'stocks', label: 'Stocks', icon: Package },
  { id: 'utang', label: 'Utang', icon: CreditCard },
  { id: 'goal', label: '₱500K Goal', icon: Target },
  { id: 'opex', label: 'OPEX', icon: Receipt },
  { id: 'live', label: 'Live Seller', icon: Video },
];

export function FinanceApp() {
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [signedIn, setSignedIn] = useState(!isSupabaseConfigured);
  const [userEmail, setUserEmail] = useState<string>('');
  const [tab, setTab] = useState<NavTab>('overview');
  const [data, setData] = useState<LedgerData | null>(null);
  const [toast, setToast] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  }, []);

  const refresh = useCallback(async () => {
    const ledger = await loadLedger();
    setData(ledger);
  }, []);

  const runAction = useCallback(
    async (fn: () => Promise<unknown>, successMsg: string) => {
      setErrorMsg('');
      try {
        await fn();
        await refresh();
        showToast(successMsg);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setErrorMsg(message);
        throw err;
      }
    },
    [refresh, showToast]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      refresh();
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) return;

    sb.auth.getSession().then(({ data: sessionData }) => {
      const user = sessionData.session?.user;
      setSignedIn(Boolean(user));
      setUserEmail(user?.email || '');
      setAuthChecked(true);
      if (user) refresh();
    });

    const { data: listener } = sb.auth.onAuthStateChange((_evt, session) => {
      const user = session?.user;
      setSignedIn(Boolean(user));
      setUserEmail(user?.email || '');
      if (user) refresh();
      else setData(null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [refresh]);

  async function handleSignOut() {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-sm text-[#5B687C]">
        Loading KS. Co...
      </div>
    );
  }

  if (isSupabaseConfigured && !signedIn) {
    return (
      <AuthGate
        onSignedIn={() => {
          setSignedIn(true);
          refresh();
        }}
      />
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-sm text-[#5B687C]">
        Loading accounts...
      </div>
    );
  }

  const stockSummary = computeStockSummary(
    data.stocks,
    data.sales,
    data.settings.watch_cost
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Clean Top Header + 7 Excel-Style Feature Tabs */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E3E8F0]">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          {/* Top Brand Bar + Settings Button */}
          <div className="h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#13294B] text-white flex items-center justify-center">
                <Watch className="w-4 h-4" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-bold tracking-tight text-[#13294B]">
                  KS. Co
                </span>
                <span className="text-xs text-[#5B687C] hidden sm:inline">
                  Business Finance
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isSupabaseConfigured ? (
                <span className="text-xs font-medium text-[#0D7A57] bg-[#ECFDF5] border border-[#BBF7D0] px-2.5 py-1 rounded-full">
                  Live Sync{userEmail ? ` (${userEmail.split('@')[0]})` : ''}
                </span>
              ) : (
                <span className="text-xs font-medium text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-full">
                  Local Preview
                </span>
              )}

              <button
                type="button"
                onClick={() => setTab('settings')}
                aria-label="Open settings"
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors ${
                  tab === 'settings'
                    ? 'bg-[#13294B] text-white border-[#13294B]'
                    : 'bg-[#F5F7FA] text-[#13294B] border-[#E3E8F0] hover:border-[#13294B]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>

              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B687C] hover:text-[#13294B] px-2.5 py-1.5 rounded-lg hover:bg-[#F5F7FA]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 7 Excel-Style Feature Tabs */}
          <nav
            aria-label="KS. Co Finance Sheets"
            role="tablist"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px pt-1"
          >
            {EXCEL_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              const label =
                item.id === 'goal' ? data.settings.savings_goal_name : item.label;
              return (
                <button
                  key={item.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-sm font-medium border-b-2 transition-colors shrink-0 min-h-[44px] ${
                    active
                      ? 'border-[#13294B] text-[#13294B] bg-[#F5F7FA]/70 rounded-t-lg'
                      : 'border-transparent text-[#5B687C] hover:text-[#13294B] hover:bg-[#F5F7FA]/40 rounded-t-lg'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1060px] mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {errorMsg && (
          <div
            role="alert"
            className="mb-6 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-xl flex items-start justify-between gap-3 text-sm"
          >
            <div>
              <strong className="font-semibold block">Hindi ma-save sa database:</strong>
              <span className="text-xs break-all">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              className="text-xs font-semibold underline shrink-0"
            >
              Close
            </button>
          </div>
        )}
        {tab === 'overview' && (
          <OverviewView
            data={data}
            onNavigate={setTab}
            onReleasePayday={async (p1, p2, date, notes) => {
              await runAction(
                () =>
                  addSalaryPayout({
                    payout_date: date,
                    partner_1_amount: p1,
                    partner_2_amount: p2,
                    notes,
                  }),
                'Kinsenas salary released!'
              );
            }}
            onSaveBankGuide={async (updated: BusinessSettings) => {
              await runAction(() => saveSettings(updated), 'Bank guide & notepad saved!');
            }}
          />
        )}

        {tab === 'closing' && (
          <NightlyClosingView
            settings={data.settings}
            sales={data.sales}
            currentAvgCost={stockSummary.currentAvgCost}
            remainingStock={stockSummary.remainingQty}
            onAddSale={async (sale: Omit<DailySale, 'id'>) => {
              await runAction(() => addSale(sale), 'Sale saved with locked capital!');
            }}
            onUpdateSaleDate={async (id, newDate) => {
              await runAction(() => updateSaleDate(id, newDate), `Moved entry to ${newDate}.`);
            }}
            onToggleTransferred={async (id, transferred) => {
              await runAction(
                () => toggleSaleTransferred(id, transferred),
                transferred ? 'Marked as transferred.' : 'Marked as pending.'
              );
            }}
            onDeleteSale={async (id) => {
              await runAction(() => deleteSale(id), 'Sale deleted.');
            }}
          />
        )}

        {tab === 'stocks' && (
          <StocksView
            data={data}
            onAddStock={async (entry: Omit<StockBatch, 'id'>) => {
              await runAction(
                () => addStockBatch(entry),
                'Stock batch added! New avg cost ready for future sales.'
              );
            }}
            onDeleteStock={async (id) => {
              await runAction(() => deleteStockBatch(id), 'Stock batch deleted.');
            }}
            onAddAudit={async (entry: Omit<InventoryAudit, 'id'>) => {
              await runAction(() => addAudit(entry), 'Sunday stock count saved!');
            }}
            onDeleteAudit={async (id) => {
              await runAction(() => deleteAudit(id), 'Audit deleted.');
            }}
          />
        )}

        {tab === 'utang' && (
          <UtangView
            data={data}
            onAddUtang={async (entry: Omit<UtangEntry, 'id'>) => {
              await runAction(() => addUtang(entry), 'Utang entry saved!');
            }}
            onDeleteUtang={async (id) => {
              await runAction(() => deleteUtang(id), 'Entry deleted.');
            }}
          />
        )}

        {tab === 'goal' && (
          <GoalView
            data={data}
            onAddDeposit={async (entry: Omit<GoalDeposit, 'id'>) => {
              await runAction(() => addGoalDeposit(entry), 'Extra deposit added to goal!');
            }}
            onDeleteDeposit={async (id) => {
              await runAction(() => deleteGoalDeposit(id), 'Deposit deleted.');
            }}
          />
        )}

        {tab === 'opex' && (
          <OpexView
            data={data}
            onAddOpex={async (entry: Omit<OpexExpense, 'id'>) => {
              await runAction(() => addOpex(entry), 'OPEX expense added!');
            }}
            onDeleteOpex={async (id) => {
              await runAction(() => deleteOpex(id), 'Expense deleted.');
            }}
          />
        )}

        {tab === 'live' && (
          <LiveSellerView
            data={data}
            onAddShift={async (entry: Omit<LiveSellerShift, 'id'>) => {
              await runAction(() => addShift(entry), 'Live shift logged!');
            }}
            onTogglePaid={async (id, status) => {
              await runAction(
                () => toggleShiftPaid(id, status),
                status === 'paid' ? 'Marked as paid.' : 'Marked as unpaid.'
              );
            }}
            onDeleteShift={async (id) => {
              await runAction(() => deleteShift(id), 'Shift deleted.');
            }}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            settings={data.settings}
            onSaveSettings={async (s: BusinessSettings) => {
              await runAction(() => saveSettings(s), 'Settings saved!');
            }}
            onResetLocal={(empty) => {
              const fresh = resetLocalDemo(empty);
              setData(fresh);
              showToast(empty ? 'Cleared sample data!' : 'Sample data restored.');
            }}
          />
        )}
      </main>

      {/* Clean Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-40 bg-[#13294B] text-white text-sm font-medium px-4 py-3 rounded-lg shadow-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
