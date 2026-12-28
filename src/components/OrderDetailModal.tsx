import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  Share2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { FULFILLMENT_STATUSES, PAYMENT_METHODS } from '../data/catalog';
import { FulfillmentStatus, Order, PaymentMethod } from '../types/foliar';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppReceiptUrl,
  buildWhatsAppReminderUrl,
  createId,
  formatDateShort,
  formatUGX,
  getDueDateInfo,
  getOrderMetrics,
  todayDateInputValue,
} from '../utils/format';
import {
  downloadReceiptTicketPdf,
  exportReceiptTicketPng,
  preloadReceiptLogo,
  printReceiptTicketPdf,
  shareReceiptTicketPdf,
} from '../utils/receipt';
import { FoliarReceiptTicket } from './FoliarReceiptTicket';

interface OrderDetailModalProps {
  order: Order;
  initialTab?: 'receipt' | 'manage';
  onClose: () => void;
  onEditOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: FulfillmentStatus) => void;
  onAddPayment: (
    orderId: string,
    payment: { id: string; amount: number; method: PaymentMethod; date: string; note?: string }
  ) => void;
  onDeletePayment: (orderId: string, paymentId: string) => void;
  onDeleteOrder: (orderId: string) => void;
  onNotify: (message: string) => void;
}

