export type TabId = 'home' | 'orders' | 'analytics';

export type SizeCategory =
  | 'Portrait / Landscape'
  | 'Square'
  | 'Large'
  | 'Extra-Wide'
  | 'Large Portrait + Square';

export interface CatalogSize {
  id: string;
  widthCm: number;
  heightCm: number;
  label: string;
  category: SizeCategory;
  price: number;
  orientationLocked?: 'Square' | 'Portrait' | 'Landscape';
}

export type OrientationOption = 'Portrait' | 'Landscape' | 'Square';

export interface OrderItem {
  id: string;
  catalogId?: string;
  label: string;
  widthCm: number;
  heightCm: number;
  orientation: OrientationOption;
  category: SizeCategory | 'Custom';
  unitPrice: number;
  quantity: number;
  isCustom: boolean;
  artworkNote?: string;
}

export type PaymentMethod = 'MTN MoMo' | 'Airtel Money' | 'Cash' | 'Bank Transfer';

export interface PaymentEntry {
  id: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  note?: string;
}

export type DeliveryMode = 'kampala' | 'pickup' | 'upcountry';

export type FulfillmentStatus = 'Pending' | 'In Production' | 'Ready' | 'Delivered';

export type PaymentStatus = 'Unpaid' | 'Deposit Paid' | 'Paid in Full';

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerLocation: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryMode: DeliveryMode;
  deliveryFee: number;
  freeDeliveryApplied: boolean;
  total: number;
  payments: PaymentEntry[];
  fulfillmentStatus: FulfillmentStatus;
  notes?: string;
  dueDate?: string;
}

export type ExpenseCategory =
  | 'Wood & Frames'
  | 'Canvas & Ink'
  | 'Delivery / Boda'
  | 'Packaging & Hardware'
  | 'Marketing'
  | 'Rent & Utilities'
  | 'Other';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  method: PaymentMethod;
  vendor?: string;
}

export interface OrderSummaryMetrics {
  paidAmount: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
}
