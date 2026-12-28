import { Expense, Order, OrderSummaryMetrics, PaymentStatus } from '../types/foliar';

export function formatUGX(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `UGX ${safe.toLocaleString('en-UG')}`;
}

export function formatUGXNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safe.toLocaleString('en-UG');
}

export function formatUGXCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, '');
    return `${sign}${val}M`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1).replace(/\.0$/, '');
    return `${sign}${val}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatDateShort(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function todayDateInputValue(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function createId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function generateOrderNumber(existingOrders: Order[]): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const nextSeq = existingOrders.length + 1;
  return `FLR-${yy}${mm}-${String(nextSeq).padStart(3, '0')}`;
}

export function getOrderMetrics(order: Order): OrderSummaryMetrics {
  const paidAmount = order.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const balanceDue = Math.max(0, order.total - paidAmount);
  let paymentStatus: PaymentStatus = 'Unpaid';
  if (order.total === 0 || paidAmount >= order.total) {
    paymentStatus = 'Paid in Full';
  } else if (paidAmount > 0) {
    paymentStatus = 'Deposit Paid';
  }
  return { paidAmount, balanceDue, paymentStatus };
}

export function normalizeUgandaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('256') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `256${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('3') || digits.startsWith('2'))) {
    return `256${digits}`;
  }
  return digits;
}

export function buildWhatsAppReceiptText(order: Order): string {
  const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
  const lines: string[] = [];

  lines.push(`*FOLIAR — KAMPALA*`);
  lines.push(`Custom Wood-Framed Canvas Prints`);
  lines.push(`----------------------------`);
  lines.push(`Receipt: ${order.orderNumber}`);
  lines.push(`Date: ${formatDateShort(order.createdAt)}`);
  lines.push(`Client: ${order.customerName}`);
  if (order.customerLocation) {
    lines.push(`Location: ${order.customerLocation}`);
  }
  lines.push(`----------------------------`);
  lines.push(`*ITEMS (Wood Frame Included)*`);

  for (const item of order.items) {
    const lineTotal = item.unitPrice * item.quantity;
    lines.push(
      `• ${item.label} (${item.orientation}) × ${item.quantity} — ${formatUGX(lineTotal)}`
    );
    if (item.artworkNote?.trim()) {
      lines.push(`  Note: ${item.artworkNote.trim()}`);
    }
  }

  lines.push(`----------------------------`);
  lines.push(`Subtotal: ${formatUGX(order.subtotal)}`);
  if (order.discount > 0) {
    lines.push(`Discount: -${formatUGX(order.discount)}`);
  }

  if (order.deliveryMode === 'pickup') {
    lines.push(`Delivery: Workshop Pickup (UGX 0)`);
  } else if (order.freeDeliveryApplied) {
    lines.push(`Delivery & Install (Kampala): FREE (UGX 500k+ order)`);
  } else if (order.deliveryMode === 'kampala') {
    lines.push(`Delivery (Kampala): ${formatUGX(order.deliveryFee)}`);
  } else {
    lines.push(`Delivery (Upcountry): ${formatUGX(order.deliveryFee)}`);
  }

  lines.push(`*TOTAL: ${formatUGX(order.total)}*`);
  lines.push(`Paid: ${formatUGX(paidAmount)} (${paymentStatus})`);

  if (order.payments.length > 0) {
    const methods = Array.from(new Set(order.payments.map((p) => p.method))).join(', ');
    lines.push(`Method: ${methods}`);
  }

  if (balanceDue > 0) {
    lines.push(`*BALANCE DUE: ${formatUGX(balanceDue)}*`);
  } else {
    lines.push(`Balance Due: UGX 0 (Cleared)`);
  }

  lines.push(`Status: ${order.fulfillmentStatus}`);
  if (order.notes?.trim()) {
    lines.push(`Notes: ${order.notes.trim()}`);
  }
  lines.push(`----------------------------`);
  lines.push(`Thank you for choosing Foliar! 🌿`);

  return lines.join('\n');
}