export function OrderDetailModal({
  order,
  initialTab = 'receipt',
  onClose,
  onEditOrder,
  onUpdateStatus,
  onAddPayment,
  onDeletePayment,
  onDeleteOrder,
  onNotify,
}: OrderDetailModalProps) {
  const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
  const dueInfo = order.fulfillmentStatus === 'Delivered' ? null : getDueDateInfo(order.dueDate);
  const [activeTab, setActiveTab] = useState<'receipt' | 'manage'>(initialTab);
  const [amountInput, setAmountInput] = useState(balanceDue > 0 ? String(balanceDue) : '');
  const [method, setMethod] = useState<PaymentMethod>('MTN MoMo');
  const [date, setDate] = useState(todayDateInputValue());
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState<'print' | 'share' | 'pdf' | 'png' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    preloadReceiptLogo();
  }, []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [order.id, initialTab]);

  useEffect(() => {
    setAmountInput(balanceDue > 0 ? String(balanceDue) : '');
  }, [balanceDue, order.id]);

  const waUrl = buildWhatsAppReceiptUrl(order);

  const handlePrintPdf = async () => {
    if (busyAction) return;
    setBusyAction('print');
    try {
      await printReceiptTicketPdf(order);
      onNotify(`PDF saved & print opened (${order.orderNumber})`);
    } catch {
      onNotify('Opening print preview...');
      window.print();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSharePdf = async () => {
    if (busyAction) return;
    setBusyAction('share');
    try {
      const outcome = await shareReceiptTicketPdf(order);
      if (outcome === 'shared') {
        onNotify(`Shared receipt PDF (${order.orderNumber})`);
      } else if (outcome === 'downloaded') {
        onNotify(`Downloaded receipt PDF (${order.orderNumber})`);
      }
    } catch {
      onNotify('Could not share receipt PDF');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (busyAction) return;
    setBusyAction('pdf');
    try {
      await downloadReceiptTicketPdf(order);
      onNotify(`Downloaded receipt PDF (${order.orderNumber})`);
    } catch {
      onNotify('Could not download receipt PDF');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPng = async () => {
    if (busyAction) return;
    setBusyAction('png');
    try {
      await exportReceiptTicketPng(order);
      onNotify(`Downloaded receipt PNG (${order.orderNumber})`);
    } catch {
      onNotify('Could not export receipt image');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyReceipt = async () => {
    const text = buildWhatsAppReceiptText(order);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('Receipt copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Unable to copy receipt automatically');
    }
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/,/g, ''));
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    onAddPayment(order.id, {
      id: createId('pay'),
      amount: Math.round(numeric),
      method,
      date: date || todayDateInputValue(),
      note: note.trim() || undefined,
    });
    const remaining = Math.max(0, balanceDue - Math.round(numeric));
    setAmountInput(remaining > 0 ? String(remaining) : '');
    setNote('');
    onNotify(`Recorded ${formatUGX(numeric)} via ${method}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0D10]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${order.orderNumber} details`}
    >
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white text-[#0D0D10] shadow-2xl">
        <div className="sticky top-0 z-10 px-5 pt-2.5 pb-4 sm:px-6 sm:pt-4 bg-white/95 backdrop-blur-sm border-b border-black/[0.06] space-y-3.5">
          <div className="sm:hidden w-10 h-1 rounded-full bg-black/15 mx-auto" aria-hidden="true" />

          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B707A] font-mono tabular-nums">
                <span>{order.orderNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDateShort(order.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-semibold text-[#0D0D10]">{paymentStatus}</span>
                {dueInfo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-sans font-semibold ${
                        dueInfo.isOverdue || dueInfo.isToday
                          ? 'text-[#0D0D10] underline'
                          : 'text-[#6B707A]'
                      }`}
                    >
                      {dueInfo.label}
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5 text-[#0D0D10] truncate">
                {order.customerName}
              </h2>
              {(order.customerPhone || order.customerLocation) && (
                <p className="text-xs sm:text-sm text-[#6B707A] mt-0.5 truncate">
                  {[order.customerPhone, order.customerLocation].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onEditOrder(order)}
                aria-label="Edit order"
                title="Edit order"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F5F7] hover:bg-[#E7E9ED] text-[#0D0D10] transition-colors cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close order details"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F5F7] hover:bg-[#E7E9ED] text-[#0D0D10] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="inline-flex p-1 rounded-full bg-[#F4F5F7] border border-black/[0.05]">
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'manage'
                  ? 'bg-[#0D0D10] text-white'
                  : 'text-[#6B707A] hover:text-[#0D0D10]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>Order details</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('receipt')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'receipt'
                  ? 'bg-[#0D0D10] text-white'
                  : 'text-[#6B707A] hover:text-[#0D0D10]'
              }`}
            >
              <ReceiptText className="h-3.5 w-3.5 shrink-0" />
              <span>Receipt</span>
            </button>
          </div>
        </div>

        {activeTab === 'receipt' ? (
          <div className="p-5 sm:p-6 space-y-4">
            {/* Preserved white perforated ticket receipt — unchanged */}
            <FoliarReceiptTicket order={order} />

            {/* Instant PDF print & share controls */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={busyAction !== null}
                className="mono-btn-primary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full disabled:opacity-60 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>{busyAction === 'print' ? 'Preparing...' : 'Print PDF'}</span>
              </button>
              <button
                type="button"
                onClick={handleSharePdf}
                disabled={busyAction !== null}
                className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full disabled:opacity-60 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <Share2 className="h-4 w-4 shrink-0" />
                <span>{busyAction === 'share' ? 'Sharing...' : 'Share PDF'}</span>
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full text-sm font-semibold whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleCopyReceipt}
                className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-5 text-xs font-medium text-[#6B707A]">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 hover:text-[#0D0D10] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{busyAction === 'pdf' ? 'Saving PDF...' : 'Download PDF'}</span>
              </button>
              <span aria-hidden="true" className="text-[#D0D3D9]">·</span>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 hover:text-[#0D0D10] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{busyAction === 'png' ? 'Saving PNG...' : 'Download PNG'}</span>
              </button>
            </div>

            {balanceDue > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F6F6F7] px-4 py-3 text-sm">
                <div>
                  <span className="text-[#6B707A]">Balance remaining: </span>
                  <span className="font-mono tabular-nums font-bold text-[#0D0D10]">
                    {formatUGX(balanceDue)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('manage')}
                  className="text-xs font-semibold text-[#0D0D10] underline hover:opacity-70 cursor-pointer whitespace-nowrap"
                >
                  Record payment
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl bg-[#F6F6F7] p-3.5">
                <div className="text-xs text-[#6B707A]">Order Total</div>
                <div className="font-mono tabular-nums text-sm sm:text-lg font-bold text-[#0D0D10] mt-1">
                  {formatUGX(order.total)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F6F6F7] p-3.5">
                <div className="text-xs text-[#6B707A]">Paid</div>
                <div className="font-mono tabular-nums text-sm sm:text-lg font-bold text-[#0D0D10] mt-1">
                  {formatUGX(paidAmount)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#0D0D10] text-white p-3.5">
                <div className="text-xs text-white/65">Balance</div>
                <div className="font-mono tabular-nums text-sm sm:text-lg font-bold mt-1">
                  {formatUGX(balanceDue)}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('receipt')}
                className="mono-btn-primary flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                <ReceiptText className="h-4 w-4 shrink-0" />
                <span>View ticket receipt</span>
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full text-sm font-semibold whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleCopyReceipt}
                className="mono-btn-secondary inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {(balanceDue > 0 || dueInfo) && (
              <a
                href={buildWhatsAppReminderUrl(order)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F6F7] hover:bg-[#ECEEF0] text-[#0D0D10] flex items-center justify-between gap-3 text-xs font-semibold transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                  <Bell className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {balanceDue > 0
                      ? `Send balance reminder (${formatUGX(balanceDue)})`
                      : `Send delivery update (${dueInfo?.label})`}
                  </span>
                </span>
                <span className="underline shrink-0">WhatsApp</span>
              </a>
            )}

            <div>
              <div className="text-xs font-semibold text-[#6B707A] mb-2">Fulfillment status</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FULFILLMENT_STATUSES.map((status) => {
                  const active = order.fulfillmentStatus === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => onUpdateStatus(order.id, status)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0D0D10] text-white'
                          : 'bg-[#F4F5F7] text-[#6B707A] hover:text-[#0D0D10]'
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-black/[0.06] pt-5">
              <h3 className="text-sm font-bold text-[#0D0D10] mb-3">
                Frames &amp; sizes ({order.items.reduce((s, i) => s + i.quantity, 0)} pcs)
              </h3>
              <div className="divide-y divide-black/[0.06]">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <div className="font-semibold text-sm text-[#0D0D10]">
                        {item.label}{' '}
                        <span className="font-normal text-[#6B707A]">× {item.quantity}</span>
                      </div>
                      <div className="text-xs text-[#6B707A] mt-0.5 tabular-nums">
                        {item.orientation} · {formatUGX(item.unitPrice)} each
                      </div>
                      {item.artworkNote && (
                        <div className="text-xs text-[#4A4E57] mt-1">{item.artworkNote}</div>
                      )}
                    </div>
                    <div className="font-mono tabular-nums text-sm font-semibold text-[#0D0D10] shrink-0">
                      {formatUGX(item.unitPrice * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-black/[0.06] space-y-1.5 text-sm">
                <div className="flex justify-between text-[#6B707A]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#0D0D10]">{formatUGX(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-[#6B707A]">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums text-[#0D0D10]">-{formatUGX(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6B707A]">
                  <span>
                    {order.deliveryMode === 'pickup'
                      ? 'Workshop Pickup'
                      : order.freeDeliveryApplied
                      ? 'Kampala Delivery & Install (500k+ Free)'
                      : order.deliveryMode === 'kampala'
                      ? 'Kampala Delivery'
                      : 'Upcountry Delivery'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#0D0D10]">
                    {order.freeDeliveryApplied || order.deliveryMode === 'pickup'
                      ? 'FREE'
                      : formatUGX(order.deliveryFee)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-black/[0.06] pt-5">
              <h3 className="text-sm font-bold text-[#0D0D10] mb-3">Payments recorded</h3>

              {order.payments.length === 0 ? (
                <p className="text-sm text-[#6B707A] mb-4">No payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-black/[0.06] mb-4">
                  {order.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-medium text-[#0D0D10]">
                          {payment.method}{' '}
                          <span className="text-[#6B707A] font-normal text-xs">
                            · {formatDateShort(payment.date)}
                          </span>
                        </div>
                        {payment.note && (
                          <div className="text-xs text-[#6B707A]">{payment.note}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums font-semibold text-[#0D0D10]">
                          {formatUGX(payment.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeletePayment(order.id, payment.id)}
                          aria-label="Remove payment entry"
                          className="h-9 w-9 flex items-center justify-center rounded-full text-[#6B707A] hover:bg-[#F4F5F7] hover:text-[#0D0D10] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleRecordPayment}
                className="rounded-2xl bg-[#F6F6F7] p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-[#0D0D10]">
                  Record payment / clear balance
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Amount (UGX)"
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-black/[0.08] text-sm font-mono tabular-nums text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                  />
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-black/[0.08] text-sm text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-black/[0.08] text-sm font-mono text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional reference (e.g. MoMo ID)"
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-black/[0.08] text-sm text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                  />
                  <button
                    type="submit"
                    className="mono-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>Add payment</span>
                  </button>
                </div>
              </form>
            </div>

            {order.notes && (
              <div className="border-t border-black/[0.06] pt-4 text-sm text-[#6B707A]">
                <span className="font-semibold text-[#0D0D10]">Notes: </span>
                {order.notes}
              </div>
            )}

            <div className="border-t border-black/[0.06] pt-4 flex items-center justify-between gap-3">
              {confirmDelete ? (
                <div className="flex items-center gap-2 w-full justify-between">
                  <span className="text-sm font-medium text-[#0D0D10]">
                    Delete {order.orderNumber} permanently?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="mono-btn-secondary min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteOrder(order.id);
                        onClose();
                      }}
                      className="mono-btn-primary min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Confirm delete
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-[#6B707A] hover:text-[#0D0D10] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete order</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
