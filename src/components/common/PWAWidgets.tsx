/* Bouton d'installation PWA intégré et indicateur de mode hors-ligne */
import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWA';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { texts } = useEditorial();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label={texts.utility.installApp}
        title={texts.utility.installApp}
        className={`inline-flex items-center gap-2 py-1.5 text-xs font-medium bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-[#FAF8F4] dark:text-[#141413] dark:hover:bg-[#E2DDD3] transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2 sm:px-3' : 'px-3'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>{texts.utility.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={texts.utility.installApp}
          title={texts.utility.installApp}
          className={`inline-flex items-center gap-1.5 py-1.5 text-xs font-medium border border-[#D6CEBE] dark:border-[#2C333F] text-[#141413] dark:text-[#F4F1EA] hover:bg-[#EFECE5] dark:hover:bg-[#1B2028] transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2 sm:px-3' : 'px-3'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>{texts.utility.installApp}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-editorial font-semibold">
                  {texts.utility.installIosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={texts.utility.close}
                  className="p-1 text-[#57534E] hover:text-[#141413] dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] space-y-2 leading-relaxed">
                <span className="block">{texts.utility.installIosStep1}</span>
                <span className="block">{texts.utility.installIosStep2}</span>
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2 text-sm font-medium bg-[#102A43] text-white hover:bg-[#163A5F]"
              >
                {texts.utility.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { texts } = useEditorial();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 px-3.5 py-2 bg-[#102A43] text-white text-xs font-medium border border-white/20 shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{texts.utility.offlineBanner}</span>
    </div>
  );
};
