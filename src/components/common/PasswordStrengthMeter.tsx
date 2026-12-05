/* Jauge de robustesse à 4 niveaux + liste de vérification en temps réel */
import React, { useMemo } from 'react';
import { Check, Circle } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import {
  evaluatePassword,
  PasswordEvaluation,
  StrengthLevel,
} from '../../utils/passwordStrength';

interface PasswordStrengthMeterProps {
  password: string;
  email?: string;
  fullName?: string;
  evaluation?: PasswordEvaluation;
}

const LEVEL_STYLES: Record<
  StrengthLevel,
  { bar: string; text: string }
> = {
  tres_faible: {
    bar: 'bg-[#B91C1C] dark:bg-red-500',
    text: 'text-[#B91C1C] dark:text-red-400',
  },
  faible: {
    bar: 'bg-amber-600 dark:bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
  },
  moyen: {
    bar: 'bg-sky-700 dark:bg-sky-400',
    text: 'text-sky-800 dark:text-sky-300',
  },
  fort: {
    bar: 'bg-emerald-700 dark:bg-emerald-500',
    text: 'text-emerald-800 dark:text-emerald-400',
  },
};

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
  email,
  fullName,
  evaluation: externalEval,
}) => {
  const { language } = useEditorial();
  const evaluation = useMemo(
    () => externalEval ?? evaluatePassword(password, { email, fullName, language }),
    [email, externalEval, fullName, language, password]
  );

  const style = LEVEL_STYLES[evaluation.level];
  const headingLabel =
    language === 'en'
      ? 'Password strength'
      : language === 'es'
        ? 'Seguridad de la contraseña'
        : 'Robustesse du mot de passe';
  const emptyLabel =
    language === 'en'
      ? 'Not entered'
      : language === 'es'
        ? 'Sin introducir'
        : 'Non saisi';
  const criteriaAria =
    language === 'en'
      ? 'Password security criteria'
      : language === 'es'
        ? 'Criterios de seguridad'
        : 'Critères de sécurité du mot de passe';

  return (
    <div className="mt-2 p-3 border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014] space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2" aria-live="polite">
        <span className="text-[#57534E] dark:text-[#9CA3AF] font-medium">
          {headingLabel}
        </span>
        <span className={`font-semibold ${password ? style.text : 'text-[#57534E] dark:text-[#9CA3AF]'}`}>
          {password ? evaluation.label : emptyLabel}
        </span>
      </div>

      {/* Barre à 4 segments */}
      <div
        role="progressbar"
        aria-label={headingLabel}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={evaluation.barsFilled}
        aria-valuetext={password ? evaluation.label : emptyLabel}
        className="grid grid-cols-4 gap-1.5"
      >
        {[1, 2, 3, 4].map((step) => {
          const active = evaluation.barsFilled >= step;
          return (
            <div
              key={step}
              className={`h-1.5 transition-colors ${
                active
                  ? style.bar
                  : 'bg-[#E2DDD3] dark:bg-[#262C36]'
              }`}
            />
          );
        })}
      </div>

      {evaluation.feedbackText && (
        <p className="text-[11px] text-[#B91C1C] dark:text-red-400" role="status">
          {evaluation.feedbackText}
        </p>
      )}

      {/* Liste de contrôle en temps réel */}
      <ul className="space-y-1 pt-0.5" aria-label={criteriaAria}>
        {evaluation.checks.map((item) => (
          <li
            key={item.id}
            className={`flex items-center gap-2 ${
              item.met
                ? 'text-emerald-800 dark:text-emerald-400 font-medium'
                : 'text-[#57534E] dark:text-[#9CA3AF]'
            }`}
          >
            {item.met ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
