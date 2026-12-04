/* Notifications temporaires (Toasts) accessibles */
import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useEditorial();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success' ? CheckCircle2 : t.tone === 'warning' ? AlertTriangle : Info;
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 px-4 py-3 border border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] text-[#141413] dark:text-[#F4F1EA] shadow-sm text-sm"
          >
            <Icon
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                t.tone === 'success'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : t.tone === 'warning'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-[#102A43] dark:text-sky-300'
              }`}
            />
            <p className="flex-1 leading-snug">{t.text}</p>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Fermer la notification"
              className="text-[#57534E] hover:text-[#141413] dark:hover:text-white p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
