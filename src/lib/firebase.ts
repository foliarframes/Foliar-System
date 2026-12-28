import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Expense, Order, OrderItem, PaymentEntry } from '../types/foliar';

const app = initializeApp(firebaseConfig);

// Enable offline persistent cache so the app stays usable on mobile with spotty connections
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;
export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Defensive ID and payload sanitization matching firebase-blueprint.json verbatim
const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
  if (cleaned && ID_PATTERN.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampString(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

function clampNumber(value: unknown, max = 1_000_000_000): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n));
}

export function sanitizeItems(items: OrderItem[]): OrderItem[] {
  return items.slice(0, 30).map((item) => {
    const base: OrderItem = {
      id: sanitizeId(item.id, 'itm'),
      label: clampString(item.label, 100) || 'Custom frame',
      widthCm: clampNumber(item.widthCm, 10000),
      heightCm: clampNumber(item.heightCm, 10000),
      orientation:
        item.orientation === 'Landscape' || item.orientation === 'Square'
          ? item.orientation
          : 'Portrait',
      category: item.category || 'Custom',
      unitPrice: clampNumber(item.unitPrice, 1_000_000_000),
      quantity: Math.max(1, clampNumber(item.quantity, 10_000)),
      isCustom: Boolean(item.isCustom),
    };
    if (item.catalogId) {
      base.catalogId = clampString(item.catalogId, 80);
    }
    if (item.artworkNote && item.artworkNote.trim()) {
      base.artworkNote = clampString(item.artworkNote.trim(), 240);
    }
    return base;
  });
}

export function sanitizePayments(payments: PaymentEntry[]): PaymentEntry[] {
  const validMethods = ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'] as const;
  return payments.slice(0, 30).map((p) => {
    const entry: PaymentEntry = {
      id: sanitizeId(p.id, 'pay'),
      amount: clampNumber(p.amount, 1_000_000_000),
      method: validMethods.includes(p.method) ? p.method : 'MTN MoMo',
      date: clampString(p.date, 40) || new Date().toISOString().slice(0, 10),
    };
    if (p.note && p.note.trim()) {
      entry.note = clampString(p.note.trim(), 200);
    }
    return entry;
  });
}

export function toFirestoreOrderFields(order: Order, ownerId: string) {
  const deliveryModes = ['kampala', 'pickup', 'upcountry'] as const;
  const statuses = ['Pending', 'In Production', 'Ready', 'Delivered'] as const;
  return {
    id: sanitizeId(order.id, 'ord'),
    ownerId,
    orderNumber: clampString(order.orderNumber, 40) || 'FLR-000',
    createdAt: clampString(order.createdAt, 40) || new Date().toISOString(),
    customerName: clampString(order.customerName.trim(), 140) || 'Client',
    customerPhone: clampString(order.customerPhone.trim(), 40),
    customerLocation: clampString(order.customerLocation.trim(), 180),
    items: sanitizeItems(order.items),
    subtotal: clampNumber(order.subtotal, 1_000_000_000),
    discount: clampNumber(order.discount, 1_000_000_000),
    deliveryMode: deliveryModes.includes(order.deliveryMode) ? order.deliveryMode : 'kampala',
    deliveryFee: clampNumber(order.deliveryFee, 100_000_000),
    freeDeliveryApplied: Boolean(order.freeDeliveryApplied),
    total: clampNumber(order.total, 1_000_000_000),
    payments: sanitizePayments(order.payments),
    fulfillmentStatus: statuses.includes(order.fulfillmentStatus)
      ? order.fulfillmentStatus
      : 'Pending',
    notes: clampString(order.notes?.trim() ?? '', 1000),
    dueDate: clampString(order.dueDate?.trim() ?? '', 20),
  };
}

export function toFirestoreExpenseFields(expense: Expense, ownerId: string) {
  const categories = [
    'Wood & Frames',
    'Canvas & Ink',
    'Delivery / Boda',
    'Packaging & Hardware',
    'Marketing',
    'Rent & Utilities',
    'Other',
  ] as const;
  const methods = ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'] as const;
  return {
    id: sanitizeId(expense.id, 'exp'),
    ownerId,
    date: clampString(expense.date, 40) || new Date().toISOString().slice(0, 10),
    category: categories.includes(expense.category) ? expense.category : 'Other',
    description: clampString(expense.description.trim(), 240) || 'Expense',
    amount: clampNumber(expense.amount, 1_000_000_000),
    method: methods.includes(expense.method) ? expense.method : 'MTN MoMo',
    vendor: clampString(expense.vendor?.trim() ?? '', 140),
  };
}
