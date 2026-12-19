import { useState } from 'react';
import { CheckCircle2, Download, RefreshCw, WifiOff } from 'lucide-react';
import { useOfflineReady, useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`pixel-btn rounded-md flex items-center justify-center gap-1.5 font-semibold border transition-colors whitespace-nowrap ${
          compact
            ? 'w-full py-2 text-xs bg-[#1b2e26] border-[#4ade80]/70 text-[#bbf7d0]'
            : 'px-3 py-1.5 text-[11px] bg-[#1b2e26]/92 border-[#4ade80]/80 text-[#d1fae5]'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`pixel-btn rounded-md flex items-center justify-center gap-1.5 font-semibold border whitespace-nowrap ${
            compact
              ? 'w-full py-2 text-xs bg-[#1d2228] border-[#7f6443] text-[#f4efe2]'
              : 'px-3 py-1.5 text-[11px] bg-[#1d2228]/90 border-[#7f6443] text-[#e7dec8]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
            <div className="pixel-panel w-full max-w-[300px] rounded-lg p-4 text-center space-y-3">
              <h3 className="font-pixel text-sm text-[#f5c15d]">Install on iPhone</h3>
              <p className="text-xs text-[#e7dec8] leading-relaxed">
                Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong> to play full-screen offline.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="pixel-btn w-full py-2 rounded bg-[#d99126] text-[#181216] font-pixel text-xs font-bold border border-[#fff3c4]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

interface OfflineStatusBadgeProps {
  showReady?: boolean;
}

export function OfflineStatusBadge({ showReady = false }: OfflineStatusBadgeProps) {
  const isOnline = useOnlineStatus();
  const { offlineReady, needRefresh, applyUpdate } = useOfflineReady();

  if (needRefresh) {
    return (
      <button
        type="button"
        onClick={applyUpdate}
        className="pointer-events-auto pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#272038]/92 border border-[#c084fc] text-[10px] font-semibold text-[#f3e8ff] whitespace-nowrap"
      >
        <RefreshCw className="w-3 h-3" />
        <span>Update Ready</span>
      </button>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#332211]/92 border border-[#f59e0b]/85 text-[10px] font-semibold text-[#fde68a] whitespace-nowrap"
      >
        <WifiOff className="w-3 h-3" />
        <span>Offline Mode</span>
      </div>
    );
  }

  if (showReady && offlineReady) {
    return (
      <div
        role="status"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#14291f]/88 border border-[#4ade80]/60 text-[10px] font-semibold text-[#bbf7d0] whitespace-nowrap"
      >
        <CheckCircle2 className="w-3 h-3" />
        <span>Offline Ready</span>
      </div>
    );
  }

  return null;
}
