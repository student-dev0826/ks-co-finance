import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  BusinessSettings,
  CashDistribution,
  DailySale,
  DEFAULT_SETTINGS,
  GoalDeposit,
  InventoryAudit,
  LedgerData,
  LiveSellerShift,
  OpexExpense,
  SalaryPayout,
  StockBatch,
  UtangEntry,
} from './types';

const STORAGE_KEY = 'ks_co_finance_ledger_v3';

export function createSampleData(): LedgerData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    stocks: [
      {
        id: 'sample-stock-2',
        batch_date: '2026-12-18',
        supplier: 'Supplier B (New Arrival)',
        quantity: 100,
        unit_cost: 92,
        total_cost: 9200,
        notes: 'Sample restock @ ₱92/pc (kasama shipping) — pushes remaining avg to ₱90!',
      },
      {
        id: 'sample-stock-1',
        batch_date: '2026-12-15',
        supplier: 'Supplier A (Initial)',
        quantity: 200,
        unit_cost: 88,
        total_cost: 17600,
        notes: 'Sample initial stock @ ₱88/pc',
      },
    ],
    sales: [
      {
        id: 'sample-sale-2',
        sale_date: '2026-12-18',
        sale_type: 'online',
        quantity: 12,
        total_price: 2688,
        what_you_earned: 2310.5,
        unit_cost_snapshot: 90,
        capital: 1080,
        payment_method: 'COD',
        transferred: false,
        notes: 'Batch (3 entries) — Sample TikTok Live session',
        batch_items: [
          {
            sale_date: '2026-12-18',
            sale_type: 'online',
            quantity: 5,
            total_price: 995,
            what_you_earned: 855.5,
            unit_cost_snapshot: 90,
            capital: 450,
            payment_method: 'COD',
            notes: '5 pcs @ ₱199 TikTok Live',
          },
          {
            sale_date: '2026-12-18',
            sale_type: 'online',
            quantity: 4,
            total_price: 876,
            what_you_earned: 752,
            unit_cost_snapshot: 90,
            capital: 360,
            payment_method: 'COD',
            notes: '4 pcs @ ₱219 TikTok Live',
          },
          {
            sale_date: '2026-12-18',
            sale_type: 'online',
            quantity: 3,
            total_price: 817,
            what_you_earned: 703,
            unit_cost_snapshot: 90,
            capital: 270,
            payment_method: 'GCash',
            notes: '2×₱249 + 1×₱299 late night order',
          },
        ],
      },
      {
        id: 'sample-sale-1',
        sale_date: '2026-12-17',
        sale_type: 'wholesale',
        quantity: 100,
        total_price: 9900,
        what_you_earned: 9900,
        unit_cost_snapshot: 88,
        capital: 8800,
        payment_method: 'GCash',
        transferred: true,
        notes: 'Sample wholesale 100 pcs @ ₱99 (Locked @ ₱88 capital!)',
      },
    ],
    utang: [
      {
        id: 'sample-utang-1',
        entry_date: '2026-12-18',
        utang_type: 'sinking_10k',
        period_label: 'Week 1 ipon',
        amount: 425,
        notes: 'Sample ipon sa Account 3',
      },
    ],
    goalDeposits: [],
    opex: [
      {
        id: 'sample-opex-1',
        expense_date: '2026-12-18',
        category: 'Live Seller Pay',
        description: 'Sample 4-hour live shift base pay',
        amount: 350,
        approved_both: true,
      },
    ],
    shifts: [
      {
        id: 'sample-shift-1',
        shift_date: '2026-12-18',
        seller_name: 'Live Seller 1',
        hours_live: 4.5,
        checked_out_qty: 14,
        delivered_qty: 12,
        rts_qty: 2,
        payout_status: 'pending',
        notes: '7PM–11:30PM TikTok Live',
      },
    ],
    audits: [
      {
        id: 'sample-audit-1',
        audit_date: '2026-12-18',
        expected_stock: 188,
        actual_counted: 188,
        unit_cost_snapshot: 90,
        notes: 'Sample Sunday stock count (0 variance)',
      },
    ],
    payouts: [],
    distributions: [],
  };
}

