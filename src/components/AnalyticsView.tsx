import { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Cloud,
  Download,
  LogOut,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../data/catalog';
import { Expense, Order, PaymentMethod } from '../types/foliar';
import {
  exportFullBackupJson,
  formatDateShort,
  formatUGX,
  formatUGXCompact,
  getOrderMetrics,
  parseBackupJson,
} from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface AnalyticsViewProps {
  orders: Order[];
  expenses: Expense[];
  onSelectOrder: (order: Order, tab?: 'receipt' | 'manage') => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onExportOrdersCsv: () => void;
  onExportExpensesCsv: () => void;
  onImportBackup: (data: { orders: Order[]; expenses: Expense[] }, mode: 'merge' | 'replace') => void;
  onClearAllData: () => void;
  onNotify: (message: string) => void;
  cloudUserEmail: string | null;
  cloudSigningIn: boolean;
  onCloudSignIn: () => void;
  onCloudSignOut: () => void;
  onCloudUploadLocal: () => void;
}

type RangeKey = 'ALL' | '30D' | '7D';

const BAR_SHADES = ['#0D0D10', '#4A4E57', '#8E939E', '#C9CDD4'];

const METHOD_SHADE: Record<PaymentMethod, string> = {
  'MTN MoMo': '#0D0D10',
  'Airtel Money': '#4A4E57',
  Cash: '#8E939E',
  'Bank Transfer': '#C9CDD4',
};

function isWithinRange(dateStr: string, range: RangeKey): boolean {
  if (range === 'ALL') return true;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return true;
  const days = range === '7D' ? 7 : 30;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  return d >= cutoff;
}

function CashflowAreaChart({
  points,
}: {
  points: { label: string; income: number; expense: number }[];
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const width = 640;
  const height = 180;
  const padX = 12;
  const padTop = 18;
  const padBottom = 22;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(
    ...points.map((p) => Math.max(p.income, p.expense)),
    1
  );
  const hasData = points.some((p) => p.income > 0 || p.expense > 0);

  const coords = points.map((p, idx) => {
    const x = padX + (idx / Math.max(1, points.length - 1)) * chartW;
    const yInc = hasData
      ? padTop + chartH - (p.income / maxVal) * chartH
      : padTop + chartH - 4;
    const yExp = hasData
      ? padTop + chartH - (p.expense / maxVal) * chartH
      : padTop + chartH - 4;
    return { ...p, x, yInc, yExp };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yInc.toFixed(1)}`)
    .join(' ');
  const expPath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yExp.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : '';

  const activePoint = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#6B707A] font-mono tabular-nums min-h-[20px]">
        {activePoint ? (
          <>
            <span className="font-sans font-semibold text-[#0D0D10]">{activePoint.label}</span>
            <span>
              In {formatUGXCompact(activePoint.income)}
              <span className="mx-1.5 text-[#C0C4CC]">·</span>
              Out {formatUGXCompact(activePoint.expense)}
            </span>
          </>
        ) : (
          <span>No recorded activity in this range</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[180px] overflow-visible touch-none"
        role="img"
        aria-label="Cashflow trend chart"
        onMouseLeave={() => setActiveIdx(null)}
      >
        <defs>
          <linearGradient id="foliarMonoArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D0D10" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0D0D10" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={padTop + chartH}
          x2={width - padX}
          y2={padTop + chartH}
          stroke="#E3E5EA"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {areaPath && <path d={areaPath} fill="url(#foliarMonoArea)" />}
        {expPath && (
          <path
            d={expPath}
            fill="none"
            stroke="#9EA3AE"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#0D0D10"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {activePoint && hasData && (
          <g>
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + chartH}
              stroke="#0D0D10"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
            <circle cx={activePoint.x} cy={activePoint.yInc} r="5" fill="#0D0D10" />
            <circle cx={activePoint.x} cy={activePoint.yInc} r="2.2" fill="#FFFFFF" />
          </g>
        )}

        {coords.map((c, idx) => {
          const hitW = chartW / Math.max(1, coords.length);
          return (
            <rect
              key={`${c.label}-${idx}`}
              x={c.x - hitW / 2}
              y={0}
              width={hitW}
              height={height}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
            />
          );
        })}

        {coords.length > 0 && (
          <>
            <text
              x={coords[0].x}
              y={height - 4}
              fontSize="11"
              fill="#8E939E"
              textAnchor="start"
            >
              {coords[0].label}
            </text>
            <text
              x={coords[coords.length - 1].x}
              y={height - 4}
              fontSize="11"
              fill="#8E939E"
              textAnchor="end"
            >
              {coords[coords.length - 1].label}
            </text>
          </>
        )}
      </svg>

      <div className="flex items-center gap-4 text-[11px] text-[#6B707A]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[2px] w-4 bg-[#0D0D10] inline-block" />
          Cash collected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[2px] w-4 border-t-[2px] border-dashed border-[#9EA3AE] inline-block" />
          Expenses
        </span>
      </div>
    </div>
  );
}

export function AnalyticsView({
  orders,
  expenses,
  onSelectOrder,
  onEditExpense,
  onDeleteExpense,
  onExportOrdersCsv,
  onExportExpensesCsv,
  onImportBackup,
  onClearAllData,
  onNotify,
  cloudUserEmail,
  cloudSigningIn,
  onCloudSignIn,
  onCloudSignOut,
  onCloudUploadLocal,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<RangeKey>('ALL');
  const [confirmReset, setConfirmReset] = useState(false);
  const [txFilter, setTxFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [pendingDeleteExpenseId, setPendingDeleteExpenseId] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    orders: Order[];
    expenses: Expense[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (parsed.orders.length === 0 && parsed.expenses.length === 0) {
        onNotify('Backup file is empty');
        return;
      }
      setPendingBackup(parsed);
    } catch {
      onNotify('Invalid JSON backup file');
    }
  };

  const rangedOrders = useMemo(
    () => orders.filter((o) => isWithinRange(o.createdAt, range)),
    [orders, range]
  );
  const rangedExpenses = useMemo(
    () => expenses.filter((e) => isWithinRange(e.date, range)),
    [expenses, range]
  );

  const totalBooked = rangedOrders.reduce((s, o) => s + o.total, 0);
  const totalCollected = orders.reduce(
    (s, o) =>
      s +
      o.payments
        .filter((p) => isWithinRange(p.date, range))
        .reduce((sum, p) => sum + p.amount, 0),
    0
  );
  const totalBalanceDue = rangedOrders.reduce((s, o) => s + getOrderMetrics(o).balanceDue, 0);
  const totalExpenses = rangedExpenses.reduce((s, e) => s + e.amount, 0);
  const netCollected = totalCollected - totalExpenses;
  const totalPieces = rangedOrders.reduce(
    (s, o) => s + o.items.reduce((sum, i) => sum + i.quantity, 0),
    0
  );
  const averageOrder = rangedOrders.length > 0 ? Math.round(totalBooked / rangedOrders.length) : 0;
  const collectionRate =
    totalBooked > 0 ? Math.round((totalCollected / totalBooked) * 100) : 0;

  const cashflowPoints = useMemo(() => {
    const dayCount = range === '7D' ? 7 : range === '30D' ? 14 : 10;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const spanDays = range === '7D' ? 7 : range === '30D' ? 30 : 30;
    const bucketSize = spanDays / dayCount;

    const buckets = Array.from({ length: dayCount }, (_, idx) => {
      const start = new Date(today);
      start.setDate(today.getDate() - Math.round((dayCount - idx) * bucketSize) + 1);
      return {
        label: start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        income: 0,
        expense: 0,
      };
    });

    const mapDateToBucket = (dateStr: string) => {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return dayCount - 1;
      d.setHours(0, 0, 0, 0);
      const diffDays = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
      if (diffDays < 0) return dayCount - 1;
      if (range !== 'ALL' && diffDays >= spanDays) return -1;
      const clamped = Math.min(spanDays - 1, diffDays);
      return Math.max(0, dayCount - 1 - Math.floor(clamped / bucketSize));
    };

    for (const o of orders) {
      for (const p of o.payments) {
        if (!isWithinRange(p.date, range)) continue;
        const idx = mapDateToBucket(p.date);
        if (idx >= 0) buckets[idx].income += p.amount;
      }
    }
    for (const e of rangedExpenses) {
      const idx = mapDateToBucket(e.date);
      if (idx >= 0) buckets[idx].expense += e.amount;
    }

    return buckets;
  }, [orders, rangedExpenses, range]);

  const transactions = useMemo(() => {
    type TxRow =
      | {
          id: string;
          kind: 'income';
          date: string;
          title: string;
          subtitle: string;
          amount: number;
          order: Order;
        }
      | {
          id: string;
          kind: 'expense';
          date: string;
          title: string;
          subtitle: string;
          amount: number;
          expense: Expense;
        };

    const items: TxRow[] = [];
    for (const order of orders) {
      for (const p of order.payments) {
        if (!isWithinRange(p.date, range)) continue;
        items.push({
          id: `tx_pay_${p.id}`,
          kind: 'income',
          date: p.date,
          title: order.customerName,
          subtitle: `${order.orderNumber} · ${p.method}`,
          amount: p.amount,
          order,
        });
      }
    }
    for (const exp of rangedExpenses) {
      items.push({
        id: `tx_exp_${exp.id}`,
        kind: 'expense',
        date: exp.date,
        title: exp.description,
        subtitle: `${exp.category} · ${exp.method}${exp.vendor ? ` · ${exp.vendor}` : ''}`,
        amount: exp.amount,
        expense: exp,
      });
    }

    return items
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((tx) => (txFilter === 'all' ? true : tx.kind === txFilter));
  }, [orders, rangedExpenses, range, txFilter]);

  const sizeStats = new Map<string, { label: string; qty: number; revenue: number }>();
  for (const order of rangedOrders) {
    for (const item of order.items) {
      const existing = sizeStats.get(item.label) ?? {
        label: item.label,
        qty: 0,
        revenue: 0,
      };
      existing.qty += item.quantity;
      existing.revenue += item.unitPrice * item.quantity;
      sizeStats.set(item.label, existing);
    }
  }
  const topSizes = Array.from(sizeStats.values())
    .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
    .slice(0, 6);
  const maxSizeRevenue = topSizes[0]?.revenue || 1;

  const paymentMix = PAYMENT_METHODS.map((method) => {
    const amount = orders.reduce(
      (sum, o) =>
        sum +
        o.payments
          .filter((p) => isWithinRange(p.date, range) && p.method === method)
          .reduce((s, p) => s + p.amount, 0),
      0
    );
    const pct = totalCollected > 0 ? Math.round((amount / totalCollected) * 100) : 0;
    return { method, amount, pct };
  }).sort((a, b) => b.amount - a.amount);

  const expenseBreakdown = EXPENSE_CATEGORIES.map((category) => {
    const amount = rangedExpenses
      .filter((e) => e.category === category)
      .reduce((s, e) => s + e.amount, 0);
    return {
      category,
      amount,
      pct: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
    };
  })
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0D0D10]">
            Analytics
          </h1>
          <p className="text-xs sm:text-sm text-[#6B707A] mt-1">
            Cashflow, orders, payment mix, and printable backups in UGX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportOrdersCsv}
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Orders CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportExpensesCsv}
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Expenses CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportFullBackupJson(orders, expenses)}
            className="mono-btn-primary inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON backup</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Restore JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleBackupFileSelected}
            className="hidden"
          />
        </div>
      </div>

      {pendingBackup && (
        <section className="rounded-[24px] bg-[#0D0D10] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold">Restore backup ready</h2>
            <p className="text-xs text-white/70 mt-0.5 tabular-nums">
              Found {pendingBackup.orders.length} {pendingBackup.orders.length === 1 ? 'order' : 'orders'} and{' '}
              {pendingBackup.expenses.length} {pendingBackup.expenses.length === 1 ? 'expense' : 'expenses'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onImportBackup(pendingBackup, 'merge');
                setPendingBackup(null);
              }}
              className="min-h-[40px] px-4 rounded-full bg-white text-[#0D0D10] text-xs font-semibold cursor-pointer"
            >
              Merge
            </button>
            <button
              type="button"
              onClick={() => {
                onImportBackup(pendingBackup, 'replace');
                setPendingBackup(null);
              }}
              className="min-h-[40px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              Replace all
            </button>
            <button
              type="button"
              onClick={() => setPendingBackup(null)}
              className="min-h-[40px] px-3 rounded-full text-white/70 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Dominant Cashflow Hero + Timeframe Area Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 rounded-[28px] bg-[#F6F6F7] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#6B707A]">Net collected</div>
              <div className="font-display font-extrabold tabular-nums text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D0D10] mt-1">
                {formatUGX(netCollected)}
              </div>
              <p className="text-xs text-[#6B707A] font-mono tabular-nums mt-1.5">
                {formatUGX(totalCollected)} in · {formatUGX(totalExpenses)} out
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Report period"
              className="inline-flex p-1 rounded-full bg-white border border-black/[0.06]"
            >
              {(['7D', '30D', 'ALL'] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={range === key}
                  onClick={() => setRange(key)}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    range === key
                      ? 'bg-[#0D0D10] text-white'
                      : 'text-[#6B707A] hover:text-[#0D0D10]'
                  }`}
                >
                  {key === 'ALL' ? 'All' : key}
                </button>
              ))}
            </div>
          </div>

          <CashflowAreaChart points={cashflowPoints} />
        </section>

        {/* 2×2 KPI Grid */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
          <div className="rounded-[24px] bg-[#0D0D10] text-white p-5 flex flex-col justify-between min-h-[124px]">
            <div className="text-xs text-white/65">Balance due</div>
            <div>
              <div className="font-display font-bold tabular-nums text-xl sm:text-2xl truncate">
                {formatUGXCompact(totalBalanceDue)}
              </div>
              <div className="text-[11px] text-white/60 mt-1 font-mono tabular-nums">
                {collectionRate}% collected
              </div>
            </div>
          </div>

          <div className="rounded-[24px] bg-[#F6F6F7] p-5 flex flex-col justify-between min-h-[124px]">
            <div className="text-xs text-[#6B707A]">Gross booked</div>
            <div>
              <div className="font-display font-bold tabular-nums text-xl sm:text-2xl text-[#0D0D10] truncate">
                {formatUGXCompact(totalBooked)}
              </div>
              <div className="text-[11px] text-[#6B707A] mt-1 font-mono tabular-nums">
                {rangedOrders.length} orders
              </div>
            </div>
          </div>

          <div className="rounded-[24px] bg-[#F6F6F7] p-5 flex flex-col justify-between min-h-[124px]">
            <div className="text-xs text-[#6B707A]">Avg. order</div>
            <div>
              <div className="font-display font-bold tabular-nums text-xl sm:text-2xl text-[#0D0D10] truncate">
                {formatUGXCompact(averageOrder)}
              </div>
              <div className="text-[11px] text-[#6B707A] mt-1">
                Incl. wood frame
              </div>
            </div>
          </div>

          <div className="rounded-[24px] bg-[#F6F6F7] p-5 flex flex-col justify-between min-h-[124px]">
            <div className="text-xs text-[#6B707A]">Frames sold</div>
            <div>
              <div className="font-display font-bold tabular-nums text-xl sm:text-2xl text-[#0D0D10]">
                {totalPieces}
              </div>
              <div className="text-[11px] text-[#6B707A] mt-1">
                Across {sizeStats.size} sizes
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Monochrome stacked rating-style bars (inspired by reference ratings view) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 rounded-[28px] border border-black/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-[#0D0D10]">Payment mix</h2>
            <span className="text-xs font-mono tabular-nums text-[#6B707A]">
              {formatUGXCompact(totalCollected)}
            </span>
          </div>

          <div className="space-y-2.5">
            {paymentMix.map((entry) => {
              const barPct = totalCollected > 0 ? Math.max(entry.amount > 0 ? 12 : 0, entry.pct) : 0;
              const isDarkBar =
                METHOD_SHADE[entry.method] === '#0D0D10' ||
                METHOD_SHADE[entry.method] === '#4A4E57';
              return (
                <div key={entry.method} className="space-y-1">
                  <div className="relative h-12 rounded-2xl bg-[#F4F5F7] overflow-hidden flex items-center justify-between px-4">
                    <div
                      className="absolute inset-y-0 left-0 rounded-2xl transition-all duration-300"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: METHOD_SHADE[entry.method],
                      }}
                    />
                    <span
                      className={`relative z-10 text-sm font-semibold ${
                        barPct > 40 && isDarkBar ? 'text-white' : 'text-[#0D0D10]'
                      }`}
                    >
                      {entry.method}
                    </span>
                    <span
                      className={`relative z-10 font-mono tabular-nums text-xs font-bold ${
                        barPct > 86 && isDarkBar ? 'text-white' : 'text-[#0D0D10]'
                      }`}
                    >
                      {entry.pct}% · {formatUGXCompact(entry.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-[28px] border border-black/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-[#0D0D10]">Top sizes</h2>
            <span className="text-xs text-[#6B707A]">From recorded sales</span>
          </div>

          {topSizes.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B707A]">
              Saved sales will automatically rank your best-selling frame sizes here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topSizes.map((item, idx) => {
                const widthPct = Math.max(10, Math.round((item.revenue / maxSizeRevenue) * 100));
                const shade = BAR_SHADES[Math.min(idx, BAR_SHADES.length - 1)];
                const isDark = shade === '#0D0D10' || shade === '#4A4E57';
                return (
                  <div
                    key={item.label}
                    className="relative h-11 rounded-2xl bg-[#F4F5F7] overflow-hidden flex items-center justify-between px-4"
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-2xl"
                      style={{ width: `${widthPct}%`, backgroundColor: shade }}
                    />
                    <span
                      className={`relative z-10 text-xs sm:text-sm font-semibold ${
                        widthPct > 38 && isDark ? 'text-white' : 'text-[#0D0D10]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      className={`relative z-10 font-mono tabular-nums text-xs font-bold ${
                        widthPct > 84 && isDark ? 'text-white' : 'text-[#0D0D10]'
                      }`}
                    >
                      {formatUGXCompact(item.revenue)} · {item.qty} pcs
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Unified Transactions Ledger */}
      <section className="rounded-[28px] border border-black/[0.08] overflow-hidden bg-white">
        <div className="px-5 sm:px-6 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06]">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0D0D10]">Transactions</h2>
            <p className="text-xs text-[#6B707A] mt-0.5 tabular-nums">
              {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'} across sales &amp; expenses
            </p>
          </div>
          <div className="inline-flex p-1 rounded-full bg-[#F4F5F7] self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'income', label: 'Sales' },
                { id: 'expense', label: 'Expenses' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTxFilter(opt.id)}
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  txFilter === opt.id
                    ? 'bg-[#0D0D10] text-white'
                    : 'text-[#6B707A] hover:text-[#0D0D10]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {transactions.length === 0 ? (
          <p className="text-sm text-[#6B707A] py-10 px-6 text-center">
            No transactions yet for this period.
          </p>
        ) : (
          <div className="divide-y divide-black/[0.06] max-h-[420px] overflow-y-auto">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F6F7] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full shrink-0 ${
                      tx.kind === 'income'
                        ? 'bg-[#0D0D10] text-white'
                        : 'bg-[#ECEEF0] text-[#0D0D10]'
                    }`}
                  >
                    {tx.kind === 'income' ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </span>
                  {tx.kind === 'income' ? (
                    <button
                      type="button"
                      onClick={() => onSelectOrder(tx.order, 'manage')}
                      className="min-w-0 text-left cursor-pointer group"
                    >
                      <div className="font-semibold text-sm text-[#0D0D10] group-hover:underline truncate">
                        {tx.title}
                      </div>
                      <div className="text-xs text-[#6B707A] truncate">
                        {tx.subtitle} · {formatDateShort(tx.date)}
                      </div>
                    </button>
                  ) : (
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#0D0D10] truncate">
                        {tx.title}
                      </div>
                      <div className="text-xs text-[#6B707A] truncate">
                        {tx.subtitle} · {formatDateShort(tx.date)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono tabular-nums text-sm font-bold ${
                      tx.kind === 'income' ? 'text-[#0D0D10]' : 'text-[#6B707A]'
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatUGX(tx.amount)}
                  </span>
                  {tx.kind === 'expense' &&
                    (pendingDeleteExpenseId === tx.expense.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteExpense(tx.expense.id);
                            setPendingDeleteExpenseId(null);
                          }}
                          className="mono-btn-primary px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          Del
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteExpenseId(null)}
                          className="mono-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditExpense(tx.expense)}
                          aria-label={`Edit expense ${tx.title}`}
                          className="h-9 w-9 flex items-center justify-center rounded-full text-[#8E939E] hover:bg-[#ECEEF0] hover:text-[#0D0D10] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteExpenseId(tx.expense.id)}
                          aria-label={`Delete expense ${tx.title}`}
                          className="h-9 w-9 flex items-center justify-center rounded-full text-[#8E939E] hover:bg-[#ECEEF0] hover:text-[#0D0D10] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Expenses by Category + Storage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-8 rounded-[28px] bg-[#F6F6F7] p-6">
          <h2 className="text-lg font-bold tracking-tight text-[#0D0D10] mb-4">
            Expenses by category
          </h2>
          {expenseBreakdown.length === 0 ? (
            <p className="text-sm text-[#6B707A] py-4">
              No expenses recorded in this period. Total: UGX 0.
            </p>
          ) : (
            <div className="space-y-3.5">
              {expenseBreakdown.map((entry) => (
                <div key={entry.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#0D0D10]">{entry.category}</span>
                    <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#0D0D10]">
                      {formatUGX(entry.amount)} ({entry.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0D0D10]"
                      style={{ width: `${Math.max(5, entry.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 rounded-[28px] border border-black/[0.08] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-[#0D0D10]" />
              <h2 className="text-lg font-bold tracking-tight text-[#0D0D10]">Cloud &amp; phone</h2>
            </div>

            {cloudUserEmail ? (
              <div className="space-y-2.5">
                <p className="text-xs text-[#6B707A] leading-relaxed">
                  Synced across your devices as{' '}
                  <span className="font-semibold text-[#0D0D10] break-all">{cloudUserEmail}</span>.
                </p>
                <div className="flex flex-wrap gap-2">
                  {(orders.length > 0 || expenses.length > 0) && (
                    <button
                      type="button"
                      onClick={onCloudUploadLocal}
                      className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Sync local records</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCloudSignOut}
                    className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#6B707A] leading-relaxed">
                  Sign in with Google to back up and sync orders live between your iPhone and computer.
                </p>
                <button
                  type="button"
                  onClick={onCloudSignIn}
                  disabled={cloudSigningIn}
                  className="mono-btn-primary w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Cloud className="h-4 w-4" />
                  <span>{cloudSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}

            <PWAInstallButton />
          </div>

          <div className="pt-4 border-t border-black/[0.06]">
            {confirmReset ? (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#0D0D10]">
                  Clear all {orders.length} orders and {expenses.length} expenses back to UGX 0?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmReset(false);
                    }}
                    className="mono-btn-primary flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Yes, reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="mono-btn-secondary flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 min-h-[40px] text-xs font-semibold text-[#6B707A] hover:text-[#0D0D10] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset all data</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
