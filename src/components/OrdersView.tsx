import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  MessageCircle,
  Plus,
  ReceiptText,
  Search,
} from 'lucide-react';
import { Order } from '../types/foliar';
import {
  buildWhatsAppReceiptUrl,
  formatDateShort,
  formatUGX,
  formatUGXCompact,
  getOrderMetrics,
} from '../utils/format';

interface OrdersViewProps {
  orders: Order[];
  initialFilter?: 'All' | 'Balance Due';
  onSelectOrder: (order: Order, tab?: 'receipt' | 'manage') => void;
  onNewOrder: () => void;
  onExportCsv: () => void;
}

type OrderFilter = 'All' | 'Balance Due' | 'Paid in Full' | 'Active' | 'Delivered';

export function OrdersView({
  orders,
  initialFilter = 'All',
  onSelectOrder,
  onNewOrder,
  onExportCsv,
}: OrdersViewProps) {
  const [filter, setFilter] = useState<OrderFilter>(initialFilter);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((order) => {
        const { balanceDue, paymentStatus } = getOrderMetrics(order);
        if (filter === 'Balance Due' && balanceDue <= 0) return false;
        if (filter === 'Paid in Full' && paymentStatus !== 'Paid in Full') return false;
        if (filter === 'Active' && order.fulfillmentStatus === 'Delivered') return false;
        if (filter === 'Delivered' && order.fulfillmentStatus !== 'Delivered') return false;

        if (!q) return true;
        const sizes = order.items.map((i) => i.label).join(' ');
        return `${order.orderNumber} ${order.customerName} ${order.customerPhone} ${order.customerLocation} ${sizes}`
          .toLowerCase()
          .includes(q);
      });
  }, [orders, filter, search]);

  const totalBooked = filtered.reduce((s, o) => s + o.total, 0);
  const totalPaid = filtered.reduce((s, o) => s + getOrderMetrics(o).paidAmount, 0);
  const totalDue = filtered.reduce((s, o) => s + getOrderMetrics(o).balanceDue, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0D0D10]">
            Orders
          </h1>
          <p className="text-xs sm:text-sm text-[#6B707A] mt-1 font-mono tabular-nums">
            {filtered.length} shown · {formatUGX(totalPaid)} collected · {formatUGX(totalDue)} due
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={onNewOrder}
            className="mono-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Record sale</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {(['All', 'Balance Due', 'Paid in Full', 'Active', 'Delivered'] as OrderFilter[]).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[40px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[#0D0D10] text-white'
                    : 'bg-[#F4F5F7] text-[#6B707A] hover:text-[#0D0D10]'
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#6B707A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, phone, size..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-[#F4F5F7] text-sm text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
          />
        </div>
      </div>

      {/* 3-stat horizontal summary strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="rounded-[20px] bg-[#F6F6F7] p-3.5 sm:p-4">
          <div className="text-[11px] sm:text-xs font-medium text-[#6B707A]">Booked</div>
          <div className="font-mono tabular-nums text-sm sm:text-xl font-bold text-[#0D0D10] mt-1 truncate">
            {formatUGXCompact(totalBooked)}
          </div>
        </div>
        <div className="rounded-[20px] bg-[#F6F6F7] p-3.5 sm:p-4">
          <div className="text-[11px] sm:text-xs font-medium text-[#6B707A]">Collected</div>
          <div className="font-mono tabular-nums text-sm sm:text-xl font-bold text-[#0D0D10] mt-1 truncate">
            {formatUGXCompact(totalPaid)}
          </div>
        </div>
        <div className="rounded-[20px] bg-[#0D0D10] text-white p-3.5 sm:p-4">
          <div className="text-[11px] sm:text-xs font-medium text-white/65">Balance due</div>
          <div className="font-mono tabular-nums text-sm sm:text-xl font-bold mt-1 truncate">
            {formatUGXCompact(totalDue)}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-black/[0.08] py-14 px-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F5F7]">
            <ReceiptText className="h-5 w-5 text-[#0D0D10]" />
          </div>
          <h3 className="font-semibold text-base text-[#0D0D10]">
            {orders.length === 0 ? 'No orders yet' : 'No matching orders'}
          </h3>
          <p className="text-sm text-[#6B707A] mt-1 max-w-sm mx-auto">
            {orders.length === 0
              ? 'Orders you save appear here with instant balance tracking and printable PDF receipts.'
              : 'Try clearing the search or choosing another status filter.'}
          </p>
          {orders.length === 0 && (
            <button
              type="button"
              onClick={onNewOrder}
              className="mono-btn-primary mt-5 inline-flex items-center gap-2 min-h-[46px] px-5 rounded-full text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Record first sale</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile-first touch card rows */}
          <div className="md:hidden divide-y divide-black/[0.06] border-t border-b border-black/[0.06]">
            {filtered.map((order) => {
              const { balanceDue, paymentStatus } = getOrderMetrics(order);
              const sizeSummary = order.items
                .map((i) => `${i.label} ×${i.quantity}`)
                .join(', ');

              return (
                <div key={order.id} className="py-3.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order, 'manage')}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[15px] text-[#0D0D10] truncate">
                        {order.customerName}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#8E939E] shrink-0" />
                    </div>
                    <div className="text-xs text-[#6B707A] mt-0.5 tabular-nums truncate">
                      {order.orderNumber} · {formatDateShort(order.createdAt)} · {order.fulfillmentStatus}
                    </div>
                    <div className="text-xs text-[#6B707A] mt-0.5 truncate">{sizeSummary}</div>
                    <div className="mt-1.5 flex items-center gap-2 text-xs font-mono tabular-nums">
                      <span className="font-bold text-[#0D0D10]">{formatUGX(order.total)}</span>
                      <span className="text-[#C0C4CC]">·</span>
                      <span className="font-sans font-medium text-[#6B707A]">
                        {balanceDue > 0 ? `${formatUGXCompact(balanceDue)} due` : paymentStatus}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectOrder(order, 'receipt')}
                      aria-label={`View PDF receipt for ${order.customerName}`}
                      className="mono-btn-primary h-11 w-11 rounded-full flex items-center justify-center cursor-pointer"
                    >
                      <ReceiptText className="h-4 w-4" />
                    </button>
                    <a
                      href={buildWhatsAppReceiptUrl(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp receipt for ${order.customerName}`}
                      className="mono-btn-secondary h-11 w-11 rounded-full flex items-center justify-center"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop high-density aligned ledger table */}
          <div className="hidden md:block rounded-[24px] border border-black/[0.08] overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] text-xs font-semibold text-[#6B707A]">
                    <th className="py-3.5 px-5">Order / Client</th>
                    <th className="py-3.5 px-4">Sizes</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Total</th>
                    <th className="py-3.5 px-4 text-right">Paid</th>
                    <th className="py-3.5 px-4 text-right">Balance</th>
                    <th className="py-3.5 px-5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] text-sm">
                  {filtered.map((order) => {
                    const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
                    const sizeSummary = order.items
                      .map((i) => `${i.label} ×${i.quantity}`)
                      .join(', ');

                    return (
                      <tr key={order.id} className="hover:bg-[#F6F6F7] transition-colors">
                        <td className="py-3.5 px-5">
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order, 'manage')}
                            className="text-left cursor-pointer group"
                          >
                            <div className="font-semibold text-[#0D0D10] group-hover:underline">
                              {order.customerName}
                            </div>
                            <div className="text-xs text-[#6B707A] font-mono tabular-nums mt-0.5">
                              {order.orderNumber} · {formatDateShort(order.createdAt)}
                              {order.customerLocation ? ` · ${order.customerLocation}` : ''}
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 max-w-[240px]">
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order, 'manage')}
                            className="text-left text-xs text-[#6B707A] truncate block max-w-full cursor-pointer"
                            title={sizeSummary}
                          >
                            {sizeSummary}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-semibold text-[#0D0D10]">{order.fulfillmentStatus}</div>
                          <div className="text-[#6B707A]">{paymentStatus}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0D0D10] whitespace-nowrap">
                          {formatUGX(order.total)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6B707A] whitespace-nowrap">
                          {formatUGX(paidAmount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={
                              balanceDue > 0 ? 'font-bold text-[#0D0D10]' : 'font-medium text-[#6B707A]'
                            }
                          >
                            {balanceDue > 0 ? formatUGXCompact(balanceDue) : 'Cleared'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectOrder(order, 'receipt')}
                              aria-label={`View ticket receipt for ${order.customerName}`}
                              title="View & print PDF receipt"
                              className="mono-btn-primary inline-flex items-center justify-center h-9 w-9 rounded-full cursor-pointer"
                            >
                              <ReceiptText className="h-4 w-4" />
                            </button>
                            <a
                              href={buildWhatsAppReceiptUrl(order)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp receipt for ${order.customerName}`}
                              title="Send WhatsApp receipt"
                              className="mono-btn-secondary inline-flex items-center justify-center h-9 w-9 rounded-full"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
