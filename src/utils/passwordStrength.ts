/* Évaluation temps réel de la robustesse des mots de passe avec zxcvbn-ts (français) et critères de sécurité */
import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import { adjacencyGraphs, dictionary as commonDictionary } from '@zxcvbn-ts/language-common';
import { dictionary as frDictionary, translations as frTranslations } from '@zxcvbn-ts/language-fr';

const COMMON_PASSWORDS_SET = new Set<string>([
  'motdepasse',
  'motdepasse1',
  'motdepasse12',
  'motdepasse123',
  'motdepasse1234',
  'password',
  'password1',
  'password12',
  'password123',
  'password1234',
  '123456',
  '12345678',
  '123456789',
  '123456789012',
  'azerty',
  'azerty1',
  'azerty12',
  'azerty123',
  'azertyuiop',
  'azerty123456',
  'qwerty',
  'qwerty1',
  'qwerty12',
  'qwerty123',
  'qwerty123456',
  'admin1',
  'admin123',
  'admin123456',
  'administrateur',
  'bonjour1',
  'bonjour1234',
  'bienvenue1',
  'bienvenue123',
  'soleil1',
  'soleil12',
  'soleil123456',
  'lemeridien',
  'meridien',
  'meridien2026',
  'france12',
  'france123456',
  'paris123',
  'paris123456',
  'doudou12',
  'doudou123456',
  'loulou12',
  'loulou123456',
  'chouchou',
  'chouchou1234',
  'iloveyou',
  'iloveyou1234',
  'letmein1',
  'letmein12345',
  'welcome1',
  'welcome12345',
  'football',
  'football1234',
  'marseille123',
]);

const zxcvbnEngine = new ZxcvbnFactory({
  dictionary: {
    ...commonDictionary,
    ...frDictionary,
  },
  graphs: adjacencyGraphs,
  translations: frTranslations,
});

export type StrengthLevel = 'tres_faible' | 'faible' | 'moyen' | 'fort';

export interface PasswordCriterion {
  id:
    | 'minLength'
    | 'uppercase'
    | 'lowercase'
    | 'digit'
    | 'special'
    | 'notPersonal'
    | 'notCommon';
  label: string;
  met: boolean;
}

export interface PasswordEvaluation {
  score: 0 | 1 | 2 | 3 | 4;
  level: StrengthLevel;
  label: string;
  barsFilled: 0 | 1 | 2 | 3 | 4;
  checks: PasswordCriterion[];
  isValid: boolean;
  feedbackText: string | null;
}

function normalizeForComparison(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function extractPersonalTokens(email?: string, fullName?: string): string[] {
  const rawTokens: string[] = [];
  if (email) {
    const cleanEmail = normalizeForComparison(email);
    const [localPart, domainPart] = cleanEmail.split('@');
    if (localPart) {
      rawTokens.push(localPart, ...localPart.split(/[._+\-0-9]+/));
    }
    if (domainPart) {
      const domainLabels = domainPart.split('.');
      if (domainLabels[0]) rawTokens.push(domainLabels[0]);
    }
  }
  if (fullName) {
    const cleanName = normalizeForComparison(fullName);
    rawTokens.push(cleanName.replace(/\s+/g, ''), ...cleanName.split(/[\s\-'.]+/));
  }
  return Array.from(new Set(rawTokens.filter((tok) => tok.length >= 3)));
}

export function evaluatePassword(
  password: string,
  context?: { email?: string; fullName?: string }
): PasswordEvaluation {
  const email = context?.email?.trim() || '';
  const fullName = context?.fullName?.trim() || '';
  const personalTokens = extractPersonalTokens(email, fullName);
  const normalizedPwd = normalizeForComparison(password);
  const alphaOnlyPwd = normalizedPwd.replace(/[^a-z0-9]/g, '');

  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-ZÀ-ÖØ-Þ]/.test(password);
  const hasLowercase = /[a-zà-öø-ÿ]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s]/.test(password);

  const notPersonal =
    password.length > 0 &&
    !personalTokens.some((token) => normalizedPwd.includes(token) || alphaOnlyPwd.includes(token));

  const zxcvbnResult = zxcvbnEngine.check(password, personalTokens);

  const matchesFullCommonDict = zxcvbnResult.sequence.some(
    (m) =>
      m.pattern === 'dictionary' &&
      (m.dictionaryName === 'passwords-common' || m.dictionaryName === 'passwords') &&
      m.i === 0 &&
      m.j >= password.length - 2
  );

  const notCommon =
    password.length > 0 &&
    !COMMON_PASSWORDS_SET.has(normalizedPwd) &&
    !COMMON_PASSWORDS_SET.has(alphaOnlyPwd) &&
    !matchesFullCommonDict;

  const checks: PasswordCriterion[] = [
    { id: 'minLength', label: 'Au moins 8 caractères', met: hasMinLength },
    { id: 'uppercase', label: 'Une lettre majuscule', met: hasUppercase },
    { id: 'lowercase', label: 'Une lettre minuscule', met: hasLowercase },
    { id: 'digit', label: 'Un chiffre', met: hasDigit },
    { id: 'special', label: 'Un caractère spécial (ex. ! @ # ?)', met: hasSpecial },
    {
      id: 'notPersonal',
      label: 'Différent de l’adresse courriel et du nom complet',
      met: notPersonal,
    },
    {
      id: 'notCommon',
      label: 'Absent de la liste des mots de passe courants',
      met: notCommon,
    },
  ];

  const allChecksMet = checks.every((c) => c.met);
  const isValid = allChecksMet;

  let level: StrengthLevel = 'tres_faible';
  let label = 'Très faible';
  let barsFilled: 0 | 1 | 2 | 3 | 4 = 0;

  if (!password) {
    level = 'tres_faible';
    label = 'Très faible';
    barsFilled = 0;
  } else if (!notCommon || !notPersonal || checks.filter((c) => c.met).length <= 3) {
    level = 'tres_faible';
    label = 'Très faible';
    barsFilled = 1;
  } else if (!allChecksMet) {
    level = 'faible';
    label = 'Faible';
    barsFilled = 2;
  } else if (zxcvbnResult.score < 3) {
    level = 'moyen';
    label = 'Moyen';
    barsFilled = 3;
  } else {
    level = 'fort';
    label = 'Fort';
    barsFilled = 4;
  }

  let feedbackText: string | null = null;
  if (password && !isValid) {
    if (!notPersonal) {
      feedbackText = 'Évitez d’inclure votre nom ou votre adresse courriel.';
    } else if (!notCommon) {
      feedbackText = 'Ce mot de passe figure parmi les combinaisons trop courantes.';
    } else if (zxcvbnResult.feedback.warning) {
      feedbackText = zxcvbnResult.feedback.warning;
    } else if (!allChecksMet) {
      feedbackText = 'Complétez tous les critères ci-dessous pour valider votre mot de passe.';
    }
  }

  return {
    score: zxcvbnResult.score,
    level,
    label,
    barsFilled,
    checks,
    isValid,
    feedbackText,
  };
}
