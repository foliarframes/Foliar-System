import { BarChart3, Home, ReceiptText } from 'lucide-react';
import { TabId } from '../types/foliar';

interface MobileDockProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  pendingBalanceCount: number;
}

const MOBILE_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export function MobileDock({
  activeTab,
  onTabChange,
  pendingBalanceCount,
}: MobileDockProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-0 z-40 flex justify-center px-4 pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[#0D0D10] shadow-[0_14px_34px_rgba(13,13,16,0.24)] border border-black/10">
        {MOBILE_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[48px] px-5 rounded-full flex items-center justify-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#0D0D10] font-semibold'
                  : 'text-white/60 hover:text-white font-medium'
              }`}
            >
              <span className="relative inline-flex items-center justify-center shrink-0">
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={isActive ? 2.25 : 1.9}
                />
                {id === 'orders' && pendingBalanceCount > 0 && !isActive && (
                  <span
                    className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-white text-[#0D0D10] flex items-center justify-center text-[9px] font-mono tabular-nums font-bold"
                    aria-label={`${pendingBalanceCount} pending`}
                  >
                    {pendingBalanceCount}
                  </span>
                )}
              </span>
              {isActive && (
                <span className="text-[13px] tracking-[-0.01em] leading-none">
                  {label}
                </span>
              )}
              {!isActive && <span className="sr-only">{label}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
