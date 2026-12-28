import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Eye,
  EyeOff,
  MessageCircle,
  Minus,
  Plus,
} from 'lucide-react';
import { KAMPALA_FREE_DELIVERY_THRESHOLD } from '../data/catalog';
import { Expense, Order, TabId } from '../types/foliar';
import {
  buildWhatsAppReminderUrl,
  formatDateShort,
  formatUGX,
  formatUGXCompact,
  getDueDateInfo,
  getOrderMetrics,
} from '../utils/format';

interface HomeViewProps {
  orders: Order[];
  expenses: Expense[];
  onOpenSale: () => void;
  onOpenExpense: () => void;
  onNavigate: (tab: TabId, ordersFilter?: 'All' | 'Balance Due') => void;
  onSelectOrder: (order: Order, tab?: 'receipt' | 'manage') => void;
}

function MiniSparkline({ points, muted = false }: { points: number[]; muted?: boolean }) {
  const width = 76;
  const height = 26;
  const pad = 3;
  const safePoints = points.length >= 2 ? points : [0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...safePoints, 1);
  const hasActivity = safePoints.some((v) => v > 0);

  const coords = safePoints.map((val, idx) => {
    const x = pad + (idx / Math.max(1, safePoints.length - 1)) * (width - pad * 2);
    const y = hasActivity
      ? height - pad - (val / maxVal) * (height - pad * 2)
      : height / 2 + (idx % 2 === 0 ? 1.5 : -1.5);
    return { x, y };
  });

  const d = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0"
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke={muted ? '#A0A4AE' : '#0D0D10'}
        strokeOpacity={hasActivity ? (muted ? 0.65 : 0.9) : 0.25}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r={hasActivity ? 2.5 : 2}
        fill={muted ? '#6B707A' : '#0D0D10'}
        fillOpacity={hasActivity ? 1 : 0.35}
      />
    </svg>
  );
}

function buildDailySeries(entries: { date: string; value: number }[], days = 7): number[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const buckets = new Array<number>(days).fill(0);

  for (const entry of entries) {
    const d = new Date(entry.date);
    if (Number.isNaN(d.getTime())) continue;
    d.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
    if (diffDays >= 0 && diffDays < days) {
      buckets[days - 1 - diffDays] += entry.value;
    }
  }

  return buckets;
}

