import {
  BusinessSettings,
  DailySale,
  DistributionMethod,
  LedgerData,
  LiveSellerShift,
  PaymentMethod,
  StockBatch,
} from './types';

export interface StockSummary {
  totalBoughtQty: number;
  totalBoughtCost: number;
  totalSoldQty: number;
  totalLockedCapitalSold: number;
  remainingQty: number;
  remainingValue: number;
  currentAvgCost: number;
}

/**
 * Moving Weighted Average Cost:
 * Current Avg Cost = (Total Stock Cost Bought - Total Locked Capital of Past Sales)
 *                    / (Total Stock Qty Bought - Total Qty Sold)
 * Past sales keep their locked capital forever; ONLY future sales use the new avg cost!
 */
export function computeStockSummary(
  stocks: StockBatch[],
  sales: DailySale[],
  fallbackCost: number
): StockSummary {
  const totalBoughtQty = stocks.reduce((sum, b) => sum + b.quantity, 0);
  const totalBoughtCost = stocks.reduce((sum, b) => sum + b.total_cost, 0);

  const totalSoldQty = sales.reduce((sum, s) => sum + s.quantity, 0);
  const totalLockedCapitalSold = sales.reduce((sum, s) => sum + s.capital, 0);

  const remainingQty = totalBoughtQty - totalSoldQty;
  const remainingValue = Math.max(0, totalBoughtCost - totalLockedCapitalSold);

  let currentAvgCost = fallbackCost;
  if (remainingQty > 0 && remainingValue > 0) {
    currentAvgCost = remainingValue / remainingQty;
  } else if (stocks.length > 0 && stocks[0].unit_cost > 0) {
    currentAvgCost = stocks[0].unit_cost;
  }

  return {
    totalBoughtQty,
    totalBoughtCost,
    totalSoldQty,
    totalLockedCapitalSold,
    remainingQty,
    remainingValue,
    currentAvgCost: Math.round(currentAvgCost * 100) / 100,
  };
}

export interface SaleSplit {
  fees: number;          // Total Price - What You Earned
  capital: number;       // Locked Capital -> Account 1 (Puhunan)
  profit: number;        // What You Earned - Capital
  utangFund: number;     // 35% of Profit -> Account 3
  opexFund: number;      // 25% of Profit -> Account 2
  reserveFund: number;   // 10% of Profit -> Account 3
  goalFund: number;      // 10% of Profit -> Account 3 (₱500K Goal)
  partner1Salary: number; // 10% of Profit -> Kinsenas
  partner2Salary: number; // 10% of Profit -> Kinsenas
}

export function computeSaleSplit(
  sale: Pick<DailySale, 'total_price' | 'what_you_earned' | 'capital'>,
  s: BusinessSettings
): SaleSplit {
  const fees = Math.max(0, sale.total_price - sale.what_you_earned);
  const capital = sale.capital;
  const profit = sale.what_you_earned - capital;
  const dist = Math.max(0, profit);

  const utangFund = dist * s.utang_pct;
  const opexFund = dist * s.opex_pct;
  const reserveFund = dist * s.reserve_pct;
  const goalFund = dist * s.goal_pct;
  const totalSalary = dist * s.salary_pct;

  return {
    fees,
    capital,
    profit,
    utangFund,
    opexFund,
    reserveFund,
    goalFund,
    partner1Salary: totalSalary / 2,
    partner2Salary: totalSalary / 2,
  };
}

export interface ShiftMetrics {
  rtsRate: number;
  basePay: number;
  commission: number;
  totalPay: number;
  estNetProfitAfterPay: number;
  quotaStatus: 'hit_target' | 'break_even' | 'below_quota';
}

export function computeShiftMetrics(
  shift: LiveSellerShift,
  s: BusinessSettings,
  currentAvgCost: number
): ShiftMetrics {
  const rtsRate =
    shift.checked_out_qty > 0 ? shift.rts_qty / shift.checked_out_qty : 0;
  const basePay = shift.hours_live > 0 ? s.live_seller_base_pay : 0;
  const commission = shift.delivered_qty * s.live_seller_commission;
  const totalPay = basePay + commission;

  // Avg of 169, 199, 219, 249, 299 = ₱227, est. ~13% TikTok fee -> ~₱197 net before capital
  const estEarnedPerWatch = 227 * 0.87;
  const estNetProfitAfterPay =
    shift.hours_live > 0
      ? shift.delivered_qty * (estEarnedPerWatch - currentAvgCost) - totalPay
      : 0;

  let quotaStatus: ShiftMetrics['quotaStatus'] = 'below_quota';
  if (shift.delivered_qty >= 12) quotaStatus = 'hit_target';
  else if (shift.delivered_qty >= 6) quotaStatus = 'break_even';

  return {
    rtsRate,
    basePay,
    commission,
    totalPay,
    estNetProfitAfterPay,
    quotaStatus,
  };
}

