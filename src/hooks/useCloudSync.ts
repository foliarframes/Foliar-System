import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeId,
  sanitizePayments,
  testConnection,
  toFirestoreExpenseFields,
  toFirestoreOrderFields,
} from '../lib/firebase';
import { Expense, FulfillmentStatus, Order, PaymentEntry } from '../types/foliar';

interface UseCloudSyncOptions {
  onRemoteOrders: (orders: Order[]) => void;
  onRemoteExpenses: (expenses: Expense[]) => void;
  onToast: (message: string) => void;
}

export function useCloudSync({
  onRemoteOrders,
  onRemoteExpenses,
  onToast,
}: UseCloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [syncReady, setSyncReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [cloudOrderIds, setCloudOrderIds] = useState<Set<string>>(new Set());
  const [cloudExpenseIds, setCloudExpenseIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setProfileReady(false);
      setSyncReady(false);

      if (!nextUser) {
        setCloudOrderIds(new Set());
        setCloudExpenseIds(new Set());
        return;
      }

      const userPath = `users/${nextUser.uid}`;
      try {
        const ref = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(ref);
        const safeName = (nextUser.displayName || nextUser.email?.split('@')[0] || 'Foliar Owner').slice(0, 120);
        const safeEmail = (nextUser.email || '').slice(0, 200);
        if (!snap.exists()) {
          await setDoc(ref, {
            ownerId: nextUser.uid,
            displayName: safeName,
            email: safeEmail,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            displayName: safeName,
            email: safeEmail,
            serverUpdatedAt: serverTimestamp(),
          });
        }
        setProfileReady(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !profileReady || !uid) return;

    const ordersPath = `users/${uid}/orders`;
    const expensesPath = `users/${uid}/expenses`;

    let gotOrders = false;
    let gotExpenses = false;

    const ordersQuery = query(
      collection(db, 'users', uid, 'orders'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const expensesQuery = query(
      collection(db, 'users', uid, 'expenses'),
      where('ownerId', '==', uid),
      limit(500)
    );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const list: Order[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<Order> & { notes?: string; dueDate?: string };
          return {
            id: raw.id || d.id,
            orderNumber: raw.orderNumber || 'FLR-000',
            createdAt: raw.createdAt || new Date().toISOString(),
            customerName: raw.customerName || 'Client',
            customerPhone: raw.customerPhone || '',
            customerLocation: raw.customerLocation || '',
            items: Array.isArray(raw.items) ? raw.items : [],
            subtotal: Number(raw.subtotal) || 0,
            discount: Number(raw.discount) || 0,
            deliveryMode: raw.deliveryMode || 'kampala',
            deliveryFee: Number(raw.deliveryFee) || 0,
            freeDeliveryApplied: Boolean(raw.freeDeliveryApplied),
            total: Number(raw.total) || 0,
            payments: Array.isArray(raw.payments) ? raw.payments : [],
            fulfillmentStatus: raw.fulfillmentStatus || 'Pending',
            notes: raw.notes || undefined,
            dueDate: raw.dueDate || undefined,
          };
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setCloudOrderIds(new Set(list.map((o) => o.id)));
        onRemoteOrders(list);
        gotOrders = true;
        if (gotOrders && gotExpenses) setSyncReady(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, ordersPath);
      }
    );

    const unsubExpenses = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const list: Expense[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<Expense> & { vendor?: string };
          return {
            id: raw.id || d.id,
            date: raw.date || new Date().toISOString().slice(0, 10),
            category: raw.category || 'Other',
            description: raw.description || 'Expense',
            amount: Number(raw.amount) || 0,
            method: raw.method || 'MTN MoMo',
            vendor: raw.vendor || undefined,
          };
        });
        list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setCloudExpenseIds(new Set(list.map((e) => e.id)));
        onRemoteExpenses(list);
        gotExpenses = true;
        if (gotOrders && gotExpenses) setSyncReady(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, expensesPath);
      }
    );

    return () => {
      unsubOrders();
      unsubExpenses();
    };
  }, [authReady, profileReady, user?.uid, onRemoteOrders, onRemoteExpenses]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onToast('Signed in — cloud sync active');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      onToast('Could not sign in. Please try again.');
    } finally {
      setSigningIn(false);
    }
  }, [onToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    onToast('Signed out (records remain on this device)');
  }, [onToast]);

  const upsertOrderCloud = useCallback(
    async (order: Order, isEdit: boolean) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(order.id, 'ord');
      const path = `users/${uid}/orders/${safeId}`;
      const fields = toFirestoreOrderFields({ ...order, id: safeId }, uid);
      try {
        const ref = doc(db, 'users', uid, 'orders', safeId);
        if (isEdit) {
          await updateDoc(ref, {
            orderNumber: fields.orderNumber,
            createdAt: fields.createdAt,
            customerName: fields.customerName,
            customerPhone: fields.customerPhone,
            customerLocation: fields.customerLocation,
            items: fields.items,
            subtotal: fields.subtotal,
            discount: fields.discount,
            deliveryMode: fields.deliveryMode,
            deliveryFee: fields.deliveryFee,
            freeDeliveryApplied: fields.freeDeliveryApplied,
            total: fields.total,
            payments: fields.payments,
            fulfillmentStatus: fields.fulfillmentStatus,
            notes: fields.notes,
            dueDate: fields.dueDate,
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...fields,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const updateOrderStatusCloud = useCallback(
    async (orderId: string, fulfillmentStatus: FulfillmentStatus) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(orderId, 'ord');
      const path = `users/${uid}/orders/${safeId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
          fulfillmentStatus,
          serverUpdatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const updateOrderPaymentsCloud = useCallback(
    async (orderId: string, payments: PaymentEntry[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(orderId, 'ord');
      const path = `users/${uid}/orders/${safeId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
          payments: sanitizePayments(payments),
          serverUpdatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const deleteOrderCloud = useCallback(
    async (orderId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(orderId, 'ord');
      const path = `users/${uid}/orders/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'orders', safeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const upsertExpenseCloud = useCallback(
    async (expense: Expense, isEdit: boolean) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(expense.id, 'exp');
      const path = `users/${uid}/expenses/${safeId}`;
      const fields = toFirestoreExpenseFields({ ...expense, id: safeId }, uid);
      try {
        const ref = doc(db, 'users', uid, 'expenses', safeId);
        if (isEdit) {
          await updateDoc(ref, {
            date: fields.date,
            category: fields.category,
            description: fields.description,
            amount: fields.amount,
            method: fields.method,
            vendor: fields.vendor,
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...fields,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const deleteExpenseCloud = useCallback(
    async (expenseId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const safeId = sanitizeId(expenseId, 'exp');
      const path = `users/${uid}/expenses/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid, profileReady]
  );

  const bulkUploadToCloud = useCallback(
    async (ordersToPush: Order[], expensesToPush: Expense[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;

      const ops: Array<{ type: 'order' | 'expense'; data: Order | Expense }> = [
        ...ordersToPush.map((data) => ({ type: 'order' as const, data })),
        ...expensesToPush.map((data) => ({ type: 'expense' as const, data })),
      ];

      for (let i = 0; i < ops.length; i += 350) {
        const slice = ops.slice(i, i + 350);
        const batch = writeBatch(db);
        for (const op of slice) {
          if (op.type === 'order') {
            const ord = op.data as Order;
            const safeId = sanitizeId(ord.id, 'ord');
            const ref = doc(db, 'users', uid, 'orders', safeId);
            const fields = toFirestoreOrderFields({ ...ord, id: safeId }, uid);
            if (cloudOrderIds.has(safeId)) {
              batch.update(ref, {
                orderNumber: fields.orderNumber,
                createdAt: fields.createdAt,
                customerName: fields.customerName,
                customerPhone: fields.customerPhone,
                customerLocation: fields.customerLocation,
                items: fields.items,
                subtotal: fields.subtotal,
                discount: fields.discount,
                deliveryMode: fields.deliveryMode,
                deliveryFee: fields.deliveryFee,
                freeDeliveryApplied: fields.freeDeliveryApplied,
                total: fields.total,
                payments: fields.payments,
                fulfillmentStatus: fields.fulfillmentStatus,
                notes: fields.notes,
                dueDate: fields.dueDate,
                serverUpdatedAt: serverTimestamp(),
              });
            } else {
              batch.set(ref, {
                ...fields,
                serverCreatedAt: serverTimestamp(),
                serverUpdatedAt: serverTimestamp(),
              });
            }
          } else {
            const exp = op.data as Expense;
            const safeId = sanitizeId(exp.id, 'exp');
            const ref = doc(db, 'users', uid, 'expenses', safeId);
            const fields = toFirestoreExpenseFields({ ...exp, id: safeId }, uid);
            if (cloudExpenseIds.has(safeId)) {
              batch.update(ref, {
                date: fields.date,
                category: fields.category,
                description: fields.description,
                amount: fields.amount,
                method: fields.method,
                vendor: fields.vendor,
                serverUpdatedAt: serverTimestamp(),
              });
            } else {
              batch.set(ref, {
                ...fields,
                serverCreatedAt: serverTimestamp(),
                serverUpdatedAt: serverTimestamp(),
              });
            }
          }
        }
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }
      }
    },
    [user?.uid, profileReady, cloudOrderIds, cloudExpenseIds]
  );

  const clearAllCloud = useCallback(
    async (orderIds: string[], expenseIds: string[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const targets = [
        ...orderIds.map((id) => doc(db, 'users', uid, 'orders', sanitizeId(id, 'ord'))),
        ...expenseIds.map((id) => doc(db, 'users', uid, 'expenses', sanitizeId(id, 'exp'))),
      ];
      for (let i = 0; i < targets.length; i += 350) {
        const batch = writeBatch(db);
        for (const ref of targets.slice(i, i + 350)) {
          batch.delete(ref);
        }
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
        }
      }
    },
    [user?.uid, profileReady]
  );

  return {
    user,
    authReady,
    syncReady,
    signingIn,
    signInWithGoogle,
    signOutUser,
    upsertOrderCloud,
    updateOrderStatusCloud,
    updateOrderPaymentsCloud,
    deleteOrderCloud,
    upsertExpenseCloud,
    deleteExpenseCloud,
    bulkUploadToCloud,
    clearAllCloud,
  };
}
