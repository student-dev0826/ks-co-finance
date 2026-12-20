export interface BusinessSettings {
  id: number;
  watch_cost: number;           // fallback cost if no stock batches exist yet
  utang_pct: number;            // 0.35
  opex_pct: number;             // 0.25
  reserve_pct: number;          // 0.10
  goal_pct: number;             // 0.10 (₱500K Goal)
  salary_pct: number;           // 0.20 (Kinsenas 10% each)
  live_seller_base_pay: number; // 350
  live_seller_commission: number; // 15
  monthly_utang_target: number; // 3500
  callable_utang_total: number; // 10000
  callable_utang_months: number; // 6
  savings_goal_name: string;    // '₱500K Goal'
  savings_goal_target: number;  // 500000
  partner_1_name: string;
  partner_2_name: string;
  bank_1_name: string;
  bank_1_note: string;
  bank_2_name: string;
  bank_2_note: string;
  bank_3_name: string;
  bank_3_note: string;
  partner_notepad: string;
}

export interface StockBatch {
  id: string;
  batch_date: string;
  supplier: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  notes: string;
  created_at?: string;
}

export type SaleType = 'online' | 'wholesale';
export type PaymentMethod = 'Cash' | 'GCash' | 'COD' | 'Bank';

export interface BatchSaleItem {
  sale_date: string;
  sale_type: SaleType;
  quantity: number;
  total_price: number;
  what_you_earned: number;
  unit_cost_snapshot: number;
  capital: number;
  payment_method: PaymentMethod;
  notes: string;
}

export interface DailySale {
  id: string;
  sale_date: string;            // Session date (editable inline in table!)
  sale_type: SaleType;          // 'online' (TikTok) or 'wholesale' (Direct)
  quantity: number;
  total_price: number;          // Gross selling price
  what_you_earned: number;      // TikTok payout / cash received (= total_price for wholesale)
  unit_cost_snapshot: number;   // LOCKED average watch cost when saved
  capital: number;              // LOCKED capital (quantity * unit_cost_snapshot)
  payment_method: PaymentMethod;
  transferred: boolean;
  notes: string;
  batch_items?: BatchSaleItem[];
  created_at?: string;
}

export type UtangType = 'monthly_3500' | 'sinking_10k';

export interface UtangEntry {
  id: string;
  entry_date: string;
  utang_type: UtangType;
  period_label: string;
  amount: number;
  notes: string;
  created_at?: string;
}

export interface GoalDeposit {
  id: string;
  deposit_date: string;
  amount: number;
  notes: string;
  created_at?: string;
}

export interface OpexExpense {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  approved_both: boolean;
  created_at?: string;
}

export interface LiveSellerShift {
  id: string;
  shift_date: string;
  seller_name: string;
  hours_live: number;
  checked_out_qty: number;
  delivered_qty: number;
  rts_qty: number;
  payout_status: 'pending' | 'paid';
  notes: string;
  created_at?: string;
}

export interface InventoryAudit {
  id: string;
  audit_date: string;
  expected_stock: number;
  actual_counted: number;
  unit_cost_snapshot: number;
  notes: string;
  created_at?: string;
}

export interface SalaryPayout {
  id: string;
  payout_date: string;
  partner_1_amount: number;
  partner_2_amount: number;
  notes: string;
  created_at?: string;
}

export type DistributionMethod = 'proportional' | 'puhunan_first';

export interface CashDistribution {
  id: string;
  dist_date: string;
  amount: number;
  method: DistributionMethod;
  puhunan_amount: number;
  opex_amount: number;
  utang_amount: number;
  reserve_amount: number;
  goal_amount: number;
  salary_amount: number;
  notes: string;
  created_at?: string;
}

export interface LedgerData {
  settings: BusinessSettings;
  stocks: StockBatch[];
  sales: DailySale[];
  utang: UtangEntry[];
  goalDeposits: GoalDeposit[];
  opex: OpexExpense[];
  shifts: LiveSellerShift[];
  audits: InventoryAudit[];
  payouts: SalaryPayout[];
  distributions: CashDistribution[];
}

export const DEFAULT_SETTINGS: BusinessSettings = {
  id: 1,
  watch_cost: 88,
  utang_pct: 0.35,
  opex_pct: 0.25,
  reserve_pct: 0.1,
  goal_pct: 0.1,
  salary_pct: 0.2,
  live_seller_base_pay: 350,
  live_seller_commission: 15,
  monthly_utang_target: 3500,
  callable_utang_total: 10000,
  callable_utang_months: 6,
  savings_goal_name: '₱500K Goal',
  savings_goal_target: 500000,
  partner_1_name: 'Partner 1',
  partner_2_name: 'Partner 2',
  bank_1_name: 'Account 1 (Puhunan Bank)',
  bank_1_note: '100% Capital — Pang-restock lang, bawal galawin.',
  bank_2_name: 'Account 2 (OPEX Bank)',
  bank_2_note: '25% Profit — Live seller, boxes, bubble wrap, ads, internet.',
  bank_3_name: 'Account 3 (Utang, Reserve & ₱500K)',
  bank_3_note: 'Stash 1: Utang (35%) | Stash 2: Reserve (10%) | Stash 3: ₱500K Goal (10%).',
  partner_notepad: 'Ilagay dito ang reminders, bank account last 4 digits, o supplier notes n’yong dalawa.',
};
