import { BarChart3, Home, ReceiptText } from 'lucide-react';
import { useScrollState } from '../hooks/useScrollState';
import { TabId } from '../types/foliar';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  pendingBalanceCount: number;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export function Header({
  activeTab,
  onTabChange,
  pendingBalanceCount,
}: HeaderProps) {
  const { collapseProgress, isScrolled } = useScrollState();

  const logoScale = 1 - collapseProgress * 0.56;
  const logoTranslateY = -collapseProgress * 44;
  const logoOpacity = Math.max(0, 1 - collapseProgress * 1.15);

  return (
    <>
      {/* Centered scroll-reactive Foliar Logo */}
      <div
        className="w-full flex items-center justify-center pt-[calc(0.5rem+env(safe-area-inset-top))] pb-0 md:pt-3 md:pb-1 overflow-hidden bg-white"
        aria-hidden={logoOpacity < 0.05}
      >
        <button
          type="button"
          onClick={() => onTabChange('home')}
          aria-label="Foliar Home"
          tabIndex={logoOpacity < 0.05 ? -1 : 0}
          style={{
            transform: `translate3d(0, ${logoTranslateY.toFixed(1)}px, 0) scale(${logoScale.toFixed(3)})`,
            opacity: logoOpacity,
            transformOrigin: 'center top',
          }}
          className="cursor-pointer rounded-2xl will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D10]"
        >
          <div className="w-56 sm:w-64 md:w-[310px] aspect-[3/2] -my-5 sm:-my-6 md:-my-7 flex items-center justify-center">
            <img
              src="/assets/aistudio/image_93b29238.png"
              alt="Foliar"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain select-none"
            />
          </div>
        </button>
      </div>

      {/* Single Desktop 3-Tab Minimalist Capsule */}
      <header
        className={`hidden md:flex sticky top-0 z-30 w-full justify-center transition-all duration-200 ${
          isScrolled
            ? 'py-2.5 bg-white/92 backdrop-blur-md border-b border-black/[0.06]'
            : 'py-2 bg-white'
        }`}
      >
        <nav
          aria-label="Primary navigation"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F4F5F7] border border-black/[0.06]"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D10] ${
                  isActive
                    ? 'bg-[#0D0D10] text-white font-semibold'
                    : 'text-[#6B707A] hover:text-[#0D0D10] font-medium'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {id === 'orders' && pendingBalanceCount > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      isActive ? 'text-white/80' : 'text-[#0D0D10]'
                    }`}
                  >
                    · {pendingBalanceCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
}
