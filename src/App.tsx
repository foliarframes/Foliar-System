/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AnalyticsView } from './components/AnalyticsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MobileDock } from './components/MobileDock';
import { OrderDetailModal } from './components/OrderDetailModal';
import { OrdersView } from './components/OrdersView';
import { RecordSaleSheet } from './components/RecordSaleSheet';
import { useCloudSync } from './hooks/useCloudSync';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  Expense,
  FulfillmentStatus,
  Order,
  PaymentEntry,
  TabId,
} from './types/foliar';
import {
  exportExpensesToCsv,
  exportOrdersToCsv,
  getOrderMetrics,
} from './utils/format';

function FoliarApp() {
  const [orders, setOrders] = useLocalStorage<Order[]>('foliar_orders_v1', []);
  const [expenses, setExpenses] = useLocalStorage<Expense[]>('foliar_expenses_v1', []);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [ordersInitialFilter, setOrdersInitialFilter] = useState<'All' | 'Balance Due'>('All');
  const [saleSheetOpen, setSaleSheetOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedOrderTab, setSelectedOrderTab] = useState<'receipt' | 'manage'>('receipt');
  const [toast, setToast] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const handleRemoteOrders = useCallback(
    (remote: Order[]) => {
      setOrders(remote);
    },
    [setOrders]
  );

  const handleRemoteExpenses = useCallback(
    (remote: Expense[]) => {
      setExpenses(remote);
    },
    [setExpenses]
  );

  const {
    user,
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
  } = useCloudSync({
    onRemoteOrders: handleRemoteOrders,
    onRemoteExpenses: handleRemoteExpenses,
    onToast: showToast,
  });

  const openOrder = (order: Order, tab: 'receipt' | 'manage' = 'manage') => {
    setSelectedOrderTab(tab);
    setSelectedOrderId(order.id);
  };

  const handleTabChange = (tab: TabId, ordersFilter?: 'All' | 'Balance Due') => {
    if (tab === 'orders') {
      setOrdersInitialFilter(ordersFilter ?? 'All');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const selectedOrder = selectedOrderId
    ? orders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  const pendingBalanceCount = orders.filter((o) => getOrderMetrics(o).balanceDue > 0).length;

  const handleSaveOrder = (order: Order, isEdit: boolean) => {
    if (isEdit) {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
      setSaleSheetOpen(false);
      setEditingOrder(null);
      setSelectedOrderId(order.id);
      setSelectedOrderTab('manage');
      showToast(`Updated ${order.orderNumber}`);
    } else {
      setOrders((prev) => [order, ...prev]);
      setSaleSheetOpen(false);
      setEditingOrder(null);
      setSelectedOrderTab('receipt');
      setSelectedOrderId(order.id);
      setActiveTab('orders');
      showToast(`Saved ${order.orderNumber} for ${order.customerName}`);
    }
    if (user) {
      void upsertOrderCloud(order, isEdit);
    }
  };

  const handleStartEditOrder = (order: Order) => {
    setSelectedOrderId(null);
    setEditingOrder(order);
    setSaleSheetOpen(true);
  };

  const handleUpdateOrderStatus = (orderId: string, status: FulfillmentStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, fulfillmentStatus: status } : o))
    );
    showToast(`Status updated to ${status}`);
    if (user) {
      void updateOrderStatusCloud(orderId, status);
    }
  };

  const handleAddPayment = (orderId: string, payment: PaymentEntry) => {
    const existing = orders.find((o) => o.id === orderId);
    const nextPayments = existing ? [...existing.payments, payment] : [payment];
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payments: nextPayments } : o))
    );
    if (user) {
      void updateOrderPaymentsCloud(orderId, nextPayments);
    }
  };

  const handleDeletePayment = (orderId: string, paymentId: string) => {
    const existing = orders.find((o) => o.id === orderId);
    const nextPayments = existing
      ? existing.payments.filter((p) => p.id !== paymentId)
      : [];
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payments: nextPayments } : o))
    );
    showToast('Payment entry removed');
    if (user) {
      void updateOrderPaymentsCloud(orderId, nextPayments);
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (selectedOrderId === orderId) setSelectedOrderId(null);
    showToast('Order deleted');
    if (user) {
      void deleteOrderCloud(orderId);
    }
  };

  const handleSaveExpense = (expense: Expense, isEdit: boolean) => {
    if (isEdit) {
      setExpenses((prev) => prev.map((e) => (e.id === expense.id ? expense : e)));
      showToast(`Updated expense: ${expense.description}`);
    } else {
      setExpenses((prev) => [expense, ...prev]);
      showToast(`Logged expense: ${expense.description}`);
    }
    setEditingExpense(null);
    if (user) {
      void upsertExpenseCloud(expense, isEdit);
    }
  };

  const handleStartEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseSheetOpen(true);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast('Expense removed');
    if (user) {
      void deleteExpenseCloud(id);
    }
  };

  const handleImportBackup = (
    data: { orders: Order[]; expenses: Expense[] },
    mode: 'merge' | 'replace'
  ) => {
    let finalOrders: Order[];
    let finalExpenses: Expense[];

    if (mode === 'replace') {
      finalOrders = data.orders;
      finalExpenses = data.expenses;
      if (user) {
        void clearAllCloud(
          orders.map((o) => o.id),
          expenses.map((e) => e.id)
        ).then(() => bulkUploadToCloud(finalOrders, finalExpenses));
      }
    } else {
      const orderMap = new Map<string, Order>();
      for (const o of orders) orderMap.set(o.id, o);
      for (const o of data.orders) orderMap.set(o.id, o);
      finalOrders = Array.from(orderMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      const expMap = new Map<string, Expense>();
      for (const e of expenses) expMap.set(e.id, e);
      for (const e of data.expenses) expMap.set(e.id, e);
      finalExpenses = Array.from(expMap.values()).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      if (user) {
        void bulkUploadToCloud(data.orders, data.expenses);
      }
    }

    setOrders(finalOrders);
    setExpenses(finalExpenses);
    showToast(
      `Restored ${data.orders.length} orders & ${data.expenses.length} expenses (${mode})`
    );
  };

  const handleCloudUploadLocal = async () => {
    if (!user) return;
    await bulkUploadToCloud(orders, expenses);
    showToast(`Synced ${orders.length} orders & ${expenses.length} expenses to cloud`);
  };

  const handleExportOrdersCsv = () => {
    exportOrdersToCsv(orders);
    showToast(orders.length > 0 ? 'Exported orders CSV' : 'Exported empty orders CSV template');
  };

  const handleExportExpensesCsv = () => {
    exportExpensesToCsv(expenses);
    showToast(
      expenses.length > 0 ? 'Exported expenses CSV' : 'Exported empty expenses CSV template'
    );
  };

  const handleClearAllData = () => {
    const oldOrderIds = orders.map((o) => o.id);
    const oldExpenseIds = expenses.map((e) => e.id);
    setOrders([]);
    setExpenses([]);
    setSelectedOrderId(null);
    showToast('All studio data reset to UGX 0');
    if (user) {
      void clearAllCloud(oldOrderIds, oldExpenseIds);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111114]">
      {!isOnline && (
        <div
          role="status"
          className="sticky top-0 z-40 w-full bg-[#0D0D10] text-white text-xs font-medium py-2 px-4 flex items-center justify-center gap-2"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline mode — changes stay saved on this device</span>
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-screen">
        <Header
          activeTab={activeTab}
          onTabChange={(tab) => handleTabChange(tab)}
          pendingBalanceCount={pendingBalanceCount}
        />

        <main className="flex-1 mx-auto w-full max-w-[1120px] px-4 md:px-6 lg:px-8 pb-28 md:pb-12 pt-3 md:pt-6">
          {activeTab === 'home' && (
            <HomeView
              orders={orders}
              expenses={expenses}
              onOpenSale={() => {
                setEditingOrder(null);
                setSaleSheetOpen(true);
              }}
              onOpenExpense={() => {
                setEditingExpense(null);
                setExpenseSheetOpen(true);
              }}
              onNavigate={handleTabChange}
              onSelectOrder={openOrder}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              orders={orders}
              initialFilter={ordersInitialFilter}
              onSelectOrder={openOrder}
              onNewOrder={() => {
                setEditingOrder(null);
                setSaleSheetOpen(true);
              }}
              onExportCsv={handleExportOrdersCsv}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              orders={orders}
              expenses={expenses}
              onSelectOrder={openOrder}
              onEditExpense={handleStartEditExpense}
              onDeleteExpense={handleDeleteExpense}
              onExportOrdersCsv={handleExportOrdersCsv}
              onExportExpensesCsv={handleExportExpensesCsv}
              onImportBackup={handleImportBackup}
              onClearAllData={handleClearAllData}
              onNotify={showToast}
              cloudUserEmail={user?.email ?? null}
              cloudSigningIn={signingIn}
              onCloudSignIn={() => void signInWithGoogle()}
              onCloudSignOut={() => void signOutUser()}
              onCloudUploadLocal={() => void handleCloudUploadLocal()}
            />
          )}
        </main>
      </div>

      <MobileDock
        activeTab={activeTab}
        onTabChange={(tab) => handleTabChange(tab)}
        pendingBalanceCount={pendingBalanceCount}
      />

      {saleSheetOpen && (
        <RecordSaleSheet
          existingOrders={orders}
          initialOrder={editingOrder}
          onClose={() => {
            setSaleSheetOpen(false);
            setEditingOrder(null);
          }}
          onSaveOrder={handleSaveOrder}
        />
      )}

      {expenseSheetOpen && (
        <AddExpenseSheet
          initialExpense={editingExpense}
          onClose={() => {
            setExpenseSheetOpen(false);
            setEditingExpense(null);
          }}
          onSaveExpense={handleSaveExpense}
        />
      )}

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          initialTab={selectedOrderTab}
          onClose={() => setSelectedOrderId(null)}
          onEditOrder={handleStartEditOrder}
          onUpdateStatus={handleUpdateOrderStatus}
          onAddPayment={handleAddPayment}
          onDeletePayment={handleDeletePayment}
          onDeleteOrder={handleDeleteOrder}
          onNotify={showToast}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#0D0D10] text-white text-xs font-semibold whitespace-nowrap shadow-[0_12px_28px_rgba(13,13,16,0.22)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FoliarApp />
    </ErrorBoundary>
  );
}
