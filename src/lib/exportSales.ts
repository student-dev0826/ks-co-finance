import { computeSaleSplit, formatPct, formatPeso } from './finance';
import { BatchSaleItem, BusinessSettings, DailySale } from './types';

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csvBody = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
  // UTF-8 BOM ensures Microsoft Excel opens ₱ and special characters cleanly
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printHtmlDocument(html: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1500);
  }, 250);
}

const PRINT_STYLES = `
  @page { size: landscape; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Arial, sans-serif;
    color: #13294B;
    margin: 0;
    padding: 0;
    font-size: 12px;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 2px solid #13294B;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .brand { font-size: 20px; font-weight: 700; }
  .subtitle { font-size: 12px; color: #5B687C; margin-top: 2px; }
  .meta { text-align: right; font-size: 11px; color: #5B687C; }
  .summary-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-bottom: 16px;
  }
  .summary-box {
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    padding: 10px;
    background: #F8FAFC;
  }
  .summary-box .lbl { font-size: 10px; color: #5B687C; font-weight: 600; }
  .summary-box .val { font-size: 15px; font-weight: 700; margin-top: 4px; }
  .summary-box .sub { font-size: 10px; color: #5B687C; margin-top: 2px; }
  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  th, td {
    border: 1px solid #CBD5E1;
    padding: 7px 8px;
    text-align: left;
  }
  th {
    background: #13294B;
    color: #FFFFFF;
    font-size: 11px;
    font-weight: 600;
  }
  .num { text-align: right; white-space: nowrap; }
  .center { text-align: center; }
  .green { color: #0D7A57; font-weight: 600; }
  .amber { color: #B45309; }
  tfoot td {
    background: #EEF2F6;
    font-weight: 700;
    border-top: 2px solid #13294B;
  }
  .footer {
    margin-top: 14px;
    font-size: 10px;
    color: #5B687C;
    display: flex;
    justify-content: space-between;
  }
`;

export function exportSalesLogToExcel(
  sales: DailySale[],
  settings: BusinessSettings,
  filterLabel: string
) {
  const header = [
    'Date',
    'Mode',
    'Payment Method',
    'Quantity',
    'Total Price (PHP)',
    'What You Earned (PHP)',
    'Fees (PHP)',
    'Cost per Watch (PHP)',
    `Capital - ${settings.bank_1_name} (PHP)`,
    'Net Profit (PHP)',
    `OPEX ${formatPct(settings.opex_pct)} - ${settings.bank_2_name} (PHP)`,
    `Utang ${formatPct(settings.utang_pct)} (PHP)`,
    `Reserve ${formatPct(settings.reserve_pct)} (PHP)`,
    `${settings.savings_goal_name} ${formatPct(settings.goal_pct)} (PHP)`,
    `Kinsenas Sahod ${formatPct(settings.salary_pct)} (PHP)`,
    'Bank Transferred',
    'Notes',
  ];

  let tQty = 0,
    tPrice = 0,
    tEarned = 0,
    tFees = 0,
    tCap = 0,
    tProfit = 0,
    tOpex = 0,
    tUtang = 0,
    tRes = 0,
    tGoal = 0,
    tSal = 0;

  const dataRows = sales.map((s) => {
    const sp = computeSaleSplit(s, settings);
    tQty += s.quantity;
    tPrice += s.total_price;
    tEarned += s.what_you_earned;
    tFees += sp.fees;
    tCap += sp.capital;
    tProfit += sp.profit;
    tOpex += sp.opexFund;
    tUtang += sp.utangFund;
    tRes += sp.reserveFund;
    tGoal += sp.goalFund;
    tSal += sp.partner1Salary + sp.partner2Salary;

    return [
      s.sale_date,
      s.sale_type === 'wholesale' ? 'Wholesale' : 'Online',
      s.payment_method,
      s.quantity,
      s.total_price.toFixed(2),
      s.what_you_earned.toFixed(2),
      sp.fees.toFixed(2),
      s.unit_cost_snapshot.toFixed(2),
      sp.capital.toFixed(2),
      sp.profit.toFixed(2),
      sp.opexFund.toFixed(2),
      sp.utangFund.toFixed(2),
      sp.reserveFund.toFixed(2),
      sp.goalFund.toFixed(2),
      (sp.partner1Salary + sp.partner2Salary).toFixed(2),
      s.transferred ? 'Done' : 'Pending',
      s.notes || '',
    ];
  });

  const totalRow = [
    'TOTAL',
    '',
    '',
    tQty,
    tPrice.toFixed(2),
    tEarned.toFixed(2),
    tFees.toFixed(2),
    '',
    tCap.toFixed(2),
    tProfit.toFixed(2),
    tOpex.toFixed(2),
    tUtang.toFixed(2),
    tRes.toFixed(2),
    tGoal.toFixed(2),
    tSal.toFixed(2),
    '',
    `${sales.length} record(s)`,
  ];

  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadCsv(`KS_Co_Sales_Log_${safeLabel}.csv`, [header, ...dataRows, totalRow]);
}