export function HomeView({
  orders,
  expenses,
  onOpenSale,
  onOpenExpense,
  onNavigate,
  onSelectOrder,
}: HomeViewProps) {
  const [hideBalance, setHideBalance] = useState(false);
  const [entryMode, setEntryMode] = useState<'sale' | 'expense'>('sale');

  const totalCollected = orders.reduce(
    (sum, o) => sum + getOrderMetrics(o).paidAmount,
    0
  );
  const totalBooked = orders.reduce((sum, o) => sum + o.total, 0);
  const totalBalanceDue = orders.reduce(
    (sum, o) => sum + getOrderMetrics(o).balanceDue,
    0
  );
  const pendingBalanceCount = orders.filter(
    (o) => getOrderMetrics(o).balanceDue > 0
  ).length;
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalCollected - totalExpenses;
  const totalFrames = orders.reduce(
    (sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0),
    0
  );
  const collectionPct =
    totalBooked > 0 ? Math.round((totalCollected / totalBooked) * 100) : 0;

  const { salesSeries, expensesSeries, ordersSeries, framesSeries, recentFeed } = useMemo(() => {
    const paymentEntries = orders.flatMap((o) =>
      o.payments.map((p) => ({ date: p.date, value: p.amount }))
    );
    const expenseEntries = expenses.map((e) => ({ date: e.date, value: e.amount }));
    const orderEntries = orders.map((o) => ({ date: o.createdAt, value: 1 }));
    const frameEntries = orders.map((o) => ({
      date: o.createdAt,
      value: o.items.reduce((s, i) => s + i.quantity, 0),
    }));

    type FeedItem =
      | {
          id: string;
          kind: 'sale';
          date: string;
          title: string;
          meta: string;
          amount: number;
          order: Order;
        }
      | {
          id: string;
          kind: 'expense';
          date: string;
          title: string;
          meta: string;
          amount: number;
        };

    const feed: FeedItem[] = [];
    for (const order of orders) {
      const { paidAmount } = getOrderMetrics(order);
      feed.push({
        id: `feed_ord_${order.id}`,
        kind: 'sale',
        date: order.createdAt,
        title: order.customerName,
        meta: `${order.orderNumber} · ${formatDateShort(order.createdAt)}`,
        amount: paidAmount > 0 ? paidAmount : order.total,
        order,
      });
    }
    for (const exp of expenses) {
      feed.push({
        id: `feed_exp_${exp.id}`,
        kind: 'expense',
        date: exp.date,
        title: exp.description,
        meta: `${exp.category} · ${formatDateShort(exp.date)}`,
        amount: exp.amount,
      });
    }

    feed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      salesSeries: buildDailySeries(paymentEntries),
      expensesSeries: buildDailySeries(expenseEntries),
      ordersSeries: buildDailySeries(orderEntries),
      framesSeries: buildDailySeries(frameEntries),
      recentFeed: feed.slice(0, 4),
    };
  }, [orders, expenses]);

  const reminders = useMemo(() => {
    return orders
      .map((order) => {
        const { balanceDue } = getOrderMetrics(order);
        const dueInfo =
          order.fulfillmentStatus === 'Delivered' ? null : getDueDateInfo(order.dueDate);
        const needsReminder = balanceDue > 0 || (dueInfo?.isSoon ?? false);
        if (!needsReminder) return null;
        const priority =
          (dueInfo?.isOverdue ? 100 : 0) +
          (dueInfo?.isToday ? 60 : 0) +
          (dueInfo?.isSoon ? 30 : 0) +
          (balanceDue > 0 ? 10 : 0);
        return { order, balanceDue, dueInfo, priority };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.priority - a.priority || b.balanceDue - a.balanceDue)
      .slice(0, 3);
  }, [orders]);

  const displayMoney = (amount: number) =>
    hideBalance ? 'UGX ••••••' : formatUGX(amount);

  return (
    <div className="space-y-6 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
      {/* Primary column: Balance hero + bold matte-black Sale/Expense quick-switch card */}
      <div className="lg:col-span-5 space-y-5">
        <section className="px-1 pt-2 pb-1 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#6B707A]">
            <span>Net balance</span>
            <button
              type="button"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label={hideBalance ? 'Show amounts' : 'Hide amounts'}
              className="inline-flex items-center justify-center h-6 w-6 rounded-full hover:bg-[#F4F5F7] text-[#6B707A] hover:text-[#0D0D10] transition-colors cursor-pointer"
            >
              {hideBalance ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          <div className="font-display font-extrabold tabular-nums tracking-[-0.03em] text-[40px] sm:text-[50px] leading-[1.06] text-[#0D0D10] mt-1">
            {displayMoney(netBalance)}
          </div>
          <p className="mt-2 text-xs font-mono tabular-nums text-[#6B707A]">
            {hideBalance ? '•••• in' : `${formatUGX(totalCollected)} in`}
            <span className="mx-1.5 text-[#C0C4CC]">·</span>
            {hideBalance ? '•••• out' : `${formatUGX(totalExpenses)} out`}
          </p>
        </section>

        {/* Bold Matte-Black Quick-Switch Card for Sale / Expense */}
        <section className="rounded-[28px] bg-[#0D0D10] text-white p-5 sm:p-6 space-y-5 shadow-[0_18px_42px_rgba(13,13,16,0.14)]">
          <div
            role="tablist"
            aria-label="Choose Sale or Expense"
            className="relative grid grid-cols-2 p-1 rounded-full bg-white/[0.10]"
          >
            <span
              aria-hidden="true"
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                entryMode === 'expense' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === 'sale'}
              onClick={() => setEntryMode('sale')}
              className={`relative z-10 min-h-[44px] rounded-full text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                entryMode === 'sale'
                  ? 'font-semibold text-[#0D0D10]'
                  : 'font-medium text-white/65 hover:text-white'
              }`}
            >
              Sale
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === 'expense'}
              onClick={() => setEntryMode('expense')}
              className={`relative z-10 min-h-[44px] rounded-full text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                entryMode === 'expense'
                  ? 'font-semibold text-[#0D0D10]'
                  : 'font-medium text-white/65 hover:text-white'
              }`}
            >
              Expense
            </button>
          </div>

          <div className="space-y-1 px-1">
            <h2 className="font-display font-bold text-xl tracking-tight text-white">
              {entryMode === 'sale' ? 'New canvas sale' : 'Log business cost'}
            </h2>
            <p className="text-xs leading-relaxed text-white/60">
              {entryMode === 'sale'
                ? 'Enter frame width & height, pick payment method, and print or share the PDF receipt right away.'
                : 'Record materials, transport, printing, or workshop costs in UGX.'}
            </p>
          </div>

          <button
            type="button"
            onClick={entryMode === 'sale' ? onOpenSale : onOpenExpense}
            className="w-full min-h-[52px] px-5 rounded-full bg-white text-[#0D0D10] hover:bg-[#F1F2F4] active:scale-[0.98] transition-all flex items-center justify-between text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <span className="inline-flex items-center gap-2.5">
              {entryMode === 'sale' ? (
                <Plus className="h-4 w-4 shrink-0" strokeWidth={2.4} />
              ) : (
                <Minus className="h-4 w-4 shrink-0" strokeWidth={2.4} />
              )}
              <span>{entryMode === 'sale' ? 'Record sale' : 'Add expense'}</span>
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D0D10] text-white shrink-0">
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </section>

        {/* Quiet status strip */}
        <button
          type="button"
          onClick={() => onNavigate('orders', pendingBalanceCount > 0 ? 'Balance Due' : 'All')}
          className="w-full min-h-[58px] rounded-[20px] bg-[#F6F6F7] hover:bg-[#ECEEF0] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#0D0D10]">
              {pendingBalanceCount > 0 ? 'Pending balances' : 'Free Kampala delivery'}
            </div>
            <div className="text-xs text-[#6B707A] mt-0.5 tabular-nums truncate">
              {pendingBalanceCount > 0
                ? `${pendingBalanceCount} ${pendingBalanceCount === 1 ? 'order' : 'orders'} · ${displayMoney(totalBalanceDue)} remaining`
                : `Unlocked on orders of ${formatUGX(KAMPALA_FREE_DELIVERY_THRESHOLD)} or more`}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#6B707A] shrink-0" />
        </button>

        {/* Actionable Balance & Delivery Reminders */}
        {reminders.length > 0 && (
          <section className="rounded-[24px] border border-black/[0.08] p-4 space-y-2.5 bg-white">
            <div className="flex items-center justify-between px-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0D10]">
                <Bell className="h-3.5 w-3.5" />
                <span>Reminders</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('orders', 'Balance Due')}
                className="text-[11px] font-semibold text-[#6B707A] hover:text-[#0D0D10] cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-black/[0.06]">
              {reminders.map(({ order, balanceDue, dueInfo }) => (
                <div
                  key={order.id}
                  className="py-2.5 px-1 flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order, 'manage')}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#0D0D10] truncate">
                      {order.customerName}
                    </div>
                    <div className="text-[11px] text-[#6B707A] truncate tabular-nums">
                      {dueInfo ? `${dueInfo.label}` : order.fulfillmentStatus}
                      {balanceDue > 0
                        ? ` · ${hideBalance ? '••••' : formatUGXCompact(balanceDue)} due`
                        : ''}
                    </div>
                  </button>
                  <a
                    href={buildWhatsAppReminderUrl(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Send WhatsApp reminder to ${order.customerName}`}
                    title="Send WhatsApp reminder"
                    className="mono-btn-primary h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 whitespace-nowrap"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Remind</span>
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Secondary column: 2×2 sparkline KPI tiles + Recent Activity feed */}
      <div className="lg:col-span-7 space-y-5">
        <section
          aria-label="Summary metrics"
          className="grid grid-cols-2 gap-3 sm:gap-4"
        >
          <button
            type="button"
            onClick={() => onNavigate('orders', 'All')}
            className="rounded-[24px] bg-[#F6F6F7] hover:bg-[#ECEEF0] p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-4 min-h-[118px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[#6B707A]">Collected</span>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono tabular-nums font-bold text-lg sm:text-xl text-[#0D0D10] truncate">
                  {hideBalance ? '••••' : formatUGXCompact(totalCollected)}
                </div>
                <div className="text-[11px] text-[#6B707A] mt-0.5 tabular-nums">
                  {collectionPct}% of booked
                </div>
              </div>
              <MiniSparkline points={salesSeries} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="rounded-[24px] bg-[#F6F6F7] hover:bg-[#ECEEF0] p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-4 min-h-[118px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[#6B707A]">Expenses</span>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono tabular-nums font-bold text-lg sm:text-xl text-[#0D0D10] truncate">
                  {hideBalance ? '••••' : formatUGXCompact(totalExpenses)}
                </div>
                <div className="text-[11px] text-[#6B707A] mt-0.5 tabular-nums">
                  {expenses.length} {expenses.length === 1 ? 'cost' : 'costs'}
                </div>
              </div>
              <MiniSparkline points={expensesSeries} muted />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('orders', 'All')}
            className="rounded-[24px] bg-[#F6F6F7] hover:bg-[#ECEEF0] p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-4 min-h-[118px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[#6B707A]">Orders</span>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono tabular-nums font-bold text-lg sm:text-xl text-[#0D0D10]">
                  {orders.length}
                </div>
                <div className="text-[11px] text-[#6B707A] mt-0.5 tabular-nums">
                  {pendingBalanceCount} open balance
                </div>
              </div>
              <MiniSparkline points={ordersSeries} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="rounded-[24px] bg-[#F6F6F7] hover:bg-[#ECEEF0] p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-4 min-h-[118px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[#6B707A]">Frames sold</span>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono tabular-nums font-bold text-lg sm:text-xl text-[#0D0D10]">
                  {totalFrames}
                </div>
                <div className="text-[11px] text-[#6B707A] mt-0.5">
                  Wood-framed pcs
                </div>
              </div>
              <MiniSparkline points={framesSeries} muted />
            </div>
          </button>
        </section>

        {/* Recent Activity */}
        <section className="pt-2">
          <div className="flex items-center justify-between px-1 mb-2">
            <h3 className="font-display font-bold text-base text-[#0D0D10]">Recent activity</h3>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#6B707A] hover:text-[#0D0D10] transition-colors cursor-pointer whitespace-nowrap"
            >
              See all
            </button>
          </div>

          {recentFeed.length === 0 ? (
            <div className="rounded-[24px] border border-black/[0.08] py-10 px-5 text-center">
              <p className="text-sm font-semibold text-[#0D0D10]">No activity yet</p>
              <p className="text-xs text-[#6B707A] mt-1">
                Use the switch card above to record your first sale or expense.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] border-t border-b border-black/[0.06]">
              {recentFeed.map((item) => (
                <div key={item.id} className="min-h-[62px]">
                  {item.kind === 'sale' ? (
                    <button
                      type="button"
                      onClick={() => onSelectOrder(item.order, 'manage')}
                      className="w-full py-3.5 px-1 flex items-center justify-between gap-3 hover:bg-[#F6F6F7] rounded-xl transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D0D10] text-white shrink-0">
                          <ArrowDownLeft className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0D0D10] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-[#6B707A] truncate tabular-nums">
                            {item.meta}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-[#0D0D10] shrink-0">
                        {hideBalance ? '••••' : `+${formatUGXCompact(item.amount)}`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('analytics')}
                      className="w-full py-3.5 px-1 flex items-center justify-between gap-3 hover:bg-[#F6F6F7] rounded-xl transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ECEEF0] text-[#0D0D10] shrink-0">
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0D0D10] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-[#6B707A] truncate tabular-nums">
                            {item.meta}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#6B707A] shrink-0">
                        {hideBalance ? '••••' : `-${formatUGXCompact(item.amount)}`}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
