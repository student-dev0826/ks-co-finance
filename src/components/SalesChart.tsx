'use client';

import { useMemo, useState } from 'react';
import { computeSaleSplit, formatPeso } from '@/lib/finance';
import { BusinessSettings, DailySale } from '@/lib/types';

type TimeRange = 'day' | 'week' | 'month';

interface SalesChartProps {
  sales: DailySale[];
  settings: BusinessSettings;
}

interface BucketPoint {
  key: string;
  label: string;
  qty: number;
  sales: number;
  earned: number;
  capital: number;
  fees: number;
  profit: number;
}

function getWeekStartISO(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  // Monday as start of week
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setUTCDate(d.getUTCDate() + diff);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthLabel(ym: string): string {
  const parts = ym.split('-').map(Number);
  if (parts.length !== 2) return ym;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function compactPeso(val: number): string {
  if (val >= 1_000_000) return `₱${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `₱${(val / 1_000).toFixed(val >= 10_000 ? 0 : 1)}k`;
  return `₱${Math.round(val)}`;
}

export function SalesChart({ sales, settings }: SalesChartProps) {
  const [range, setRange] = useState<TimeRange>('day');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const points: BucketPoint[] = useMemo(() => {
    const map = new Map<string, BucketPoint>();

    for (const s of sales) {
      const sp = computeSaleSplit(s, settings);
      let key = s.sale_date;
      let label = formatShortDate(s.sale_date);

      if (range === 'week') {
        key = getWeekStartISO(s.sale_date);
        label = `Wk ${formatShortDate(key)}`;
      } else if (range === 'month') {
        key = s.sale_date.slice(0, 7);
        label = formatMonthLabel(key);
      }

      const existing = map.get(key) || {
        key,
        label,
        qty: 0,
        sales: 0,
        earned: 0,
        capital: 0,
        fees: 0,
        profit: 0,
      };

      existing.qty += s.quantity;
      existing.sales += s.total_price;
      existing.earned += s.what_you_earned;
      existing.capital += sp.capital;
      existing.fees += sp.fees;
      existing.profit += sp.profit;
      map.set(key, existing);
    }

    const sorted = Array.from(map.values()).sort((a, b) =>
      a.key < b.key ? -1 : a.key > b.key ? 1 : 0
    );

    // Keep chart readable: latest 14 days / 12 weeks / 12 months
    const limit = range === 'day' ? 14 : 12;
    return sorted.slice(-limit);
  }, [sales, settings, range]);

  const selected =
    points.find((p) => p.key === activeKey) ||
    (points.length > 0 ? points[points.length - 1] : null);

  const maxVal = useMemo(() => {
    let m = 0;
    for (const p of points) {
      if (p.sales > m) m = p.sales;
      if (p.profit > m) m = p.profit;
    }
    return m > 0 ? m * 1.15 : 1000;
  }, [points]);

  // SVG dimensions
  const chartHeight = 200;
  const padTop = 16;
  const padBottom = 34;
  const padLeft = 52;
  const padRight = 16;
  const plotH = chartHeight - padTop - padBottom;
  const colSlot = Math.max(56, Math.min(96, 620 / Math.max(1, points.length)));
  const chartWidth = Math.max(360, padLeft + padRight + points.length * colSlot);
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section aria-label="Sales and Profit Performance Graph" className="clean-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#13294B]">
            Sales &amp; Profit Graph
          </h2>
          <p className="text-xs text-[#5B687C] mt-0.5">
            I-click o i-hover ang bar para makita ang eksaktong Sales, Capital, Fees, at Profit.
          </p>
        </div>

        {/* Per Day / Per Week / Per Month Switch */}
        <div
          role="group"
          aria-label="Chart timeframe"
          className="inline-flex bg-[#F5F7FA] border border-[#E3E8F0] rounded-lg p-1 self-start sm:self-auto"
        >
          {(
            [
              ['day', 'Per Day'],
              ['week', 'Per Week'],
              ['month', 'Per Month'],
            ] as [TimeRange, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setRange(id);
                setActiveKey(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                range === id
                  ? 'bg-white text-[#13294B] border border-[#E3E8F0] shadow-xs'
                  : 'text-[#5B687C] hover:text-[#13294B]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="border border-dashed border-[#CFD8E3] rounded-xl py-10 text-center text-sm text-[#5B687C]">
          Wala pang sales data para sa graph. Mag-submit muna ng Daily Sales!
        </div>
      ) : (
        <>
          {/* Selected Period Detail Strip */}
          {selected && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-[#F5F7FA] border border-[#E3E8F0] rounded-xl p-3.5 text-xs tabular-nums">
              <div>
                <div className="text-[#5B687C]">Period</div>
                <div className="font-bold text-[#13294B] mt-0.5">
                  {selected.label} ({selected.qty} pcs)
                </div>
              </div>
              <div>
                <div className="text-[#5B687C]">Total Sales</div>
                <div className="font-bold text-[#13294B] mt-0.5">
                  {formatPeso(selected.sales)}
                </div>
              </div>
              <div>
                <div className="text-[#5B687C]">Capital</div>
                <div className="font-semibold text-[#5B687C] mt-0.5">
                  {formatPeso(selected.capital)}
                </div>
              </div>
              <div>
                <div className="text-[#5B687C]">Fees</div>
                <div className="font-semibold text-[#B45309] mt-0.5">
                  {formatPeso(selected.fees)}
                </div>
              </div>
              <div>
                <div className="text-[#5B687C]">Net Profit</div>
                <div
                  className={`font-bold mt-0.5 ${
                    selected.profit >= 0 ? 'text-[#0D7A57]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatPeso(selected.profit)}
                </div>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="flex items-center gap-5 text-xs text-[#5B687C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#13294B] inline-block" />
              Total Sales (Gross)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#0D7A57] inline-block" />
              Net Profit (Tubo)
            </span>
          </div>

          {/* Crisp Responsive SVG Grouped Bar Chart */}
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full min-w-[340px] h-[220px] select-none"
              role="img"
              aria-label="Grouped bar chart comparing Total Sales and Net Profit"
            >
              {/* Horizontal Gridlines & Y Labels */}
              {gridTicks.map((t) => {
                const y = padTop + plotH * (1 - t);
                const val = maxVal * t;
                return (
                  <g key={t}>
                    <line
                      x1={padLeft}
                      x2={chartWidth - padRight}
                      y1={y}
                      y2={y}
                      stroke={t === 0 ? '#CBD5E1' : '#EEF2F6'}
                      strokeWidth={1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#5B687C"
                      className="tabular-nums"
                    >
                      {compactPeso(val)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {points.map((p, idx) => {
                const groupX = padLeft + idx * colSlot;
                const barW = Math.min(20, (colSlot - 18) / 2);
                const center = groupX + colSlot / 2;
                const isSelected = selected?.key === p.key;

                const salesH = Math.max(2, (p.sales / maxVal) * plotH);
                const profitVal = Math.max(0, p.profit);
                const profitH = Math.max(profitVal > 0 ? 2 : 0, (profitVal / maxVal) * plotH);

                return (
                  <g
                    key={p.key}
                    onMouseEnter={() => setActiveKey(p.key)}
                    onClick={() => setActiveKey(p.key)}
                    className="cursor-pointer"
                  >
                    {/* Active highlight backdrop */}
                    {isSelected && (
                      <rect
                        x={groupX + 3}
                        y={padTop - 4}
                        width={colSlot - 6}
                        height={plotH + 8}
                        rx={6}
                        fill="#EEF2FF"
                        opacity={0.7}
                      />
                    )}

                    {/* Sales bar */}
                    <rect
                      x={center - barW - 2}
                      y={padTop + plotH - salesH}
                      width={barW}
                      height={salesH}
                      rx={3}
                      fill={isSelected ? '#13294B' : '#334E73'}
                    />

                    {/* Profit bar */}
                    <rect
                      x={center + 2}
                      y={padTop + plotH - profitH}
                      width={barW}
                      height={profitH}
                      rx={3}
                      fill={isSelected ? '#0D7A57' : '#2E9E79'}
                    />

                    {/* X Axis Label */}
                    <text
                      x={center}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#13294B' : '#5B687C'}
                    >
                      {p.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </>
      )}
    </section>
  );
}