export function printSalesLog(
  sales: DailySale[],
  settings: BusinessSettings,
  filterLabel: string
) {
  let tQty = 0,
    tPrice = 0,
    tEarned = 0,
    tFees = 0,
    tCap = 0,
    tProfit = 0,
    tOpex = 0,
    tUtang = 0,
    tRes = 0,
    tGoal = 0,
    tSal = 0;

  const rowsHtml = sales
    .map((s) => {
      const sp = computeSaleSplit(s, settings);
      tQty += s.quantity;
      tPrice += s.total_price;
      tEarned += s.what_you_earned;
      tFees += sp.fees;
      tCap += sp.capital;
      tProfit += sp.profit;
      tOpex += sp.opexFund;
      tUtang += sp.utangFund;
      tRes += sp.reserveFund;
      tGoal += sp.goalFund;
      tSal += sp.partner1Salary + sp.partner2Salary;

      return `
        <tr>
          <td>${escapeHtml(s.sale_date)}</td>
          <td>${s.sale_type === 'wholesale' ? 'Wholesale' : 'Online'} (${escapeHtml(s.payment_method)})</td>
          <td class="num">${s.quantity}</td>
          <td class="num">${formatPeso(s.total_price)}</td>
          <td class="num">${formatPeso(s.what_you_earned)}</td>
          <td class="num amber">${formatPeso(sp.fees)}</td>
          <td class="num green">${formatPeso(sp.capital)}</td>
          <td class="num green">${formatPeso(sp.profit)}</td>
          <td class="center">${s.transferred ? 'Done' : 'Pending'}</td>
          <td>${escapeHtml(s.notes || '-')}</td>
        </tr>
      `;
    })
    .join('');

  const printedAt = new Date().toLocaleString('en-PH');
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KS. Co — Sales Log (${escapeHtml(filterLabel)})</title>
  <style>${PRINT_STYLES}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">KS. Co — Sales Log Report</div>
      <div class="subtitle">Session filter: ${escapeHtml(filterLabel)} (${sales.length} ${sales.length === 1 ? 'record' : 'records'})</div>
    </div>
    <div class="meta">Printed: ${escapeHtml(printedAt)}</div>
  </div>

  <div class="summary-grid">
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_1_name)} (Puhunan)</div>
      <div class="val green">${formatPeso(tCap)}</div>
      <div class="sub">100% Locked Capital</div>
    </div>
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_2_name)} (OPEX)</div>
      <div class="val">${formatPeso(tOpex)}</div>
      <div class="sub">${formatPct(settings.opex_pct)} of Net Profit</div>
    </div>
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_3_name)}</div>
      <div class="val amber">${formatPeso(tUtang + tRes + tGoal)}</div>
      <div class="sub">Utang ${formatPeso(tUtang)} | Res ${formatPeso(tRes)} | 500K ${formatPeso(tGoal)}</div>
    </div>
    <div class="summary-box">
      <div class="lbl">Kinsenas Sahod (${formatPct(settings.salary_pct)})</div>
      <div class="val">${formatPeso(tSal)}</div>
      <div class="sub">${formatPeso(tSal / 2)} each partner</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Mode / Payment</th>
        <th class="num">Qty</th>
        <th class="num">Total Price</th>
        <th class="num">Earned</th>
        <th class="num">Fees</th>
        <th class="num">Capital</th>
        <th class="num">Net Profit</th>
        <th class="center">Bank</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="2">TOTAL</td>
        <td class="num">${tQty}</td>
        <td class="num">${formatPeso(tPrice)}</td>
        <td class="num">${formatPeso(tEarned)}</td>
        <td class="num amber">${formatPeso(tFees)}</td>
        <td class="num green">${formatPeso(tCap)}</td>
        <td class="num green">${formatPeso(tProfit)}</td>
        <td colspan="2"></td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <span>KS. Co Private Business Finance</span>
    <span>Profit Split: Utang ${formatPct(settings.utang_pct)} | OPEX ${formatPct(settings.opex_pct)} | Reserve ${formatPct(settings.reserve_pct)} | ${escapeHtml(settings.savings_goal_name)} ${formatPct(settings.goal_pct)} | Kinsenas ${formatPct(settings.salary_pct)}</span>
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}

