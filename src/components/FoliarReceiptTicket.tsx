import { useMemo } from 'react';
import { Order } from '../types/foliar';
import { formatDateShort, formatUGX, getOrderMetrics } from '../utils/format';
import { generateBarcodeBars, getReceiptRefCode } from '../utils/receipt';

interface FoliarReceiptTicketProps {
  order: Order;
}

function PerforationDivider() {
  return (
    <div className="relative flex items-center my-1" aria-hidden="true">
      <span className="-ml-[14px] h-[28px] w-[28px] rounded-full bg-[#E5E7EC] shrink-0" />
      <span className="flex-1 mx-2 border-t-[2px] border-dashed border-[#6B7485]/65" />
      <span className="-mr-[14px] h-[28px] w-[28px] rounded-full bg-[#E5E7EC] shrink-0" />
    </div>
  );
}

export function FoliarReceiptTicket({ order }: FoliarReceiptTicketProps) {
  const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
  const totalPieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const refCode = useMemo(() => getReceiptRefCode(order), [order]);
  const barcodeBars = useMemo(
    () => generateBarcodeBars(`${order.id}-${order.orderNumber}`, 300),
    [order.id, order.orderNumber]
  );

  const locationLabel =
    order.customerLocation.trim() ||
    (order.deliveryMode === 'pickup'
      ? 'Workshop Pickup'
      : order.deliveryMode === 'upcountry'
      ? 'Upcountry Delivery'
      : 'Kampala');

  const paymentMethods = Array.from(new Set(order.payments.map((p) => p.method))).join(', ');

  return (
    <div className="foliar-print-ticket rounded-[28px] bg-[#E5E7EC] px-4 py-6 sm:px-8 sm:py-8">
      <article
        aria-label={`Receipt ticket for ${order.customerName}`}
        className="mx-auto w-full max-w-[376px] rounded-[32px] bg-white text-[#111114] shadow-[0_18px_46px_rgba(17,17,20,0.10)] overflow-hidden"
      >
        {/* Top framed logo + customer title */}
        <div className="p-4 pb-3 sm:p-5 sm:pb-4">
          <div className="rounded-[22px] border border-[#DCDEE4] bg-white px-5 py-4 flex items-center justify-center min-h-[116px]">
            <div className="aspect-[2.65/1] w-full max-w-[228px] overflow-hidden flex items-center justify-center">
              <img
                src="/assets/aistudio/LOGO_84698c1b.png"
                alt="Foliar"
                referrerPolicy="no-referrer"
                className="w-full h-auto max-w-none object-contain select-none"
              />
            </div>
          </div>

          <div className="mt-4 text-center px-2">
            <h3 className="font-display font-bold text-[21px] sm:text-[22px] leading-tight tracking-tight text-[#111114]">
              {order.customerName}
            </h3>
            <p className="text-xs font-medium text-[#8A909B] mt-1">
              Custom Framed Canvas · Wood Frame Included
            </p>
          </div>
        </div>

        <PerforationDivider />

        {/* Middle ticket metadata + items & totals */}
        <div className="px-6 py-4 space-y-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            <div>
              <div className="text-[11px] font-medium text-[#9096A2]">Date</div>
              <div className="text-[13.5px] font-bold text-[#111114] mt-0.5 tabular-nums">
                {formatDateShort(order.createdAt)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium text-[#9096A2]">Order No.</div>
              <div className="text-[13.5px] font-bold text-[#111114] font-mono mt-0.5 tabular-nums">
                {order.orderNumber}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[#9096A2]">Location</div>
              <div className="text-[13.5px] font-bold text-[#111114] mt-0.5 truncate">
                {locationLabel}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium text-[#9096A2]">Payment</div>
              <div
                className={`text-[13.5px] font-bold mt-0.5 ${
                  paymentStatus === 'Paid in Full'
                    ? 'text-[#007A5B]'
                    : paymentStatus === 'Deposit Paid'
                    ? 'text-[#B37400]'
                    : 'text-[#C81264]'
                }`}
              >
                {paymentStatus}
              </div>
            </div>
          </div>

          <div className="border-t border-[#ECEEF2] pt-3.5 space-y-2.5">
            <div className="text-[11px] font-semibold text-[#9096A2]">
              Frames ({totalPieces} pcs)
            </div>
            <div className="space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#111114] leading-snug">
                      {item.label}{' '}
                      <span className="font-normal text-[#7A818E]">× {item.quantity}</span>
                    </div>
                    <div className="text-[11px] text-[#9096A2] tabular-nums">
                      {item.orientation} · {formatUGX(item.unitPrice)} ea
                      {item.artworkNote ? ` · ${item.artworkNote}` : ''}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#111114] shrink-0">
                    {formatUGX(item.unitPrice * item.quantity)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#ECEEF2] pt-3.5 space-y-1.5 text-[12.5px]">
            <div className="flex items-center justify-between text-[#7A818E]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-[#111114] font-medium">
                {formatUGX(order.subtotal)}
              </span>
            </div>
            {order.discount > 0 && (
              <div className="flex items-center justify-between text-[#7A818E]">
                <span>Discount</span>
                <span className="font-mono tabular-nums text-[#111114] font-medium">
                  -{formatUGX(order.discount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#7A818E]">
              <span>Delivery</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  order.freeDeliveryApplied || order.deliveryMode === 'pickup'
                    ? 'text-[#007A5B]'
                    : 'text-[#111114]'
                }`}
              >
                {order.deliveryMode === 'pickup'
                  ? 'Pickup (FREE)'
                  : order.freeDeliveryApplied
                  ? 'FREE (500k+)'
                  : formatUGX(order.deliveryFee)}
              </span>
            </div>
            <div className="pt-2 flex items-center justify-between text-[14px]">
              <span className="font-bold text-[#111114]">Total</span>
              <span className="font-mono tabular-nums font-bold text-[#111114] text-[15px]">
                {formatUGX(order.total)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#7A818E]">
              <span>Paid{paymentMethods ? ` (${paymentMethods})` : ''}</span>
              <span className="font-mono tabular-nums font-semibold text-[#007A5B]">
                {formatUGX(paidAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={balanceDue > 0 ? 'font-bold text-[#111114]' : 'text-[#7A818E]'}>
                Balance Due
              </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  balanceDue > 0 ? 'text-[#B37400]' : 'text-[#007A5B]'
                }`}
              >
                {balanceDue > 0 ? formatUGX(balanceDue) : 'UGX 0 · Cleared'}
              </span>
            </div>
          </div>

          {order.notes?.trim() && (
            <p className="text-[11px] text-[#7A818E] pt-1 border-t border-[#ECEEF2]">
              <span className="font-semibold text-[#111114]">Note: </span>
              {order.notes.trim()}
            </p>
          )}
        </div>

        <PerforationDivider />

        {/* Bottom stub: reference code + vertical barcode */}
        <div className="px-6 pt-3 pb-6 text-center space-y-3">
          <div className="font-mono text-[11.5px] tracking-wider text-[#9096A2] tabular-nums">
            {refCode}
          </div>
          <svg
            viewBox="0 0 300 54"
            preserveAspectRatio="none"
            className="w-full h-[52px] text-[#0D0D10]"
            role="img"
            aria-label={`Receipt barcode for ${order.orderNumber}`}
          >
            {barcodeBars.map((bar, idx) => (
              <rect
                key={`${bar.x}-${idx}`}
                x={bar.x}
                y={0}
                width={bar.width}
                height={54}
                fill="currentColor"
              />
            ))}
          </svg>
        </div>
      </article>
    </div>
  );
}
