/* Modale accessible de confirmation de déconnexion utilisée sur l'espace lecteur et le back-office */
import React, { useEffect, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';

interface LogoutConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onAfterLogout?: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  open,
  onClose,
  onAfterLogout,
}) => {
  const { authUser, texts, logoutReader } = useEditorial();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [busy, onClose, open]);

  if (!open) return null;

  const hasSafeAvatar = Boolean(
    authUser?.avatarUrl && /^(https?:\/\/|\/)/i.test(authUser.avatarUrl)
  );
  const initials = (authUser?.fullName || authUser?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await logoutReader();
      onClose();
      onAfterLogout?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-[#E2DDD3] dark:border-[#262C36] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[#B91C1C] dark:text-red-400 flex items-center justify-center shrink-0">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="logout-confirm-title"
                className="font-editorial text-xl font-bold text-[#141413] dark:text-[#FAF8F4]"
              >
                {texts.utility.logoutConfirmTitle}
              </h2>
              <p className="text-[11px] uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                {texts.utility.logoutConfirmAccountLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={texts.utility.close}
            className="p-1.5 text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-white disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {authUser && (
            <div className="p-3 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] flex items-center gap-3">
              {hasSafeAvatar ? (
                <img
                  src={authUser.avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-[#D6CEBE] dark:border-[#2C333F] shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#102A43] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials || 'U'}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate text-[#141413] dark:text-[#FAF8F4]">
                  {authUser.fullName}
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] truncate">
                  {authUser.email} · {texts.roles[authUser.role]}
                </p>
              </div>
            </div>
          )}

          <p className="text-sm text-[#57534E] dark:text-[#D1D5DB] leading-relaxed">
            {texts.utility.logoutConfirmDesc}
          </p>
        </div>

        <div className="px-6 py-4 bg-[#FAF8F4] dark:bg-[#0D1014] border-t border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold border border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921] hover:bg-[#EFECE5] dark:hover:bg-[#1B2028] disabled:opacity-50"
          >
            {texts.utility.logoutConfirmCancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#B91C1C] hover:bg-[#991B1B] text-white disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{busy ? texts.utility.logoutConfirmBusy : texts.utility.logoutConfirmCta}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