export function exportBatchToExcel(
  sale: DailySale,
  items: BatchSaleItem[],
  settings: BusinessSettings
) {
  const header = [
    '#',
    'Date',
    'Mode',
    'Payment Method',
    'Quantity',
    'Total Price (PHP)',
    'What You Earned (PHP)',
    'Fees (PHP)',
    'Cost/pc (PHP)',
    'Capital (PHP)',
    'Profit (PHP)',
    'Notes',
  ];

  const rows = items.map((it, idx) => {
    const sp = computeSaleSplit(it, settings);
    return [
      idx + 1,
      it.sale_date || sale.sale_date,
      it.sale_type === 'wholesale' ? 'Wholesale' : 'Online',
      it.payment_method,
      it.quantity,
      it.total_price.toFixed(2),
      it.what_you_earned.toFixed(2),
      sp.fees.toFixed(2),
      it.unit_cost_snapshot.toFixed(2),
      sp.capital.toFixed(2),
      sp.profit.toFixed(2),
      it.notes || '',
    ];
  });

  const batchSplit = computeSaleSplit(sale, settings);
  const totalRow = [
    'TOTAL',
    sale.sale_date,
    '',
    '',
    sale.quantity,
    sale.total_price.toFixed(2),
    sale.what_you_earned.toFixed(2),
    batchSplit.fees.toFixed(2),
    '',
    batchSplit.capital.toFixed(2),
    batchSplit.profit.toFixed(2),
    `${items.length} order(s)`,
  ];

  downloadCsv(`KS_Co_Batch_${sale.sale_date}.csv`, [header, ...rows, totalRow]);
}

export function printBatchDetails(
  sale: DailySale,
  items: BatchSaleItem[],
  settings: BusinessSettings
) {
  const batchSplit = computeSaleSplit(sale, settings);
  const rowsHtml = items
    .map((it, idx) => {
      const sp = computeSaleSplit(it, settings);
      return `
        <tr>
          <td class="center">${idx + 1}</td>
          <td>${it.sale_type === 'wholesale' ? 'Wholesale' : 'Online'} (${escapeHtml(it.payment_method)})</td>
          <td class="num">${it.quantity}</td>
          <td class="num">${formatPeso(it.total_price)}</td>
          <td class="num">${formatPeso(it.what_you_earned)}</td>
          <td class="num amber">${formatPeso(sp.fees)}</td>
          <td class="num green">${formatPeso(sp.capital)}</td>
          <td class="num green">${formatPeso(sp.profit)}</td>
          <td>${escapeHtml(it.notes || '-')}</td>
        </tr>
      `;
    })
    .join('');

  const printedAt = new Date().toLocaleString('en-PH');
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KS. Co — Batch Details (${escapeHtml(sale.sale_date)})</title>
  <style>${PRINT_STYLES}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">KS. Co — Batch Sales Breakdown</div>
      <div class="subtitle">Session Date: ${escapeHtml(sale.sale_date)} (${items.length} ${items.length === 1 ? 'order' : 'orders'})</div>
    </div>
    <div class="meta">Printed: ${escapeHtml(printedAt)}</div>
  </div>

  <div class="summary-grid">
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_1_name)}</div>
      <div class="val green">${formatPeso(batchSplit.capital)}</div>
      <div class="sub">100% Locked Capital</div>
    </div>
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_2_name)}</div>
      <div class="val">${formatPeso(batchSplit.opexFund)}</div>
      <div class="sub">OPEX (${formatPct(settings.opex_pct)})</div>
    </div>
    <div class="summary-box">
      <div class="lbl">${escapeHtml(settings.bank_3_name)}</div>
      <div class="val amber">${formatPeso(batchSplit.utangFund + batchSplit.reserveFund + batchSplit.goalFund)}</div>
      <div class="sub">Utang ${formatPeso(batchSplit.utangFund)} | Res ${formatPeso(batchSplit.reserveFund)} | 500K ${formatPeso(batchSplit.goalFund)}</div>
    </div>
    <div class="summary-box">
      <div class="lbl">Kinsenas Pool</div>
      <div class="val">${formatPeso(batchSplit.partner1Salary + batchSplit.partner2Salary)}</div>
      <div class="sub">${formatPeso(batchSplit.partner1Salary)} each partner</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="center">#</th>
        <th>Mode / Payment</th>
        <th class="num">Qty</th>
        <th class="num">Total Price</th>
        <th class="num">Earned</th>
        <th class="num">Fees</th>
        <th class="num">Capital</th>
        <th class="num">Profit</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="2">BATCH TOTAL</td>
        <td class="num">${sale.quantity}</td>
        <td class="num">${formatPeso(sale.total_price)}</td>
        <td class="num">${formatPeso(sale.what_you_earned)}</td>
        <td class="num amber">${formatPeso(batchSplit.fees)}</td>
        <td class="num green">${formatPeso(batchSplit.capital)}</td>
        <td class="num green">${formatPeso(batchSplit.profit)}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

  printHtmlDocument(html);
}