export function buildWhatsAppReceiptUrl(order: Order): string {
  const message = buildWhatsAppReceiptText(order);
  const phone = normalizeUgandaPhone(order.customerPhone);
  const encoded = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportOrdersToCsv(orders: Order[]): void {
  const headers = [
    'Order Number',
    'Date',
    'Customer Name',
    'Phone',
    'Location',
    'Items',
    'Total Pieces',
    'Subtotal (UGX)',
    'Discount (UGX)',
    'Delivery Mode',
    'Delivery Fee (UGX)',
    'Free Delivery Applied',
    'Total (UGX)',
    'Paid (UGX)',
    'Balance Due (UGX)',
    'Payment Status',
    'Payment Methods',
    'Fulfillment Status',
    'Notes',
  ];

  const rows = orders.map((order) => {
    const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
    const itemsText = order.items
      .map((i) => `${i.label} (${i.orientation}) x${i.quantity}`)
      .join(' | ');
    const totalPieces = order.items.reduce((sum, i) => sum + i.quantity, 0);
    const methods = Array.from(new Set(order.payments.map((p) => p.method))).join(' / ');

    return [
      order.orderNumber,
      formatDateShort(order.createdAt),
      order.customerName,
      order.customerPhone,
      order.customerLocation,
      itemsText,
      totalPieces,
      order.subtotal,
      order.discount,
      order.deliveryMode,
      order.deliveryFee,
      order.freeDeliveryApplied ? 'Yes' : 'No',
      order.total,
      paidAmount,
      balanceDue,
      paymentStatus,
      methods,
      order.fulfillmentStatus,
      order.notes ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  downloadFile(`foliar-orders-${todayDateInputValue()}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportExpensesToCsv(expenses: Expense[]): void {
  const headers = ['Date', 'Category', 'Description', 'Payment Method', 'Vendor', 'Amount (UGX)'];
  const rows = expenses.map((e) =>
    [e.date, e.category, e.description, e.method, e.vendor ?? '', e.amount]
      .map(escapeCsvCell)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  downloadFile(`foliar-expenses-${todayDateInputValue()}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportFullBackupJson(orders: Order[], expenses: Expense[]): void {
  const payload = {
    studio: 'Foliar Kampala',
    currency: 'UGX',
    exportedAt: new Date().toISOString(),
    orders,
    expenses,
  };
  downloadFile(
    `foliar-backup-${todayDateInputValue()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export interface DueDateInfo {
  label: string;
  isOverdue: boolean;
  isToday: boolean;
  isSoon: boolean;
}

export function getDueDateInfo(dueDate?: string): DueDateInfo | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) return null;
  const target = new Date(`${dueDate.trim()}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);

  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return {
      label: days === 1 ? '1 day overdue' : `${days} days overdue`,
      isOverdue: true,
      isToday: false,
      isSoon: true,
    };
  }
  if (diffDays === 0) {
    return { label: 'Due today', isOverdue: false, isToday: true, isSoon: true };
  }
  if (diffDays === 1) {
    return { label: 'Due tomorrow', isOverdue: false, isToday: false, isSoon: true };
  }
  if (diffDays <= 3) {
    return { label: `Due in ${diffDays}d`, isOverdue: false, isToday: false, isSoon: true };
  }
  return {
    label: `Due ${formatDateShort(dueDate)}`,
    isOverdue: false,
    isToday: false,
    isSoon: false,
  };
}

export function buildWhatsAppReminderText(order: Order): string {
  const { paidAmount, balanceDue } = getOrderMetrics(order);
  const lines: string[] = [];
  lines.push(`Hello ${order.customerName},`);
  lines.push('');
  if (balanceDue > 0) {
    lines.push(
      `Friendly reminder from *Foliar* regarding your custom framed canvas order *${order.orderNumber}*.`
    );
    lines.push(`• Total: ${formatUGX(order.total)}`);
    lines.push(`• Paid: ${formatUGX(paidAmount)}`);
    lines.push(`• *Balance due: ${formatUGX(balanceDue)}*`);
    if (order.dueDate) {
      lines.push(`• Target date: ${formatDateShort(order.dueDate)}`);
    }
    lines.push('');
    lines.push(
      order.fulfillmentStatus === 'Ready'
        ? `Your order is ready! Let us know when you'd like delivery or pickup.`
        : `Status: ${order.fulfillmentStatus}. Please let us know if you need our MTN MoMo / Airtel Money details to clear the balance.`
    );
  } else {
    lines.push(
      `Quick update from *Foliar* on your order *${order.orderNumber}* (${order.fulfillmentStatus}).`
    );
    if (order.dueDate) {
      lines.push(`Scheduled date: ${formatDateShort(order.dueDate)}`);
    }
    lines.push(`Your payment is cleared in full — thank you!`);
  }
  return lines.join('\n');
}

export function buildWhatsAppReminderUrl(order: Order): string {
  const phone = normalizeUgandaPhone(order.customerPhone);
  const encoded = encodeURIComponent(buildWhatsAppReminderText(order));
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function parseBackupJson(
  rawText: string
): { orders: Order[]; expenses: Expense[] } {
  const parsed: unknown = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const obj = parsed as { orders?: unknown; expenses?: unknown };
  if (!Array.isArray(obj.orders) && !Array.isArray(obj.expenses)) {
    throw new Error('Backup file has no orders or expenses.');
  }

  const validMethods = ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'];
  const validStatuses = ['Pending', 'In Production', 'Ready', 'Delivered'];
  const validModes = ['kampala', 'pickup', 'upcountry'];
  const validCategories = [
    'Wood & Frames',
    'Canvas & Ink',
    'Delivery / Boda',
    'Packaging & Hardware',
    'Marketing',
    'Rent & Utilities',
    'Other',
  ];

  const orders: Order[] = Array.isArray(obj.orders)
    ? obj.orders
        .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
        .map((o) => {
          const itemsRaw = Array.isArray(o.items) ? o.items : [];
          const items = itemsRaw
            .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
            .slice(0, 30)
            .map((i) => ({
              id: typeof i.id === 'string' && i.id ? i.id : createId('itm'),
              catalogId: typeof i.catalogId === 'string' ? i.catalogId : undefined,
              label: typeof i.label === 'string' && i.label ? i.label : 'Canvas frame',
              widthCm: Math.max(0, Number(i.widthCm) || 0),
              heightCm: Math.max(0, Number(i.heightCm) || 0),
              orientation: (i.orientation === 'Landscape' || i.orientation === 'Square'
                ? i.orientation
                : 'Portrait') as Order['items'][number]['orientation'],
              category:
                typeof i.category === 'string' ? (i.category as Order['items'][number]['category']) : 'Custom',
              unitPrice: Math.max(0, Math.round(Number(i.unitPrice) || 0)),
              quantity: Math.max(1, Math.round(Number(i.quantity) || 1)),
              isCustom: Boolean(i.isCustom),
              artworkNote: typeof i.artworkNote === 'string' ? i.artworkNote : undefined,
            }));

          const paymentsRaw = Array.isArray(o.payments) ? o.payments : [];
          const payments = paymentsRaw
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .slice(0, 30)
            .map((p) => ({
              id: typeof p.id === 'string' && p.id ? p.id : createId('pay'),
              amount: Math.max(0, Math.round(Number(p.amount) || 0)),
              method: validMethods.includes(String(p.method))
                ? (String(p.method) as Order['payments'][number]['method'])
                : 'MTN MoMo',
              date: typeof p.date === 'string' && p.date ? p.date : todayDateInputValue(),
              note: typeof p.note === 'string' ? p.note : undefined,
            }));

          return {
            id: typeof o.id === 'string' && o.id ? o.id : createId('ord'),
            orderNumber:
              typeof o.orderNumber === 'string' && o.orderNumber ? o.orderNumber : 'FLR-IMP',
            createdAt:
              typeof o.createdAt === 'string' && o.createdAt
                ? o.createdAt
                : new Date().toISOString(),
            customerName:
              typeof o.customerName === 'string' && o.customerName ? o.customerName : 'Client',
            customerPhone: typeof o.customerPhone === 'string' ? o.customerPhone : '',
            customerLocation: typeof o.customerLocation === 'string' ? o.customerLocation : '',
            items: items.length > 0 ? items : [
              {
                id: createId('itm'),
                label: 'Custom frame',
                widthCm: 0,
                heightCm: 0,
                orientation: 'Portrait',
                category: 'Custom',
                unitPrice: Math.max(0, Math.round(Number(o.total) || 0)),
                quantity: 1,
                isCustom: true,
              },
            ],
            subtotal: Math.max(0, Math.round(Number(o.subtotal) || 0)),
            discount: Math.max(0, Math.round(Number(o.discount) || 0)),
            deliveryMode: validModes.includes(String(o.deliveryMode))
              ? (String(o.deliveryMode) as Order['deliveryMode'])
              : 'kampala',
            deliveryFee: Math.max(0, Math.round(Number(o.deliveryFee) || 0)),
            freeDeliveryApplied: Boolean(o.freeDeliveryApplied),
            total: Math.max(0, Math.round(Number(o.total) || 0)),
            payments,
            fulfillmentStatus: validStatuses.includes(String(o.fulfillmentStatus))
              ? (String(o.fulfillmentStatus) as Order['fulfillmentStatus'])
              : 'Pending',
            notes: typeof o.notes === 'string' && o.notes ? o.notes : undefined,
            dueDate: typeof o.dueDate === 'string' && o.dueDate ? o.dueDate : undefined,
          };
        })
    : [];

  const expenses: Expense[] = Array.isArray(obj.expenses)
    ? obj.expenses
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e) => ({
          id: typeof e.id === 'string' && e.id ? e.id : createId('exp'),
          date: typeof e.date === 'string' && e.date ? e.date : todayDateInputValue(),
          category: validCategories.includes(String(e.category))
            ? (String(e.category) as Expense['category'])
            : 'Other',
          description:
            typeof e.description === 'string' && e.description ? e.description : 'Expense',
          amount: Math.max(0, Math.round(Number(e.amount) || 0)),
          method: validMethods.includes(String(e.method))
            ? (String(e.method) as Expense['method'])
            : 'MTN MoMo',
          vendor: typeof e.vendor === 'string' && e.vendor ? e.vendor : undefined,
        }))
    : [];

  return { orders, expenses };
}

export interface PriceMatchResult {
  exact: {
    id: string;
    label: string;
    widthCm: number;
    heightCm: number;
    price: number;
    category: import('../types/foliar').SizeCategory;
    orientationLocked?: 'Square' | 'Portrait' | 'Landscape';
    rotated: boolean;
  } | null;
  estimatedPrice: number | null;
  nearestLabel: string | null;
}

export function matchCatalogSizeByDimensions(
  widthCm: number,
  heightCm: number,
  catalog: import('../types/foliar').CatalogSize[]
): PriceMatchResult {
  if (!Number.isFinite(widthCm) || widthCm <= 0 || !Number.isFinite(heightCm) || heightCm <= 0) {
    return { exact: null, estimatedPrice: null, nearestLabel: null };
  }

  const w = Math.round(widthCm);
  const h = Math.round(heightCm);

  // 1. Exact orientation match
  const exactDirect = catalog.find((c) => c.widthCm === w && c.heightCm === h);
  if (exactDirect) {
    return {
      exact: { ...exactDirect, rotated: false },
      estimatedPrice: exactDirect.price,
      nearestLabel: exactDirect.label,
    };
  }

  // 2. Rotated match (Portrait <-> Landscape share the exact same price)
  const exactRotated = catalog.find((c) => c.widthCm === h && c.heightCm === w);
  if (exactRotated) {
    return {
      exact: { ...exactRotated, rotated: true },
      estimatedPrice: exactRotated.price,
      nearestLabel: exactRotated.label,
    };
  }

  // 3. Nearest area-based estimate rounded cleanly to nearest 5,000 UGX
  const targetArea = w * h;
  let closest = catalog[0];
  let smallestRatioDiff = Infinity;
  for (const entry of catalog) {
    const entryArea = entry.widthCm * entry.heightCm;
    const diff = Math.abs(entryArea - targetArea) / Math.max(targetArea, entryArea);
    if (diff < smallestRatioDiff) {
      smallestRatioDiff = diff;
      closest = entry;
    }
  }
  const scaled = (closest.price * targetArea) / (closest.widthCm * closest.heightCm);
  const roundedEstimate = Math.max(25_000, Math.round(scaled / 5_000) * 5_000);

  return {
    exact: null,
    estimatedPrice: roundedEstimate,
    nearestLabel: closest.label,
  };
}