export interface PendingBuckets {
  puhunan: number;
  opex: number;
  utang: number;
  reserve: number;
  goal: number;
  salary: number;
  total: number;
}

export interface DistributionPlan {
  effectiveAmount: number;
  puhunan_amount: number;
  opex_amount: number;
  utang_amount: number;
  reserve_amount: number;
  goal_amount: number;
  salary_amount: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeCashDistributionPlan(
  inputAmount: number,
  pending: PendingBuckets,
  method: DistributionMethod
): DistributionPlan {
  const effectiveAmount = round2(Math.max(0, Math.min(inputAmount, pending.total)));
  if (effectiveAmount <= 0 || pending.total <= 0) {
    return {
      effectiveAmount: 0,
      puhunan_amount: 0,
      opex_amount: 0,
      utang_amount: 0,
      reserve_amount: 0,
      goal_amount: 0,
      salary_amount: 0,
    };
  }

  let puhunan = 0;
  let opex = 0;
  let utang = 0;
  let reserve = 0;
  let goal = 0;
  let salary = 0;

  if (method === 'puhunan_first') {
    puhunan = round2(Math.min(effectiveAmount, pending.puhunan));
    const leftover = round2(effectiveAmount - puhunan);
    const pendingProfitTotal = round2(
      pending.opex + pending.utang + pending.reserve + pending.goal + pending.salary
    );

    if (leftover > 0 && pendingProfitTotal > 0) {
      const ratio = leftover / pendingProfitTotal;
      opex = round2(pending.opex * ratio);
      utang = round2(pending.utang * ratio);
      reserve = round2(pending.reserve * ratio);
      goal = round2(pending.goal * ratio);
      salary = round2(leftover - (opex + utang + reserve + goal));
      if (salary < 0) salary = 0;
    }
  } else {
    // Proportional split across all pending buckets
    const ratio = effectiveAmount / pending.total;
    puhunan = round2(pending.puhunan * ratio);
    opex = round2(pending.opex * ratio);
    utang = round2(pending.utang * ratio);
    reserve = round2(pending.reserve * ratio);
    goal = round2(pending.goal * ratio);
    salary = round2(effectiveAmount - (puhunan + opex + utang + reserve + goal));
    if (salary < 0) salary = 0;
  }

  return {
    effectiveAmount,
    puhunan_amount: puhunan,
    opex_amount: opex,
    utang_amount: utang,
    reserve_amount: reserve,
    goal_amount: goal,
    salary_amount: salary,
  };
}

export function computeDashboardSummary(data: LedgerData) {
  const {
    settings,
    stocks,
    sales,
    utang,
    goalDeposits,
    opex,
    shifts,
    payouts,
    distributions = [],
  } = data;
  const stockSummary = computeStockSummary(stocks, sales, settings.watch_cost);

  let totalQty = 0;
  let totalGrossSales = 0;
  let totalWhatYouEarned = 0;
  let totalFees = 0;
  let acct1Puhunan = 0;
  let totalProfit = 0;
  let totalUtangFunded = 0;
  let totalOpexFunded = 0;
  let acct3Reserve = 0;
  let goalFundedFromSales = 0;
  let totalPartner1Accrued = 0;
  let totalPartner2Accrued = 0;
  let pendingTransfersCount = 0;

  const paymentTotals: Record<PaymentMethod, number> = {
    Cash: 0,
    GCash: 0,
    COD: 0,
    Bank: 0,
  };

  for (const sale of sales) {
    const sp = computeSaleSplit(sale, settings);
    totalQty += sale.quantity;
    totalGrossSales += sale.total_price;
    totalWhatYouEarned += sale.what_you_earned;
    totalFees += sp.fees;
    acct1Puhunan += sp.capital;
    totalProfit += sp.profit;
    totalUtangFunded += sp.utangFund;
    totalOpexFunded += sp.opexFund;
    acct3Reserve += sp.reserveFund;
    goalFundedFromSales += sp.goalFund;
    totalPartner1Accrued += sp.partner1Salary;
    totalPartner2Accrued += sp.partner2Salary;
    if (!sale.transferred) pendingTransfersCount += 1;
    if (sale.payment_method in paymentTotals) {
      paymentTotals[sale.payment_method] += sale.what_you_earned;
    }
  }

  const totalOpexSpent = opex.reduce((sum, e) => sum + e.amount, 0);

  let totalDeliveredShifts = 0;
  let totalLiveSellerPay = 0;
  let paidLiveSellerPay = 0;
  let totalLiveSellerProfit = 0;
  let pendingLiveSellerPay = 0;
  for (const sh of shifts) {
    const m = computeShiftMetrics(sh, settings, stockSummary.currentAvgCost);
    totalDeliveredShifts += sh.delivered_qty;
    totalLiveSellerPay += m.totalPay;
    totalLiveSellerProfit += m.estNetProfitAfterPay;
    if (sh.payout_status === 'paid') paidLiveSellerPay += m.totalPay;
    else pendingLiveSellerPay += m.totalPay;
  }

  // Account 2 pays both Business OPEX and Live Seller Payroll (tracked separately!)
  const acct2OpexBalance = totalOpexFunded - totalOpexSpent - paidLiveSellerPay;

  const monthlyUtangPaid = utang
    .filter((u) => u.utang_type === 'monthly_3500')
    .reduce((sum, u) => sum + u.amount, 0);
  const sinking10kSaved = utang
    .filter((u) => u.utang_type === 'sinking_10k')
    .reduce((sum, u) => sum + u.amount, 0);
  const utangFundUnallocated = totalUtangFunded - monthlyUtangPaid - sinking10kSaved;
  const acct3UtangCash = utangFundUnallocated + sinking10kSaved;

  const extraGoalDeposits = goalDeposits.reduce((sum, g) => sum + g.amount, 0);
  const goalTotalSaved = goalFundedFromSales + extraGoalDeposits;
  const goalRemaining = Math.max(0, settings.savings_goal_target - goalTotalSaved);
  const goalProgressPct = Math.min(
    1,
    settings.savings_goal_target > 0 ? goalTotalSaved / settings.savings_goal_target : 0
  );

  // Account 3 physical total = Utang Cash (unallocated + 10k ipon) + Reserve + ₱500K Goal Saved
  const acct3TotalCash = acct3UtangCash + acct3Reserve + goalTotalSaved;

  const sinking10kMonthlyTarget =
    Math.ceil(
      settings.callable_utang_total / Math.max(1, settings.callable_utang_months) / 100
    ) * 100;
  const totalMonthlyUtangTarget = settings.monthly_utang_target + sinking10kMonthlyTarget;
  const weeklyUtangTarget = totalMonthlyUtangTarget / 4;
  const sinking10kRemaining = Math.max(0, settings.callable_utang_total - sinking10kSaved);
  const sinking10kProgressPct = Math.min(
    1,
    settings.callable_utang_total > 0 ? sinking10kSaved / settings.callable_utang_total : 0
  );

  const partner1PaidOut = payouts.reduce((sum, p) => sum + p.partner_1_amount, 0);
  const partner2PaidOut = payouts.reduce((sum, p) => sum + p.partner_2_amount, 0);
  const partner1Available = totalPartner1Accrued - partner1PaidOut;
  const partner2Available = totalPartner2Accrued - partner2PaidOut;

  // Cash Distributions (Already Deposited / Remitted vs Pending to Distribute)
  const puhunanDistributed = distributions.reduce((sum, d) => sum + d.puhunan_amount, 0);
  const opexDistributed = distributions.reduce((sum, d) => sum + d.opex_amount, 0);
  const utangDistributed = distributions.reduce((sum, d) => sum + d.utang_amount, 0);
  const reserveDistributed = distributions.reduce((sum, d) => sum + d.reserve_amount, 0);
  const goalDistributed = distributions.reduce((sum, d) => sum + d.goal_amount, 0);
  const salaryDistributed = distributions.reduce((sum, d) => sum + d.salary_amount, 0);
  const totalDistributed = distributions.reduce((sum, d) => sum + d.amount, 0);

  const pendingPuhunan = round2(Math.max(0, acct1Puhunan - puhunanDistributed));
  const pendingOpex = round2(Math.max(0, totalOpexFunded - opexDistributed));
  const pendingUtang = round2(Math.max(0, totalUtangFunded - utangDistributed));
  const pendingReserve = round2(Math.max(0, acct3Reserve - reserveDistributed));
  const pendingGoal = round2(Math.max(0, goalFundedFromSales - goalDistributed));
  const pendingSalary = round2(
    Math.max(0, totalPartner1Accrued + totalPartner2Accrued - salaryDistributed)
  );
  const pendingAcct3 = round2(pendingUtang + pendingReserve + pendingGoal);
  const totalPendingToDistribute = round2(
    pendingPuhunan + pendingOpex + pendingAcct3 + pendingSalary
  );

  const pendingBuckets: PendingBuckets = {
    puhunan: pendingPuhunan,
    opex: pendingOpex,
    utang: pendingUtang,
    reserve: pendingReserve,
    goal: pendingGoal,
    salary: pendingSalary,
    total: totalPendingToDistribute,
  };

  const acct3Deposited = round2(utangDistributed + reserveDistributed + goalDistributed);

  return {
    stockSummary,
    totalQty,
    totalGrossSales,
    totalWhatYouEarned,
    totalFees,
    acct1Puhunan,
    totalProfit,
    totalUtangFunded,
    totalOpexFunded,
    totalOpexSpent,
    paidLiveSellerPay,
    acct2OpexBalance,
    acct3UtangCash,
    acct3Reserve,
    acct3TotalCash,
    utangFundUnallocated,
    monthlyUtangPaid,
    sinking10kSaved,
    sinking10kRemaining,
    sinking10kProgressPct,
    sinking10kMonthlyTarget,
    totalMonthlyUtangTarget,
    weeklyUtangTarget,
    goalFundedFromSales,
    extraGoalDeposits,
    goalTotalSaved,
    goalRemaining,
    goalProgressPct,
    partner1Available,
    partner2Available,
    pendingTransfersCount,
    paymentTotals,
    totalDeliveredShifts,
    totalLiveSellerPay,
    pendingLiveSellerPay,
    totalLiveSellerProfit,
    // Pending vs Deposited tracking
    puhunanDistributed,
    opexDistributed,
    utangDistributed,
    reserveDistributed,
    goalDistributed,
    salaryDistributed,
    acct3Deposited,
    totalDistributed,
    pendingPuhunan,
    pendingOpex,
    pendingUtang,
    pendingReserve,
    pendingGoal,
    pendingAcct3,
    pendingSalary,
    totalPendingToDistribute,
    pendingBuckets,
  };
}

export function formatPeso(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-₱${formatted}` : `₱${formatted}`;
}

export function formatPct(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface KinsenasInfo {
  periodLabel: string;
  nextPaydayLabel: string;
  daysLeft: number;
  isPaydayToday: boolean;
}

export function getKinsenasInfo(now = new Date()): KinsenasInfo {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const monthName = now.toLocaleString('en-US', { month: 'short' });
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const endPaydayDay = Math.min(30, lastDayOfMonth);

  if (day <= 15) {
    const daysLeft = 15 - day;
    return {
      periodLabel: `${monthName} 1–15 Kinsenas`,
      nextPaydayLabel: `${monthName} 15`,
      daysLeft,
      isPaydayToday: day === 15,
    };
  }

  if (day <= endPaydayDay) {
    const daysLeft = endPaydayDay - day;
    return {
      periodLabel: `${monthName} 16–${endPaydayDay} Kinsenas`,
      nextPaydayLabel: `${monthName} ${endPaydayDay}`,
      daysLeft,
      isPaydayToday: day === endPaydayDay,
    };
  }

  const nextMonthDate = new Date(year, month + 1, 15);
  const nextMonthName = nextMonthDate.toLocaleString('en-US', { month: 'short' });
  const msDiff =
    Date.UTC(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), 15) -
    Date.UTC(year, month, day);
  const daysLeft = Math.max(1, Math.round(msDiff / 86400000));

  return {
    periodLabel: `${nextMonthName} 1–15 Kinsenas`,
    nextPaydayLabel: `${nextMonthName} 15`,
    daysLeft,
    isPaydayToday: false,
  };
}
