import { useState } from 'react';
import { X } from 'lucide-react';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../data/catalog';
import { Expense, ExpenseCategory, PaymentMethod } from '../types/foliar';
import { createId, todayDateInputValue } from '../utils/format';

interface AddExpenseSheetProps {
  initialExpense?: Expense | null;
  onClose: () => void;
  onSaveExpense: (expense: Expense, isEdit: boolean) => void;
}

export function AddExpenseSheet({
  initialExpense = null,
  onClose,
  onSaveExpense,
}: AddExpenseSheetProps) {
  const isEditing = Boolean(initialExpense);
  const [amount, setAmount] = useState(initialExpense ? String(initialExpense.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory>(
    initialExpense?.category ?? 'Wood & Frames'
  );
  const [method, setMethod] = useState<PaymentMethod>(initialExpense?.method ?? 'MTN MoMo');
  const [description, setDescription] = useState(initialExpense?.description ?? '');
  const [vendor, setVendor] = useState(initialExpense?.vendor ?? '');
  const [date, setDate] = useState(initialExpense?.date ?? todayDateInputValue());
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.round(Number(amount));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter a valid expense amount in UGX.');
      return;
    }
    if (!description.trim()) {
      setError('Add a short description of the expense.');
      return;
    }

    onSaveExpense(
      {
        id: initialExpense?.id ?? createId('exp'),
        date: date || todayDateInputValue(),
        category,
        description: description.trim(),
        amount: numeric,
        method,
        vendor: vendor.trim() || undefined,
      },
      isEditing
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0D10]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add expense"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-white text-[#111114] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-6 pt-3 pb-4 border-b border-black/[0.06]">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" aria-hidden="true" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-2xl tracking-tight text-[#111114]">
                {isEditing ? 'Edit expense' : 'Add expense'}
              </h2>
              <p className="text-xs text-[#6B707D] mt-0.5">
                {isEditing
                  ? 'Update the amount, category, date, or note.'
                  : 'Record materials, delivery, or studio costs in UGX.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close expense form"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F3F8] hover:bg-[#E5E8F0] text-[#111114] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="exp-amount" className="block text-xs font-medium text-[#5C606C] mb-1">
              Amount (UGX) *
            </label>
            <input
              id="exp-amount"
              type="number"
              min={100}
              inputMode="numeric"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="e.g. 85000"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-xl font-mono font-bold tabular-nums text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-category" className="block text-xs font-medium text-[#5C606C] mb-1">
                Category
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-medium text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-method" className="block text-xs font-medium text-[#5C606C] mb-1">
                Payment method
              </label>
              <select
                id="exp-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-medium text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="block text-xs font-medium text-[#5C606C] mb-1">
              Description *
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError('');
              }}
              placeholder="e.g. Wood frame moulding & nails"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-date" className="block text-xs font-medium text-[#5C606C] mb-1">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm font-mono text-[#111114] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              />
            </div>
            <div>
              <label htmlFor="exp-vendor" className="block text-xs font-medium text-[#5C606C] mb-1">
                Supplier / Vendor
              </label>
              <input
                id="exp-vendor"
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F3F4F8] border border-black/[0.06] text-sm text-[#111114] placeholder:text-[#989CA8] focus:outline-none focus:ring-2 focus:ring-[#111114]"
              />
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-[#0D0D10]">{error}</p>}

          <button
            type="submit"
            className="mono-btn-primary w-full min-h-[52px] rounded-full font-semibold text-sm cursor-pointer"
          >
            {isEditing ? 'Save changes' : 'Save expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