export function createEmptyData(): LedgerData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    stocks: [],
    sales: [],
    utang: [],
    goalDeposits: [],
    opex: [],
    shifts: [],
    audits: [],
    payouts: [],
    distributions: [],
  };
}

function readLocal(): LedgerData {
  if (typeof window === 'undefined') return createSampleData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
      return sample;
    }
    const parsed = JSON.parse(raw) as Partial<LedgerData>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      stocks: parsed.stocks || [],
      sales: parsed.sales || [],
      utang: parsed.utang || [],
      goalDeposits: parsed.goalDeposits || [],
      opex: parsed.opex || [],
      shifts: parsed.shifts || [],
      audits: parsed.audits || [],
      payouts: parsed.payouts || [],
      distributions: parsed.distributions || [],
    };
  } catch {
    return createSampleData();
  }
}

function writeLocal(data: LedgerData) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function genId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function loadLedger(): Promise<LedgerData> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    return readLocal();
  }

  const [
    setRes,
    stocksRes,
    salesRes,
    utangRes,
    goalRes,
    opexRes,
    shiftsRes,
    auditsRes,
    payoutsRes,
    distRes,
  ] = await Promise.all([
    sb.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    sb.from('stock_batches').select('*').order('batch_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('daily_sales').select('*').order('sale_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('utang_entries').select('*').order('entry_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('goal_deposits').select('*').order('deposit_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('opex_expenses').select('*').order('expense_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('live_seller_shifts').select('*').order('shift_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('inventory_audits').select('*').order('audit_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('salary_payouts').select('*').order('payout_date', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('cash_distributions').select('*').order('dist_date', { ascending: false }).order('created_at', { ascending: false }),
  ]);

  const rawSet = setRes.data;
  const settings: BusinessSettings = rawSet
    ? {
        id: 1,
        watch_cost: num(rawSet.watch_cost, 88),
        utang_pct: num(rawSet.utang_pct, 0.35),
        opex_pct: num(rawSet.opex_pct, 0.25),
        reserve_pct: num(rawSet.reserve_pct, 0.1),
        goal_pct: num(rawSet.goal_pct, 0.1),
        salary_pct: num(rawSet.salary_pct, 0.2),
        live_seller_base_pay: num(rawSet.live_seller_base_pay, 350),
        live_seller_commission: num(rawSet.live_seller_commission, 15),
        monthly_utang_target: num(rawSet.monthly_utang_target, 3500),
        callable_utang_total: num(rawSet.callable_utang_total, 10000),
        callable_utang_months: num(rawSet.callable_utang_months, 6),
        savings_goal_name: String(rawSet.savings_goal_name || DEFAULT_SETTINGS.savings_goal_name),
        savings_goal_target: num(rawSet.savings_goal_target, 500000),
        partner_1_name: String(rawSet.partner_1_name || 'Partner 1'),
        partner_2_name: String(rawSet.partner_2_name || 'Partner 2'),
        bank_1_name: String(rawSet.bank_1_name || DEFAULT_SETTINGS.bank_1_name),
        bank_1_note: String(rawSet.bank_1_note || DEFAULT_SETTINGS.bank_1_note),
        bank_2_name: String(rawSet.bank_2_name || DEFAULT_SETTINGS.bank_2_name),
        bank_2_note: String(rawSet.bank_2_note || DEFAULT_SETTINGS.bank_2_note),
        bank_3_name: String(rawSet.bank_3_name || DEFAULT_SETTINGS.bank_3_name),
        bank_3_note: String(rawSet.bank_3_note || DEFAULT_SETTINGS.bank_3_note),
        partner_notepad: String(rawSet.partner_notepad || ''),
      }
    : { ...DEFAULT_SETTINGS };

  return {
    settings,
    stocks: (stocksRes.data || []).map((r) => ({
      id: r.id,
      batch_date: r.batch_date,
      supplier: r.supplier || '',
      quantity: num(r.quantity),
      unit_cost: num(r.unit_cost),
      total_cost: num(r.total_cost),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    sales: (salesRes.data || []).map((r) => ({
      id: r.id,
      sale_date: r.sale_date,
      sale_type: r.sale_type === 'wholesale' ? 'wholesale' : 'online',
      quantity: num(r.quantity),
      total_price: num(r.total_price),
      what_you_earned: num(r.what_you_earned),
      unit_cost_snapshot: num(r.unit_cost_snapshot, settings.watch_cost),
      capital: num(r.capital),
      payment_method: r.payment_method || 'GCash',
      transferred: Boolean(r.transferred),
      notes: r.notes || '',
      batch_items: Array.isArray(r.batch_items) ? r.batch_items : [],
      created_at: r.created_at,
    })),
    utang: (utangRes.data || []).map((r) => ({
      id: r.id,
      entry_date: r.entry_date,
      utang_type: r.utang_type,
      period_label: r.period_label || '',
      amount: num(r.amount),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    goalDeposits: (goalRes.data || []).map((r) => ({
      id: r.id,
      deposit_date: r.deposit_date,
      amount: num(r.amount),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    opex: (opexRes.data || []).map((r) => ({
      id: r.id,
      expense_date: r.expense_date,
      category: r.category,
      description: r.description,
      amount: num(r.amount),
      approved_both: Boolean(r.approved_both),
      created_at: r.created_at,
    })),
    shifts: (shiftsRes.data || []).map((r) => ({
      id: r.id,
      shift_date: r.shift_date,
      seller_name: r.seller_name,
      hours_live: num(r.hours_live),
      checked_out_qty: num(r.checked_out_qty),
      delivered_qty: num(r.delivered_qty),
      rts_qty: num(r.rts_qty),
      payout_status: r.payout_status,
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    audits: (auditsRes.data || []).map((r) => ({
      id: r.id,
      audit_date: r.audit_date,
      expected_stock: num(r.expected_stock),
      actual_counted: num(r.actual_counted),
      unit_cost_snapshot: num(r.unit_cost_snapshot, settings.watch_cost),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    payouts: (payoutsRes.data || []).map((r) => ({
      id: r.id,
      payout_date: r.payout_date,
      partner_1_amount: num(r.partner_1_amount),
      partner_2_amount: num(r.partner_2_amount),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
    distributions: (distRes.data || []).map((r) => ({
      id: r.id,
      dist_date: r.dist_date,
      amount: num(r.amount),
      method: r.method === 'puhunan_first' ? 'puhunan_first' : 'proportional',
      puhunan_amount: num(r.puhunan_amount),
      opex_amount: num(r.opex_amount),
      utang_amount: num(r.utang_amount),
      reserve_amount: num(r.reserve_amount),
      goal_amount: num(r.goal_amount),
      salary_amount: num(r.salary_amount),
      notes: r.notes || '',
      created_at: r.created_at,
    })),
  };
}

// --- Stock Batches ---
export async function addStockBatch(entry: Omit<StockBatch, 'id'>): Promise<StockBatch> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: StockBatch = { ...entry, id: genId() };
    data.stocks = [row, ...data.stocks];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('stock_batches').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function updateStockDate(id: string, batch_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.stocks = data.stocks.map((b) => (b.id === id ? { ...b, batch_date } : b));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('stock_batches').update({ batch_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteStockBatch(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.stocks = data.stocks.filter((b) => b.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('stock_batches').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Daily Sales ---
export async function addSale(entry: Omit<DailySale, 'id'>): Promise<DailySale> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: DailySale = { ...entry, id: genId() };
    data.sales = [row, ...data.sales];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('daily_sales').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id, created_at: data.created_at };
}

export async function updateSale(
  id: string,
  updates: Omit<DailySale, 'id' | 'created_at'>
): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.sales = data.sales.map((s) => (s.id === id ? { ...s, ...updates } : s));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('daily_sales').update(updates).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateSaleDate(id: string, sale_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.sales = data.sales.map((s) => (s.id === id ? { ...s, sale_date } : s));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('daily_sales').update({ sale_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function toggleSaleTransferred(id: string, transferred: boolean): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.sales = data.sales.map((s) => (s.id === id ? { ...s, transferred } : s));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('daily_sales').update({ transferred }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteSale(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.sales = data.sales.filter((s) => s.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('daily_sales').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Utang ---
export async function addUtang(entry: Omit<UtangEntry, 'id'>): Promise<UtangEntry> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: UtangEntry = { ...entry, id: genId() };
    data.utang = [row, ...data.utang];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('utang_entries').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function updateUtangDate(id: string, entry_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.utang = data.utang.map((u) => (u.id === id ? { ...u, entry_date } : u));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('utang_entries').update({ entry_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteUtang(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.utang = data.utang.filter((u) => u.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('utang_entries').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- ₱500K Goal Extra Deposits ---
export async function addGoalDeposit(entry: Omit<GoalDeposit, 'id'>): Promise<GoalDeposit> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: GoalDeposit = { ...entry, id: genId() };
    data.goalDeposits = [row, ...data.goalDeposits];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('goal_deposits').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function updateGoalDepositDate(id: string, deposit_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.goalDeposits = data.goalDeposits.map((g) => (g.id === id ? { ...g, deposit_date } : g));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('goal_deposits').update({ deposit_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteGoalDeposit(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.goalDeposits = data.goalDeposits.filter((g) => g.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('goal_deposits').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- OPEX ---
export async function addOpex(entry: Omit<OpexExpense, 'id'>): Promise<OpexExpense> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: OpexExpense = { ...entry, id: genId() };
    data.opex = [row, ...data.opex];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('opex_expenses').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function updateOpexDate(id: string, expense_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.opex = data.opex.map((o) => (o.id === id ? { ...o, expense_date } : o));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('opex_expenses').update({ expense_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteOpex(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.opex = data.opex.filter((o) => o.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('opex_expenses').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Live Seller ---
export async function addShift(entry: Omit<LiveSellerShift, 'id'>): Promise<LiveSellerShift> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: LiveSellerShift = { ...entry, id: genId() };
    data.shifts = [row, ...data.shifts];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('live_seller_shifts').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function toggleShiftPaid(id: string, payout_status: 'pending' | 'paid'): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.shifts = data.shifts.map((s) => (s.id === id ? { ...s, payout_status } : s));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('live_seller_shifts').update({ payout_status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateShiftDate(id: string, shift_date: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.shifts = data.shifts.map((s) => (s.id === id ? { ...s, shift_date } : s));
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('live_seller_shifts').update({ shift_date }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteShift(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.shifts = data.shifts.filter((s) => s.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('live_seller_shifts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Stock Audits ---
export async function addAudit(entry: Omit<InventoryAudit, 'id'>): Promise<InventoryAudit> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: InventoryAudit = { ...entry, id: genId() };
    data.audits = [row, ...data.audits];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('inventory_audits').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

export async function deleteAudit(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.audits = data.audits.filter((a) => a.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('inventory_audits').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Kinsenas Payouts ---
export async function addSalaryPayout(entry: Omit<SalaryPayout, 'id'>): Promise<SalaryPayout> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: SalaryPayout = { ...entry, id: genId() };
    data.payouts = [row, ...data.payouts];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb.from('salary_payouts').insert(entry).select().single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id };
}

// --- Cash Distributions (Partial Remittances) ---
export async function addCashDistribution(
  entry: Omit<CashDistribution, 'id'>
): Promise<CashDistribution> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    const row: CashDistribution = { ...entry, id: genId() };
    data.distributions = [row, ...data.distributions];
    writeLocal(data);
    return row;
  }
  const { data, error } = await sb
    .from('cash_distributions')
    .insert(entry)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { ...entry, id: data.id, created_at: data.created_at };
}

export async function deleteCashDistribution(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.distributions = data.distributions.filter((d) => d.id !== id);
    writeLocal(data);
    return;
  }
  const { error } = await sb.from('cash_distributions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Settings & Bank Notepad ---
export async function saveSettings(settings: BusinessSettings): Promise<BusinessSettings> {
  const sb = getSupabaseClient();
  if (!isSupabaseConfigured || !sb) {
    const data = readLocal();
    data.settings = { ...settings, id: 1 };
    writeLocal(data);
    return data.settings;
  }
  const { error } = await sb
    .from('business_settings')
    .upsert({ ...settings, id: 1, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return { ...settings, id: 1 };
}

export function resetLocalDemo(empty = false): LedgerData {
  const fresh = empty ? createEmptyData() : createSampleData();
  writeLocal(fresh);
  return fresh;
}
