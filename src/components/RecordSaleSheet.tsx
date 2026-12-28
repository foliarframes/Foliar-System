import { useMemo, useState } from 'react';
import { Check, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CATALOG_SIZES,
  DEFAULT_KAMPALA_DELIVERY_FEE,
  KAMPALA_FREE_DELIVERY_THRESHOLD,
  MAX_STANDARD_HEIGHT_CM,
  PAYMENT_METHODS,
} from '../data/catalog';
import {
  DeliveryMode,
  Order,
  OrderItem,
  OrientationOption,
  PaymentMethod,
} from '../types/foliar';
import {
  createId,
  formatUGX,
  generateOrderNumber,
  matchCatalogSizeByDimensions,
  todayDateInputValue,
} from '../utils/format';

interface RecordSaleSheetProps {
  existingOrders: Order[];
  initialOrder?: Order | null;
  onClose: () => void;
  onSaveOrder: (order: Order, isEdit: boolean) => void;
}

export function RecordSaleSheet({
  existingOrders,
  initialOrder = null,
  onClose,
  onSaveOrder,
}: RecordSaleSheetProps) {
  const isEditing = Boolean(initialOrder);
  const [widthInput, setWidthInput] = useState('');
  const [heightInput, setHeightInput] = useState('');
  const [customPriceInput, setCustomPriceInput] = useState('');
  const [qty, setQty] = useState(1);
  const [artworkNote, setArtworkNote] = useState('');
  const [addedItems, setAddedItems] = useState<OrderItem[]>(initialOrder?.items ?? []);

  const [customerName, setCustomerName] = useState(initialOrder?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(initialOrder?.customerPhone ?? '');
  const [customerLocation, setCustomerLocation] = useState(initialOrder?.customerLocation ?? '');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(
    initialOrder?.deliveryMode ?? 'kampala'
  );
  const [deliveryFeeInput, setDeliveryFeeInput] = useState(
    String(
      initialOrder
        ? initialOrder.deliveryFee || DEFAULT_KAMPALA_DELIVERY_FEE
        : DEFAULT_KAMPALA_DELIVERY_FEE
    )
  );
  const [discountInput, setDiscountInput] = useState(
    initialOrder && initialOrder.discount > 0 ? String(initialOrder.discount) : ''
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN MoMo');
  const [paidInput, setPaidInput] = useState('');
  const [orderDate, setOrderDate] = useState(
    initialOrder?.createdAt
      ? initialOrder.createdAt.slice(0, 10)
      : todayDateInputValue()
  );
  const [dueDate, setDueDate] = useState(initialOrder?.dueDate ?? '');
  const [notes, setNotes] = useState(initialOrder?.notes ?? '');
  const [error, setError] = useState('');

  const parsedW = Number(widthInput);
  const parsedH = Number(heightInput);
  const hasDimensions =
    Number.isFinite(parsedW) && parsedW >= 10 && Number.isFinite(parsedH) && parsedH >= 10;

  const priceMatch = useMemo(
    () => (hasDimensions ? matchCatalogSizeByDimensions(parsedW, parsedH, CATALOG_SIZES) : null),
    [hasDimensions, parsedW, parsedH]
  );

  const unitPrice = priceMatch?.exact
    ? priceMatch.exact.price
    : Math.max(0, Math.round(Number(customPriceInput) || 0));

  const orientation: OrientationOption =
    parsedW === parsedH ? 'Square' : parsedW > parsedH ? 'Landscape' : 'Portrait';

  const currentFrameValid = hasDimensions && unitPrice > 0;

  const buildCurrentItem = (): OrderItem | null => {
    if (!currentFrameValid) return null;
    const exact = priceMatch?.exact;
    return {
      id: createId('itm'),
      catalogId: exact?.id,
      label: `${Math.round(parsedW)}cm × ${Math.round(parsedH)}cm`,
      widthCm: Math.round(parsedW),
      heightCm: Math.round(parsedH),
      orientation,
      category: exact ? exact.category : 'Custom',
      unitPrice,
      quantity: qty,
      isCustom: !exact,
      artworkNote: artworkNote.trim() || undefined,
    };
  };

  const handleAddAnotherFrame = () => {
    const item = buildCurrentItem();
    if (!item) {
      setError('Enter valid width, height (min 10cm), and price before adding.');
      return;
    }
    setAddedItems((prev) => [...prev, item]);
    setWidthInput('');
    setHeightInput('');
    setCustomPriceInput('');
    setQty(1);
    setArtworkNote('');
    setError('');
  };

  const removeAddedItem = (id: string) => {
    setAddedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const effectiveItems: OrderItem[] = useMemo(() => {
    if (currentFrameValid) {
      const exact = priceMatch?.exact;
      const pending: OrderItem = {
        id: '__pending__',
        catalogId: exact?.id,
        label: `${Math.round(parsedW)}cm × ${Math.round(parsedH)}cm`,
        widthCm: Math.round(parsedW),
        heightCm: Math.round(parsedH),
        orientation,
        category: exact ? exact.category : 'Custom',
        unitPrice,
        quantity: qty,
        isCustom: !exact,
        artworkNote: artworkNote.trim() || undefined,
      };
      return [...addedItems, pending];
    }
    return addedItems;
  }, [addedItems, currentFrameValid, priceMatch, parsedW, parsedH, orientation, unitPrice, qty, artworkNote]);

  const subtotal = effectiveItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discount = Math.max(0, Math.min(subtotal, Math.round(Number(discountInput) || 0)));
  const netItems = Math.max(0, subtotal - discount);
  const freeDeliveryApplied =
    deliveryMode === 'kampala' && netItems >= KAMPALA_FREE_DELIVERY_THRESHOLD;
  const effectiveDeliveryFee =
    deliveryMode === 'pickup'
      ? 0
      : freeDeliveryApplied
      ? 0
      : Math.max(0, Math.round(Number(deliveryFeeInput) || 0));
  const grandTotal = netItems + effectiveDeliveryFee;
  const existingPaid = initialOrder
    ? initialOrder.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    : 0;
  const paidAmount = isEditing
    ? existingPaid
    : Math.max(0, Math.round(Number(paidInput) || 0));
  const balanceDue = Math.max(0, grandTotal - paidAmount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pendingItem = buildCurrentItem();
    const finalItems = pendingItem ? [...addedItems, pendingItem] : addedItems;

    if (finalItems.length === 0) {
      setError('Enter a frame width and height to calculate the price.');
      return;
    }
    if (!customerName.trim()) {
      setError('Enter the client name.');
      return;
    }

    const order: Order = {
      id: initialOrder?.id ?? createId('ord'),
      orderNumber: initialOrder?.orderNumber ?? generateOrderNumber(existingOrders),
      createdAt: orderDate
        ? new Date(`${orderDate}T12:00:00`).toISOString()
        : initialOrder?.createdAt ?? new Date().toISOString(),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerLocation: customerLocation.trim(),
      items: finalItems,
      subtotal,
      discount,
      deliveryMode,
      deliveryFee: effectiveDeliveryFee,
      freeDeliveryApplied,
      total: grandTotal,
      payments: initialOrder
        ? initialOrder.payments
        : paidAmount > 0
        ? [
            {
              id: createId('pay'),
              amount: paidAmount,
              method: paymentMethod,
              date: orderDate || todayDateInputValue(),
              note: paidAmount >= grandTotal ? 'Paid in full' : 'Deposit paid',
            },
          ]
        : [],
      fulfillmentStatus: initialOrder?.fulfillmentStatus ?? 'Pending',
      notes: notes.trim() || undefined,
      dueDate: dueDate.trim() || undefined,
    };

    onSaveOrder(order, isEditing);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0D10]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Record a sale"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-white text-[#111114] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-6 pt-3 pb-4 border-b border-black/[0.06]">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" aria-hidden="true" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-2xl tracking-tight text-[#111114]">
                {isEditing ? `Edit ${initialOrder?.orderNumber}` : 'Record sale'}
              </h2>
              <p className="text-xs text-[#6B707D] mt-0.5">
                {isEditing
                  ? 'Update client details, frames, delivery, or due date.'
                  : 'Enter width & height in cm — price fills automatically.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sale form"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F3F8] hover:bg-[#E5E8F0] text-[#111114] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sale-width" className="block text-xs font-medium text-[#5C606C] mb-1">
                  Width (cm)
                </label>
                <input
                  id="sale-width"
                  type="number"
                  min={10}
                  inputMode="numeric"
                  value={widthInput}
                  onChange={(e) => {
                    setWidthInput(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 60"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-base font-mono font-bold tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                />
              </div>
              <div>
                <label htmlFor="sale-height" className="block text-xs font-medium text-[#5C606C] mb-1">
                  Height (cm)
                </label>
                <input
                  id="sale-height"
                  type="number"
                  min={10}
                  inputMode="numeric"
                  value={heightInput}
                  onChange={(e) => {
                    setHeightInput(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 80"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-base font-mono font-bold tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                />
              </div>
            </div>

            {hasDimensions && priceMatch?.exact ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F4F5F7] px-4 py-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0D0D10]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{orientation} · Price matched</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-sm text-[#0D0D10]">
                  {formatUGX(priceMatch.exact.price)}
                </span>
              </div>
            ) : hasDimensions ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#5C606C]">Custom size unit price (UGX)</span>
                  {priceMatch?.estimatedPrice && (
                    <button
                      type="button"
                      onClick={() => setCustomPriceInput(String(priceMatch.estimatedPrice))}
                      className="font-mono font-semibold text-[#111114] underline hover:opacity-70 cursor-pointer"
                    >
                      Use ~{formatUGX(priceMatch.estimatedPrice)}
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  inputMode="numeric"
                  value={customPriceInput}
                  onChange={(e) => setCustomPriceInput(e.target.value)}
                  placeholder="Enter unit price (UGX)"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                />
              </div>
            ) : null}

            {hasDimensions && parsedH > MAX_STANDARD_HEIGHT_CM && (
              <p className="text-xs font-medium text-[#B37400]">
                Above {MAX_STANDARD_HEIGHT_CM}cm standard height — confirm custom frame build.
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center rounded-full bg-[#F3F4F8] border border-black/[0.06] p-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white text-[#111114] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-bold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white text-[#111114] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddAnotherFrame}
                disabled={!currentFrameValid}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#111114] hover:bg-[#27272D] disabled:opacity-40 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add another frame</span>
              </button>
            </div>

            {addedItems.length > 0 && (
              <div className="divide-y divide-black/[0.06] rounded-2xl bg-[#F6F7FB] border border-black/[0.06] px-3.5">
                {addedItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111114]">
                        {item.label} × {item.quantity}
                      </span>{' '}
                      <span className="text-[#6B707D]">{item.orientation}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums font-semibold text-[#111114]">
                        {formatUGX(item.unitPrice * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAddedItem(item.id)}
                        aria-label="Remove frame"
                        className="text-[#8A909D] hover:text-[#111114] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-black/[0.06] pt-4">
            <div className="text-xs font-semibold text-[#5C606C]">Client details</div>
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setError('');
              }}
              placeholder="Client name *"
              className="w-full px-4 py-3 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="WhatsApp (077...)"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              />
              <input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              />
            </div>
            <input
              type="text"
              value={customerLocation}
              onChange={(e) => setCustomerLocation(e.target.value)}
              placeholder="Area / location (e.g. Kololo, Ntinda)"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
            />
            <div>
              <label htmlFor="sale-due-date" className="block text-xs font-medium text-[#5C606C] mb-1">
                Due / delivery date (optional — for reminders)
              </label>
              <input
                id="sale-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-black/[0.06] pt-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-[#F3F4F8] border border-black/[0.05]">
              {(
                [
                  { id: 'kampala', label: 'Kampala' },
                  { id: 'pickup', label: 'Pickup' },
                  { id: 'upcountry', label: 'Upcountry' },
                ] as { id: DeliveryMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeliveryMode(opt.id)}
                  className={`min-h-[40px] rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    deliveryMode === opt.id
                      ? 'bg-[#0D0D10] text-white'
                      : 'text-[#6B707A] hover:text-[#0D0D10]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className={`grid gap-2.5 ${deliveryMode !== 'pickup' && !freeDeliveryApplied ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {deliveryMode !== 'pickup' && !freeDeliveryApplied && (
                <div>
                  <label className="block text-xs font-medium text-[#5C606C] mb-1">
                    Delivery fee (UGX)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={deliveryFeeInput}
                    onChange={(e) => setDeliveryFeeInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono tabular-nums text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#5C606C] mb-1">
                  Discount (UGX)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                />
              </div>
            </div>

            {!isEditing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="sale-method"
                    className="block text-xs font-medium text-[#5C606C] mb-1"
                  >
                    Payment method
                  </label>
                  <select
                    id="sale-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-medium text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="sale-paid" className="text-xs font-medium text-[#5C606C]">
                      Amount paid (UGX)
                    </label>
                    {grandTotal > 0 && (
                      <span className="inline-flex items-center gap-2 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setPaidInput(String(Math.round(grandTotal / 2)))}
                          className="text-[#6B707D] hover:text-[#111114] cursor-pointer"
                        >
                          50%
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaidInput(String(grandTotal))}
                          className="text-[#111114] underline hover:opacity-70 cursor-pointer"
                        >
                          Full
                        </button>
                      </span>
                    )}
                  </div>
                  <input
                    id="sale-paid"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    placeholder="0 (unpaid)"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
                  />
                </div>
              </div>
            )}

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Artwork or delivery note (optional)"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-xs text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
            />
          </div>

          <div className="rounded-2xl bg-[#F6F6F7] p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#6B707A]">
              <span>Subtotal ({effectiveItems.reduce((s, i) => s + i.quantity, 0)} pcs)</span>
              <span className="font-mono tabular-nums text-[#0D0D10] font-medium">
                {formatUGX(subtotal)}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#6B707A]">
                <span>Discount</span>
                <span className="font-mono tabular-nums text-[#0D0D10]">-{formatUGX(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6B707A]">
              <span>Delivery</span>
              <span className="font-mono tabular-nums font-semibold text-[#0D0D10]">
                {deliveryMode === 'pickup'
                  ? 'Pickup (FREE)'
                  : freeDeliveryApplied
                  ? 'FREE (500k+)'
                  : formatUGX(effectiveDeliveryFee)}
              </span>
            </div>
            <div className="pt-2 border-t border-black/[0.06] flex justify-between items-baseline text-sm">
              <span className="font-bold text-[#0D0D10]">Total</span>
              <span className="font-display font-extrabold tabular-nums text-xl text-[#0D0D10]">
                {formatUGX(grandTotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs pt-0.5">
              <span className="text-[#0D0D10] font-medium">Paid: {formatUGX(paidAmount)}</span>
              <span className="font-mono tabular-nums font-semibold text-[#6B707A]">
                Due: {formatUGX(balanceDue)}
              </span>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-[#0D0D10]">{error}</p>}

          <button
            type="submit"
            className="mono-btn-primary w-full min-h-[52px] rounded-full font-semibold text-sm cursor-pointer"
          >
            {isEditing ? 'Save changes' : 'Save sale & view receipt'}
          </button>
        </form>
      </div>
    </div>
  );
}
