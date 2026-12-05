/* Champ mot de passe réutilisable avec bouton afficher/masquer accessible (44 px min) et remise en mode masqué automatique */
import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  inputClassName?: string;
  containerClassName?: string;
  /** Modifiez cette valeur pour forcer le retour à l'état masqué (ex. changement d'onglet) */
  resetSignal?: unknown;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  className,
  inputClassName,
  containerClassName = '',
  resetSignal,
  disabled,
  ...rest
}) => {
  const { texts } = useEditorial();
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Repasse automatiquement en mode masqué lors du changement de vue / d'onglet ou du démontage
  useEffect(() => {
    setVisible(false);
    return () => {
      setVisible(false);
    };
  }, [resetSignal]);

  // Repasse automatiquement en mode masqué dès l'envoi du formulaire parent
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const handleFormSubmit = () => {
      setVisible(false);
    };
    form.addEventListener('submit', handleFormSubmit);
    return () => {
      form.removeEventListener('submit', handleFormSubmit);
    };
  }, []);

  const resolvedInputClass =
    inputClassName ??
    className ??
    'w-full px-3 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-[#141413] dark:text-[#F4F1EA]';

  return (
    <div className={`relative flex items-center ${containerClassName}`}>
      <input
        {...rest}
        ref={inputRef}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        className={`${resolvedInputClass} pr-12`}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? texts.utility.hidePassword : texts.utility.showPassword}
        aria-pressed={visible}
        className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-[#FAF8F4] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#102A43] dark:focus-visible:outline-sky-300 disabled:opacity-40"
      >
        {visible ? (
          <EyeOff className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Eye className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
