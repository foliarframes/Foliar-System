import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap'
            : 'mono-btn-primary w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap'
        }
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{isIOS ? 'Add to iPhone' : isInstallable ? 'Install app' : 'Install on phone'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0D10]/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Foliar to home screen"
        >
          <div className="w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-white text-[#0D0D10] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-xl tracking-tight">
                  Install on iPhone
                </h3>
                <p className="text-xs text-[#6B707A] mt-0.5">
                  Opens full-screen like a native app and works offline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] hover:bg-[#E7E9ED] text-[#0D0D10] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-[#0D0D10]">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D0D10] text-white text-xs font-bold shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Open the app link in <strong>Safari</strong> on your iPhone 16 Pro Max.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D0D10] text-white text-xs font-bold shrink-0 mt-0.5">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Tap the <strong>Share</strong> button <Share className="h-3.5 w-3.5 inline" /> at the bottom of Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D0D10] text-white text-xs font-bold shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mono-btn-primary w-full min-h-[46px] rounded-full text-sm font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
