/* Pages Newsletter, Abonnement, Publicité et Compte Lecteur (authentification JWT serveur & RGPD) */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Link2,
  Mail,
  Shield,
  Trash2,
  Unlink,
  User,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { GoogleSignInButton } from '../components/common/GoogleSignInButton';
import { PasswordInput } from '../components/common/PasswordInput';
import { PasswordStrengthMeter } from '../components/common/PasswordStrengthMeter';
import { SeoHead } from '../components/common/SeoHead';
import { ArticleCard } from '../components/editorial/ArticleCard';
import { useEditorial } from '../context/EditorialContext';
import { submitAdInquiryApi } from '../hooks/useEditorialApi';
import { FR_TEXTS } from '../i18n/fr';
import { GoogleMergeChallenge } from '../types/editorial';
import { formatFrenchDate, formatNumberFr } from '../utils/formatters';
import { evaluatePassword } from '../utils/passwordStrength';

export const NewsletterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    newsletterTopics,
    reader,
    toggleNewsletterTopic,
    subscribeEmailNewsletter,
    confirmNewsletterToken,
    unsubscribeNewsletterToken,
    pushToast,
  } = useEditorial();

  const [email, setEmail] = useState(reader.email || '');
  const [guestSelected, setGuestSelected] = useState<string[]>(['nl-matinale']);
  const [tokenFeedback, setTokenFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const confirmToken = searchParams.get('confirm');
  const unsubscribeToken = searchParams.get('unsubscribe');

  useEffect(() => {
    if (reader.email && !email) {
      setEmail(reader.email);
    }
  }, [reader.email, email]);

  useEffect(() => {
    let active = true;
    if (confirmToken) {
      confirmNewsletterToken(confirmToken)
        .then((msg) => {
          if (active) setTokenFeedback({ type: 'success', text: msg });
        })
        .catch((err) => {
          if (active) {
            setTokenFeedback({
              type: 'error',
              text: err instanceof ApiError ? err.message : 'Jeton de confirmation invalide ou expiré.',
            });
          }
        });
    } else if (unsubscribeToken) {
      unsubscribeNewsletterToken(unsubscribeToken)
        .then((msg) => {
          if (active) setTokenFeedback({ type: 'success', text: msg });
        })
        .catch((err) => {
          if (active) {
            setTokenFeedback({
              type: 'error',
              text: err instanceof ApiError ? err.message : 'Jeton de désinscription invalide.',
            });
          }
        });
    }
    return () => {
      active = false;
    };
  }, [confirmToken, unsubscribeToken, confirmNewsletterToken, unsubscribeNewsletterToken]);

  const activeTopics = reader.isLoggedIn ? reader.subscribedNewsletters : guestSelected;

  const handleToggleTopic = (topicId: string) => {
    if (reader.isLoggedIn) {
      void toggleNewsletterTopic(topicId);
    } else {
      setGuestSelected((prev) =>
        prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !email.includes('.')) {
      pushToast(FR_TEXTS.home.newsletterInvalid, 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await subscribeEmailNewsletter(email.trim(), activeTopics.length ? activeTopics : ['nl-matinale']);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1000px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`Newsletters — ${FR_TEXTS.brand.name}`}
        description="Choisissez vos lettres d'information thématiques et leur fréquence de réception."
      />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <span className="text-xs uppercase tracking-widest text-[#57534E]">Rendez-vous éditoriaux</span>
        <h1 className="font-editorial text-4xl font-bold mt-1">Nos lettres d’information</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2">
          Sélectionnez les éditions que vous souhaitez recevoir par courriel avec validation double opt-in.
        </p>
      </header>

      {tokenFeedback && (
        <div
          className={`p-4 border text-sm flex items-center gap-3 ${
            tokenFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800 text-[#B91C1C] dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{tokenFeedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {newsletterTopics.map((topic) => {
          const active = activeTopics.includes(topic.id);
          return (
            <div
              key={topic.id}
              className={`p-6 border bg-white dark:bg-[#151921] flex flex-col justify-between ${
                active ? 'border-[#102A43] dark:border-sky-400' : 'border-[#E2DDD3] dark:border-[#262C36]'
              }`}
            >
              <div>
                <div className="text-xs text-[#57534E] dark:text-[#9CA3AF] flex justify-between">
                  <span>{topic.frequency}</span>
                  <span className="tabular-nums">{formatNumberFr(topic.subscriberCount)} inscrits</span>
                </div>
                <h2 className="font-editorial text-2xl font-bold mt-2">{topic.name}</h2>
                <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-2">{topic.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleTopic(topic.id)}
                className={`mt-5 px-4 py-2 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#102A43] text-white border-[#102A43]'
                    : 'border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]'
                }`}
              >
                {active ? 'Sélectionnée ✓' : 'Choisir cette newsletter'}
              </button>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleSave}
        className="p-6 bg-[#EFECE5] dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <Mail className="w-5 h-5 text-[#102A43] dark:text-sky-300 shrink-0 hidden sm:block" />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={FR_TEXTS.home.newsletterPlaceholder}
          className="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-[#0D1014] border border-[#D6CEBE] dark:border-[#2C333F]"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] disabled:opacity-60 whitespace-nowrap"
        >
          {submitting ? 'Enregistrement...' : 'Valider mon inscription'}
        </button>
      </form>
    </main>
  );
};

export const SubscriptionPage: React.FC = () => {
  const { reader, plans, subscribePlan } = useEditorial();
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const handleSubscribe = async (planId: string | null) => {
    setSubmittingId(planId || 'cancel');
    try {
      await subscribePlan(planId, billing);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <main className="max-w-[1150px] mx-auto px-4 md:px-6 pt-8 space-y-12">
      <SeoHead
        title={`Abonnement — ${FR_TEXTS.brand.name}`}
        description="Soutenez le journalisme indépendant du Méridien et accédez à tous nos articles et archives."
      />
      <header className="text-center max-w-2xl mx-auto space-y-4">
        <span className="text-xs uppercase tracking-[0.2em] text-[#B91C1C] font-semibold">
          Soutenir l’indépendance éditoriale
        </span>
        <h1 className="font-editorial text-4xl md:text-5xl font-bold">
          Choisissez votre formule d’abonnement
        </h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF]">
          Sans engagement. Résiliable en un clic depuis votre espace lecteur.
        </p>

        <div className="inline-flex border border-[#D6CEBE] dark:border-[#2C333F] p-1 bg-white dark:bg-[#151921]">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`px-4 py-1.5 text-xs font-semibold ${
              billing === 'monthly' ? 'bg-[#102A43] text-white' : ''
            }`}
          >
            Facturation mensuelle
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`px-4 py-1.5 text-xs font-semibold ${
              billing === 'annual' ? 'bg-[#102A43] text-white' : ''
            }`}
          >
            Facturation annuelle (2 mois offerts)
          </button>
        </div>
      </header>

      {!reader.isLoggedIn && (
        <div className="max-w-2xl mx-auto p-4 bg-[#EFECE5] dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] text-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>Connectez-vous ou créez un compte lecteur pour activer votre abonnement.</span>
          <Link
            to="/compte?next=/abonnement"
            className="px-4 py-2 bg-[#102A43] text-white font-semibold shrink-0"
          >
            Me connecter / M’inscrire
          </Link>
        </div>
      )}

      {plans.length === 0 ? (
        <p className="text-center text-sm text-[#57534E]">Chargement des formules d’abonnement...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isCurrent = reader.subscriptionPlanId === plan.id;
            const price = billing === 'monthly' ? plan.monthlyPrice : plan.annualPrice;
            const isBusy = submittingId === (isCurrent ? 'cancel' : plan.id);
            return (
              <div
                key={plan.id}
                className={`p-7 bg-white dark:bg-[#151921] border flex flex-col justify-between ${
                  plan.highlighted
                    ? 'border-[#102A43] dark:border-sky-400'
                    : 'border-[#E2DDD3] dark:border-[#262C36]'
                }`}
              >
                <div>
                  <h2 className="font-editorial text-2xl font-bold">{plan.name}</h2>
                  <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1">{plan.tagline}</p>
                  <div className="mt-5 pb-5 border-b border-[#E2DDD3] dark:border-[#262C36]">
                    <span className="font-editorial text-4xl font-bold tabular-nums">{price} €</span>
                    <span className="text-xs text-[#57534E]">
                      {billing === 'monthly' ? ' / mois' : ' / an'}
                    </span>
                  </div>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#102A43] dark:text-sky-300 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSubscribe(isCurrent ? null : plan.id)}
                  className={`mt-7 w-full py-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    isCurrent
                      ? 'border border-[#B91C1C] text-[#B91C1C]'
                      : 'bg-[#102A43] text-white hover:bg-[#163A5F]'
                  }`}
                >
                  {isBusy
                    ? 'Traitement...'
                    : isCurrent
                      ? 'Abonnement actif (Résilier)'
                      : 'Activer cette formule'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* FAQ Abonnement */}
      <section className="max-w-3xl mx-auto pt-8 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-4">
        <h2 className="font-editorial text-2xl font-bold">Questions fréquentes</h2>
        <div className="space-y-4 text-sm">
          <div>
            <h3 className="font-semibold">Puis-je lire mes articles favoris sans connexion Internet ?</h3>
            <p className="text-[#57534E] dark:text-[#9CA3AF] mt-1">
              Oui. En installant l’application web (PWA), vos articles enregistrés en favoris restent disponibles hors-ligne via le cache sécurisé du Service Worker.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Comment fonctionne le contrôle d’accès aux articles réservés ?</h3>
            <p className="text-[#57534E] dark:text-[#9CA3AF] mt-1">
              L’accès intégral est vérifié côté serveur selon votre abonnement actif ou vos accréditations rédactionnelles.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};

export const AdvertisingPage: React.FC = () => {
  const { pushToast } = useEditorial();
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (company.trim().length < 2 || !email.includes('@')) {
      pushToast('Veuillez renseigner le nom de l’organisme et un courriel valide.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitAdInquiryApi({
        company: company.trim(),
        email: email.trim(),
        message: message.trim(),
        website,
      });
      pushToast(res.message, 'success');
      setCompany('');
      setEmail('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      pushToast(
        err instanceof ApiError
          ? err.message
          : 'Impossible d’enregistrer votre demande pour le moment.',
        'warning'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1000px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`Publicité & Annonceurs — ${FR_TEXTS.brand.name}`}
        description="Annoncez dans un environnement éditorial exigeant, mesuré et respectueux des lecteurs."
      />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <span className="text-xs uppercase tracking-widest text-[#57534E]">Régie intégrée</span>
        <h1 className="font-editorial text-4xl font-bold mt-1">Communiquer auprès de nos lecteurs</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2">
          Des emplacements sobres, sans pistage publicitaire invasif, clairement identifiés « Publicité ».
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-xs uppercase tracking-widest text-[#57534E]">Audience mensuelle</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">1,45 M</p>
          <p className="text-xs text-[#57534E] mt-1">lecteurs uniques francophones</p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-xs uppercase tracking-widest text-[#57534E]">Temps de lecture moyen</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">4 min 38</p>
          <p className="text-xs text-[#57534E] mt-1">engagement fort sur les dossiers</p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-xs uppercase tracking-widest text-[#57534E]">Taux d’ouverture Matinale</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">54,2 %</p>
          <p className="text-xs text-[#57534E] mt-1">sur nos abonnés quotidiens</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 max-w-xl"
      >
        <h2 className="font-editorial text-2xl font-bold">Demander le kit média 2026</h2>
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <input
          type="text"
          required
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Entreprise ou institution"
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Courriel professionnel"
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Précisions sur votre campagne ou formats souhaités (optionnel)"
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
        >
          {submitting ? 'Transmission...' : 'Recevoir les tarifs'}
        </button>
      </form>
    </main>
  );
};

export const AccountPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as {
    authMessage?: string;
    authError?: string;
    googleMergeChallenge?: GoogleMergeChallenge;
    nextPath?: string;
  } | null) ?? null;

  const initialTab = searchParams.get('tab') || 'profil';
  const nextPath = searchParams.get('next') || locationState?.nextPath || null;
  const verifyTokenParam = searchParams.get('verify_email');
  const resetTokenParam = searchParams.get('reset_token');
  const googleMergeTokenParam = searchParams.get('google_merge_token');

  const [tab, setTab] = useState(initialTab);
  const {
    reader,
    authUser,
    permissions,
    articles,
    categories,
    plans,
    favoriteItems,
    newsletterTopics,
    loginWithPassword,
    registerReader,
    logoutReader,
    verifyEmail,
    requestPasswordReset,
    confirmPasswordReset,
    changePassword,
    setInitialPassword,
    reauthenticate,
    startGoogleAuth,
    completeGoogleCallback,
    sendGoogleMergeEmail,
    confirmGoogleMergePassword,
    confirmGoogleMergeEmail,
    unlinkGoogleAccount,
    updateProfile,
    exportGdprData,
    deleteReaderAccount,
    toggleInterest,
    toggleNewsletterTopic,
    subscribePlan,
    pushToast,
  } = useEditorial();

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(
    resetTokenParam ? 'reset' : 'login'
  );
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [resetTokenInput, setResetTokenInput] = useState(resetTokenParam || '');
  const [verifyTokenInput, setVerifyTokenInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(locationState?.authError || null);
  const [authMessage, setAuthMessage] = useState<string | null>(locationState?.authMessage || null);
  const [busyAuth, setBusyAuth] = useState(false);
  const [busyGoogle, setBusyGoogle] = useState(false);

  // Défi de fusion sécurisée (Règle 3)
  const [mergeChallenge, setMergeChallenge] = useState<GoogleMergeChallenge | null>(
    locationState?.googleMergeChallenge || null
  );
  const [mergePasswordInput, setMergePasswordInput] = useState('');
  const [mergeEmailTokenInput, setMergeEmailTokenInput] = useState('');
  const [busyMerge, setBusyMerge] = useState(false);
  const [mergeEmailSentMessage, setMergeEmailSentMessage] = useState<string | null>(null);

  // Changement / création de mot de passe & liaison sociale
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [confirmNewAccountPassword, setConfirmNewAccountPassword] = useState('');
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState<string | null>(null);
  const [busyPasswordChange, setBusyPasswordChange] = useState(false);
  const [pwdChangeResetCounter, setPwdChangeResetCounter] = useState(0);

  const [reauthPasswordInput, setReauthPasswordInput] = useState('');
  const [busyReauth, setBusyReauth] = useState(false);
  const [busyUnlink, setBusyUnlink] = useState(false);

  const [profileName, setProfileName] = useState(reader.name);
  const [notificationsEnabled, setNotificationsEnabled] = useState(reader.notificationsEnabled);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const processedMergeParamRef = useRef<string | null>(null);
  const popupWatchRef = useRef<number | null>(null);

  const registerPwdEval = evaluatePassword(passwordInput, {
    email: emailInput,
    fullName: fullNameInput,
  });
  const resetPwdEval = evaluatePassword(passwordInput, {
    email: emailInput,
  });
  const accountPwdEval = evaluatePassword(newAccountPassword, {
    email: reader.email,
    fullName: reader.name,
  });

  const canSubmitRegister =
    Boolean(fullNameInput.trim()) &&
    Boolean(emailInput.trim()) &&
    registerPwdEval.isValid &&
    passwordInput === confirmPasswordInput;

  const canSubmitReset =
    Boolean(resetTokenInput.trim()) && resetPwdEval.isValid;

  const canSubmitPasswordChange =
    (!authUser?.hasPassword || Boolean(currentPasswordInput)) &&
    accountPwdEval.isValid &&
    newAccountPassword === confirmNewAccountPassword;

  useEffect(() => {
    setProfileName(reader.name);
    setNotificationsEnabled(reader.notificationsEnabled);
  }, [reader.name, reader.notificationsEnabled]);

  useEffect(() => {
    if (locationState?.authError) {
      setAuthError(locationState.authError);
    }
    if (locationState?.authMessage) {
      setAuthMessage(locationState.authMessage);
    }
    if (locationState?.googleMergeChallenge) {
      setMergeChallenge(locationState.googleMergeChallenge);
    }
  }, [locationState]);

  useEffect(() => {
    if (resetTokenParam) {
      setAuthMode('reset');
      setResetTokenInput(resetTokenParam);
    }
  }, [resetTokenParam]);

  useEffect(() => {
    let active = true;
    if (verifyTokenParam) {
      verifyEmail(verifyTokenParam)
        .then((msg) => {
          if (active) setAuthMessage(msg);
        })
        .catch((err) => {
          if (active) {
            setAuthError(
              err instanceof ApiError ? err.message : 'Le jeton de vérification est invalide ou expiré.'
            );
          }
        });
    }
    return () => {
      active = false;
    };
  }, [verifyTokenParam, verifyEmail]);

  useEffect(() => {
    if (!googleMergeTokenParam || processedMergeParamRef.current === googleMergeTokenParam) {
      return;
    }
    processedMergeParamRef.current = googleMergeTokenParam;
    setBusyMerge(true);
    setAuthError(null);
    void confirmGoogleMergeEmail(googleMergeTokenParam)
      .then(() => {
        setMergeChallenge(null);
        setAuthMessage('Votre compte Google a été associé et vous êtes maintenant connecté.');
        const next = new URLSearchParams(searchParams);
        next.delete('google_merge_token');
        setSearchParams(next, { replace: true });
      })
      .catch((err) => {
        setAuthError(
          err instanceof ApiError ? err.message : 'Ce lien de confirmation est invalide ou expiré.'
        );
      })
      .finally(() => {
        setBusyMerge(false);
      });
  }, [confirmGoogleMergeEmail, googleMergeTokenParam, searchParams, setSearchParams]);

  useEffect(() => {
    const handleOAuthPopupMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as
        | { type?: string; code?: string; state?: string; error?: string }
        | null;
      if (!payload || payload.type !== 'meridien:google-oauth-callback') return;

      if (popupWatchRef.current) {
        window.clearInterval(popupWatchRef.current);
        popupWatchRef.current = null;
      }

      setBusyGoogle(true);
      setAuthError(null);
      const redirectUri = `${window.location.origin}/auth/google/callback`;
      void completeGoogleCallback({
        code: payload.code || '',
        state: payload.state || '',
        redirectUri,
        error: payload.error || '',
      })
        .then((res) => {
          if (res.status === 'merge_required') {
            setMergeChallenge(res.challenge);
            setMergeEmailSentMessage(null);
            return;
          }
          setMergeChallenge(null);
          setAuthMessage(res.message);
          if (res.intent === 'login' && res.nextPath && res.nextPath.startsWith('/') && res.nextPath !== '/compte') {
            navigate(res.nextPath);
          }
        })
        .catch((err) => {
          setAuthError(
            err instanceof ApiError
              ? err.message
              : 'La connexion avec Google n’a pas pu aboutir.'
          );
        })
        .finally(() => {
          setBusyGoogle(false);
        });
    };

    window.addEventListener('message', handleOAuthPopupMessage);
    return () => {
      window.removeEventListener('message', handleOAuthPopupMessage);
      if (popupWatchRef.current) {
        window.clearInterval(popupWatchRef.current);
        popupWatchRef.current = null;
      }
    };
  }, [completeGoogleCallback, navigate]);

  const launchGoogleOAuth = useCallback(
    async (intent: 'login' | 'link') => {
      setAuthError(null);
      setAuthMessage(null);
      setBusyGoogle(true);
      const targetNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/compte';
      try {
        const { authorizationUrl } = await startGoogleAuth(intent, targetNext);
        const insideIframe = window.self !== window.top;
        if (insideIframe) {
          const popup = window.open(
            authorizationUrl,
            'meridien_google_oauth',
            'width=520,height=660'
          );
          if (!popup) {
            setAuthError(
              'Veuillez autoriser les fenêtres contextuelles (popups) pour finaliser la connexion avec Google.'
            );
            setBusyGoogle(false);
            return;
          }
          popupWatchRef.current = window.setInterval(() => {
            if (popup.closed) {
              if (popupWatchRef.current) {
                window.clearInterval(popupWatchRef.current);
                popupWatchRef.current = null;
              }
              setBusyGoogle(false);
            }
          }, 500);
          return;
        }
        window.location.assign(authorizationUrl);
      } catch (err) {
        setAuthError(
          err instanceof ApiError
            ? err.message
            : 'Impossible de démarrer l’authentification Google.'
        );
        setBusyGoogle(false);
      }
    },
    [nextPath, startGoogleAuth]
  );

  const favoriteArticles = favoriteItems.map((item) => item.article);
  const currentPlan = plans.find((p) => p.id === reader.subscriptionPlanId);
  const googleSocialAccount = authUser?.socialAccounts?.find((s) => s.provider === 'google') ?? null;

  const selectTab = (t: string) => {
    setTab(t);
    const next = new URLSearchParams(searchParams);
    next.set('tab', t);
    setSearchParams(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setBusyAuth(true);
    try {
      await loginWithPassword(emailInput.trim(), passwordInput);
      setPasswordInput('');
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath);
      }
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Identifiants incorrects.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Les mots de passe saisis ne correspondent pas.');
      return;
    }
    setBusyAuth(true);
    try {
      await registerReader(emailInput.trim(), fullNameInput.trim(), passwordInput);
      setPasswordInput('');
      setConfirmPasswordInput('');
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath);
      }
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Impossible de créer le compte.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setBusyAuth(true);
    try {
      const msg = await requestPasswordReset(emailInput.trim());
      setAuthMessage(msg);
      setAuthMode('reset');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Erreur lors de la demande.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setBusyAuth(true);
    try {
      const msg = await confirmPasswordReset(resetTokenInput.trim(), passwordInput);
      setAuthMessage(msg);
      setPasswordInput('');
      setAuthMode('login');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Jeton de réinitialisation invalide.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError(null);
    setPasswordChangeSuccess(null);
    if (newAccountPassword !== confirmNewAccountPassword) {
      setPasswordChangeError('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    setBusyPasswordChange(true);
    try {
      if (authUser?.hasPassword) {
        const msg = await changePassword(currentPasswordInput, newAccountPassword);
        setPasswordChangeSuccess(msg);
      } else {
        await setInitialPassword(newAccountPassword);
        setPasswordChangeSuccess(
          'Mot de passe créé. Vous pouvez désormais vous connecter par courriel ou dissocier Google.'
        );
      }
      setCurrentPasswordInput('');
      setNewAccountPassword('');
      setConfirmNewAccountPassword('');
      setPwdChangeResetCounter((c) => c + 1);
    } catch (err) {
      setPasswordChangeError(
        err instanceof ApiError ? err.message : 'Impossible d’enregistrer le mot de passe.'
      );
    } finally {
      setBusyPasswordChange(false);
    }
  };

  const handleConfirmMergePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeChallenge) return;
    setAuthError(null);
    setBusyMerge(true);
    try {
      await confirmGoogleMergePassword(mergeChallenge.mergeToken, mergePasswordInput);
      setMergeChallenge(null);
      setMergePasswordInput('');
      setAuthMessage('Compte Google associé avec succès.');
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath);
      }
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Mot de passe invalide pour la confirmation.'
      );
    } finally {
      setBusyMerge(false);
    }
  };

  const handleSendMergeEmail = async () => {
    if (!mergeChallenge) return;
    setAuthError(null);
    setBusyMerge(true);
    try {
      const msg = await sendGoogleMergeEmail(mergeChallenge.mergeToken);
      setMergeEmailSentMessage(msg);
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Impossible d’envoyer le lien de confirmation.'
      );
    } finally {
      setBusyMerge(false);
    }
  };

  const handleConfirmMergeEmailToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeEmailTokenInput.trim()) return;
    setAuthError(null);
    setBusyMerge(true);
    try {
      await confirmGoogleMergeEmail(mergeEmailTokenInput.trim());
      setMergeChallenge(null);
      setMergeEmailTokenInput('');
      setAuthMessage('Compte Google associé avec succès.');
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath);
      }
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Jeton de confirmation invalide ou expiré.'
      );
    } finally {
      setBusyMerge(false);
    }
  };

  const handleReauthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setBusyReauth(true);
    try {
      await reauthenticate(reauthPasswordInput);
      setReauthPasswordInput('');
      setAuthMessage('Identité re-confirmée. Vous pouvez lier votre compte Google pendant 10 minutes.');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Mot de passe incorrect.');
    } finally {
      setBusyReauth(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    setAuthError(null);
    setBusyUnlink(true);
    try {
      await unlinkGoogleAccount();
      setAuthMessage('Votre compte Google a été dissocié.');
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Impossible de dissocier le compte Google.'
      );
    } finally {
      setBusyUnlink(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile({ fullName: profileName.trim(), notificationsEnabled });
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Impossible de mettre à jour le profil.',
        'warning'
      );
    }
  };

  const handleVerifyEmailManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTokenInput.trim()) return;
    try {
      const msg = await verifyEmail(verifyTokenInput.trim());
      setAuthMessage(msg);
      setVerifyTokenInput('');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Jeton invalide.');
    }
  };

  const handleExportGdpr = async () => {
    try {
      const data = await exportGdprData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `le-meridien-donnees-rgpd-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Échec de l’export RGPD.',
        'warning'
      );
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteReaderAccount();
      setShowDeleteModal(false);
      navigate('/');
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Impossible de supprimer le compte.',
        'warning'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <main className="max-w-[1150px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`Mon compte — ${FR_TEXTS.brand.name}`} description="Espace lecteur personnel." />

      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#57534E]">Espace personnel</span>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold mt-1">
            {reader.isLoggedIn ? reader.name : 'Connexion & Inscription'}
          </h1>
          {authUser && (
            <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1">
              Rôle : <strong>{FR_TEXTS.roles[authUser.role]}</strong> ·{' '}
              {authUser.emailVerified ? 'Courriel vérifié' : 'Courriel non vérifié'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {permissions.canAccessCms && (
            <Link
              to="/redaction"
              className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
            >
              Ouvrir l’espace rédaction
            </Link>
          )}
          {reader.isLoggedIn && (
            <button
              type="button"
              onClick={() => void logoutReader()}
              className="px-4 py-2 text-xs font-semibold border border-[#D6CEBE] dark:border-[#2C333F]"
            >
              Se déconnecter
            </button>
          )}
        </div>
      </header>

      {authMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200"
        >
          {authMessage}
        </div>
      )}

      {authError && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-xs text-[#B91C1C] dark:text-red-300"
        >
          {authError}
        </div>
      )}

      {!reader.isLoggedIn ? (
        mergeChallenge ? (
          <section className="max-w-lg mx-auto p-6 md:p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-5">
            <div className="space-y-2 border-b border-[#E2DDD3] dark:border-[#262C36] pb-4">
              <span className="text-xs uppercase tracking-widest text-[#B91C1C] font-semibold">
                Vérification de sécurité requise
              </span>
              <h2 className="font-editorial text-2xl font-bold">
                Confirmer l’association avec Google
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] leading-relaxed">
                {mergeChallenge.message ||
                  `Un compte existe déjà pour ${mergeChallenge.email}. Par sécurité, confirmez votre identité avant de lier votre compte Google.`}
              </p>
            </div>

            <form onSubmit={handleConfirmMergePassword} className="space-y-3 text-sm">
              <label className="block">
                <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  Option 1 : Saisissez le mot de passe actuel de {mergeChallenge.email}
                </span>
                <PasswordInput
                  required
                  autoComplete="current-password"
                  value={mergePasswordInput}
                  onChange={(e) => setMergePasswordInput(e.target.value)}
                  resetSignal={mergeChallenge.mergeToken}
                  inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              <button
                type="submit"
                disabled={busyMerge || !mergePasswordInput}
                className="w-full min-h-[44px] px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] disabled:opacity-50"
              >
                {busyMerge ? 'Vérification...' : 'Confirmer et associer avec mon mot de passe'}
              </button>
            </form>

            <div className="pt-4 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
              <p className="font-semibold text-[#141413] dark:text-[#FAF8F4]">
                Option 2 : Recevoir un lien à usage unique par courriel (valable 15 minutes)
              </p>
              <button
                type="button"
                disabled={busyMerge}
                onClick={() => void handleSendMergeEmail()}
                className="w-full min-h-[44px] px-4 py-2 font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white dark:hover:bg-[#FAF8F4] dark:hover:text-[#141413] disabled:opacity-50"
              >
                Envoyer le lien de confirmation à {mergeChallenge.email}
              </button>

              {mergeEmailSentMessage && (
                <p className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                  {mergeEmailSentMessage}
                </p>
              )}

              <form onSubmit={handleConfirmMergeEmailToken} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={mergeEmailTokenInput}
                  onChange={(e) => setMergeEmailTokenInput(e.target.value)}
                  placeholder="Ou coller le jeton reçu par courriel..."
                  className="flex-1 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
                <button
                  type="submit"
                  disabled={busyMerge || !mergeEmailTokenInput.trim()}
                  className="px-4 py-2 bg-[#102A43] text-white font-semibold disabled:opacity-50"
                >
                  Valider
                </button>
              </form>
            </div>

            <button
              type="button"
              onClick={() => {
                setMergeChallenge(null);
                setMergePasswordInput('');
                setMergeEmailSentMessage(null);
                setAuthError(null);
              }}
              className="text-xs underline text-[#57534E] dark:text-[#9CA3AF]"
            >
              Annuler et revenir à l’écran de connexion
            </button>
          </section>
        ) : (
        <section className="max-w-lg mx-auto p-6 md:p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-5">
          <div className="flex flex-wrap gap-2 border-b border-[#E2DDD3] dark:border-[#262C36] pb-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 border ${
                authMode === 'login' ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 border ${
                authMode === 'register' ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('forgot');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 border ${
                authMode === 'forgot' || authMode === 'reset'
                  ? 'bg-[#102A43] text-white border-[#102A43]'
                  : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              Mot de passe oublié
            </button>
          </div>

          {authMode === 'login' && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl font-bold">Accéder à votre compte</h2>
              <GoogleSignInButton
                onClick={() => void launchGoogleOAuth('login')}
                loading={busyGoogle}
                disabled={busyAuth}
              />
              <div className="relative flex items-center py-1" role="separator" aria-label="ou">
                <div className="flex-grow border-t border-[#E2DDD3] dark:border-[#262C36]" />
                <span className="shrink-0 mx-3 text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF]">
                  ou
                </span>
                <div className="flex-grow border-t border-[#E2DDD3] dark:border-[#262C36]" />
              </div>
              <form onSubmit={handleLogin} className="space-y-4 text-sm">
                <label className="block">
                  <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">Courriel</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">Mot de passe</span>
                  <PasswordInput
                    required
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    resetSignal={authMode}
                    inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busyAuth || busyGoogle}
                  className="w-full min-h-[44px] px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] disabled:opacity-60"
                >
                  {busyAuth ? 'Connexion en cours...' : 'Se connecter'}
                </button>
              </form>
            </div>
          )}

          {authMode === 'register' && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl font-bold">Créer un compte lecteur</h2>
              <GoogleSignInButton
                onClick={() => void launchGoogleOAuth('login')}
                loading={busyGoogle}
                disabled={busyAuth}
              />
              <div className="relative flex items-center py-1" role="separator" aria-label="ou">
                <div className="flex-grow border-t border-[#E2DDD3] dark:border-[#262C36]" />
                <span className="shrink-0 mx-3 text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF]">
                  ou
                </span>
                <div className="flex-grow border-t border-[#E2DDD3] dark:border-[#262C36]" />
              </div>
              <form onSubmit={handleRegister} className="space-y-4 text-sm">
              <label className="block">
                <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">Nom complet</span>
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">Courriel</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              <div>
                <label className="block">
                  <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                    Mot de passe (8 caractères minimum)
                  </span>
                  <PasswordInput
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    resetSignal={authMode}
                    inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>
                <PasswordStrengthMeter
                  password={passwordInput}
                  email={emailInput}
                  fullName={fullNameInput}
                  evaluation={registerPwdEval}
                />
              </div>
              <label className="block">
                <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  Confirmer le mot de passe
                </span>
                <PasswordInput
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  resetSignal={authMode}
                  inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              {confirmPasswordInput && passwordInput !== confirmPasswordInput && (
                <p className="text-xs text-[#B91C1C] dark:text-red-400">
                  La confirmation ne correspond pas au mot de passe saisi.
                </p>
              )}
              <button
                type="submit"
                disabled={busyAuth || !canSubmitRegister}
                aria-describedby={!canSubmitRegister ? 'register-submit-help' : undefined}
                className="w-full px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busyAuth ? 'Création du compte...' : 'Créer mon compte'}
              </button>
              {!canSubmitRegister && (
                <p id="register-submit-help" className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                  Complétez votre nom, votre courriel, tous les critères de robustesse et la confirmation identique pour activer l’inscription.
                </p>
              )}
              </form>
            </div>
          )}

          {authMode === 'forgot' && (
            <form onSubmit={handleRequestReset} className="space-y-4 text-sm">
              <h2 className="font-editorial text-2xl font-bold flex items-center gap-2">
                <KeyRound className="w-5 h-5" />
                <span>Réinitialiser le mot de passe</span>
              </h2>
              <p className="text-xs text-[#57534E]">
                Saisissez votre adresse courriel pour recevoir un lien et un jeton de réinitialisation.
              </p>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="votre.adresse@courriel.fr"
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busyAuth}
                  className="flex-1 px-4 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
                >
                  Envoyer le jeton
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('reset')}
                  className="px-4 py-2.5 text-xs border border-[#D6CEBE] dark:border-[#2C333F]"
                >
                  J’ai déjà un jeton
                </button>
              </div>
            </form>
          )}

          {authMode === 'reset' && (
            <form onSubmit={handleConfirmReset} className="space-y-4 text-sm">
              <h2 className="font-editorial text-2xl font-bold">Nouveau mot de passe</h2>
              <label className="block">
                <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  Jeton de réinitialisation
                </span>
                <input
                  type="text"
                  required
                  value={resetTokenInput}
                  onChange={(e) => setResetTokenInput(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              <div>
                <label className="block">
                  <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                    Nouveau mot de passe (8 caractères minimum)
                  </span>
                  <PasswordInput
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    resetSignal={authMode}
                    inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>
                <PasswordStrengthMeter
                  password={passwordInput}
                  email={emailInput}
                  evaluation={resetPwdEval}
                />
              </div>
              <button
                type="submit"
                disabled={busyAuth || !canSubmitReset}
                aria-describedby={!canSubmitReset ? 'reset-submit-help' : undefined}
                className="w-full px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Valider le nouveau mot de passe
              </button>
              {!canSubmitReset && (
                <p id="reset-submit-help" className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                  Saisissez le jeton reçu et un mot de passe respectant tous les critères ci-dessus.
                </p>
              )}
            </form>
          )}
        </section>
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2 border-b border-[#E2DDD3] dark:border-[#262C36] pb-3 text-xs font-semibold">
            {[
              { id: 'profil', label: 'Profil & RGPD', icon: User },
              { id: 'favoris', label: `Favoris (${favoriteArticles.length})`, icon: Bookmark },
              { id: 'historique', label: 'Historique de lecture', icon: Clock },
              { id: 'preferences', label: 'Centres d’intérêt & Newsletters', icon: Mail },
              { id: 'abonnement', label: 'Mon abonnement', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 border ${
                    tab === item.id
                      ? 'bg-[#102A43] text-white border-[#102A43]'
                      : 'border-[#D6CEBE] dark:border-[#2C333F]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'profil' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-6">
                <form
                  onSubmit={handleSaveProfile}
                  className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="font-editorial text-2xl font-bold">Informations du profil</h2>
                    {authUser?.avatarUrl && (
                      <img
                        src={authUser.avatarUrl}
                        alt={reader.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 object-cover border border-[#D6CEBE] dark:border-[#2C333F]"
                      />
                    )}
                  </div>
                  <div className="space-y-3 text-sm">
                    <label className="block">
                      <span className="text-xs text-[#57534E] block mb-1">Nom complet</span>
                      <input
                        type="text"
                        required
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-[#57534E] block mb-1">Courriel</span>
                      <input
                        type="email"
                        value={reader.email}
                        disabled
                        className="w-full px-3 py-2 border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014] text-[#57534E]"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationsEnabled}
                        onChange={(e) => setNotificationsEnabled(e.target.checked)}
                      />
                      <span>Recevoir les alertes éditoriales importantes</span>
                    </label>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white"
                    >
                      Enregistrer mon profil
                    </button>
                  </div>

                  {!reader.emailVerified && (
                    <div className="pt-4 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-2 text-xs">
                      <p className="font-semibold text-[#B91C1C] dark:text-red-400">
                        Vérification de votre adresse courriel
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={verifyTokenInput}
                          onChange={(e) => setVerifyTokenInput(e.target.value)}
                          placeholder="Coller votre jeton de vérification..."
                          className="flex-1 px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyEmailManual}
                          className="px-3 py-1.5 bg-[#102A43] text-white font-semibold"
                        >
                          Vérifier
                        </button>
                      </div>
                    </div>
                  )}
                </form>

                {/* Méthodes de connexion (Mot de passe + Google OIDC) */}
                <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
                  <h2 className="font-editorial text-2xl font-bold flex items-center gap-2">
                    <Link2 className="w-5 h-5" />
                    <span>Méthodes de connexion</span>
                  </h2>

                  <div className="p-3.5 border border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold">Mot de passe Le Méridien</p>
                      <p className="text-[#57534E] dark:text-[#9CA3AF]">
                        {authUser?.hasPassword
                          ? 'Activé sur votre compte'
                          : 'Non défini (connexion via Google uniquement)'}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 font-semibold ${
                        authUser?.hasPassword
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {authUser?.hasPassword ? 'Actif' : 'Absent'}
                    </span>
                  </div>

                  <div className="p-4 border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">Compte Google</p>
                        {googleSocialAccount ? (
                          <div className="text-[#57534E] dark:text-[#9CA3AF] space-y-0.5 mt-1">
                            <p>Associé à : {googleSocialAccount.emailAtProvider}</p>
                            {googleSocialAccount.linkedAt && (
                              <p>Lié le {formatFrenchDate(googleSocialAccount.linkedAt, true)}</p>
                            )}
                          </div>
                        ) : (
                          <p className="text-[#57534E] dark:text-[#9CA3AF] mt-0.5">
                            Aucun compte Google associé pour le moment.
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 font-semibold shrink-0 ${
                          googleSocialAccount
                            ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border border-[#D6CEBE] dark:border-[#2C333F] text-[#57534E]'
                        }`}
                      >
                        {googleSocialAccount ? 'Lié' : 'Non lié'}
                      </span>
                    </div>

                    {googleSocialAccount ? (
                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          disabled={!authUser?.hasPassword || busyUnlink}
                          onClick={() => void handleUnlinkGoogle()}
                          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 font-semibold border border-[#B91C1C] text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Unlink className="w-4 h-4" />
                          <span>{busyUnlink ? 'Dissociation...' : 'Dissocier mon compte Google'}</span>
                        </button>
                        {!authUser?.hasPassword && (
                          <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                            Définissez d’abord un mot de passe ci-contre avant de dissocier Google afin de conserver l’accès à votre compte.
                          </p>
                        )}
                      </div>
                    ) : authUser && authUser.role !== 'lecteur' && !authUser.allowGoogleLogin ? (
                      <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                        La connexion Google n’est pas activée pour ce compte rédactionnel. Contactez un administrateur pour l’autoriser.
                      </p>
                    ) : authUser && !authUser.hasRecentReauth ? (
                      authUser.hasPassword ? (
                        <form onSubmit={handleReauthenticate} className="space-y-2.5 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
                          <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                            Par sécurité, confirmez votre mot de passe actuel avant de lier un compte Google.
                          </p>
                          <PasswordInput
                            required
                            autoComplete="current-password"
                            value={reauthPasswordInput}
                            onChange={(e) => setReauthPasswordInput(e.target.value)}
                            placeholder="Votre mot de passe actuel"
                            resetSignal={tab}
                            inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                          />
                          <button
                            type="submit"
                            disabled={busyReauth || !reauthPasswordInput}
                            className="min-h-[44px] px-4 py-2 font-semibold bg-[#102A43] text-white disabled:opacity-50"
                          >
                            {busyReauth ? 'Vérification...' : 'Confirmer mon mot de passe pour lier Google'}
                          </button>
                        </form>
                      ) : (
                        <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                          Créez d’abord un mot de passe ci-contre puis reconfirmez-le pour associer Google.
                        </p>
                      )
                    ) : (
                      <GoogleSignInButton
                        label="Lier mon compte Google"
                        onClick={() => void launchGoogleOAuth('link')}
                        loading={busyGoogle}
                      />
                    )}
                  </div>
                </section>
              </div>

              <div className="space-y-6">
                <form
                  onSubmit={handleChangePassword}
                  className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-sm"
                >
                  <h2 className="font-editorial text-2xl font-bold">
                    {authUser?.hasPassword ? 'Sécurité & Mot de passe' : 'Créer un mot de passe'}
                  </h2>
                  {!authUser?.hasPassword && (
                    <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                      Votre compte utilise uniquement Google pour l’instant. Définissez un mot de passe pour pouvoir aussi vous connecter par courriel.
                    </p>
                  )}
                  {passwordChangeSuccess && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200"
                    >
                      {passwordChangeSuccess}
                    </div>
                  )}
                  {passwordChangeError && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-xs text-[#B91C1C] dark:text-red-300"
                    >
                      {passwordChangeError}
                    </div>
                  )}
                  {authUser?.hasPassword && (
                    <label className="block">
                      <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                        Mot de passe actuel
                      </span>
                      <PasswordInput
                        required
                        autoComplete="current-password"
                        value={currentPasswordInput}
                        onChange={(e) => setCurrentPasswordInput(e.target.value)}
                        resetSignal={`${tab}-${pwdChangeResetCounter}`}
                        inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                      />
                    </label>
                  )}
                  <div>
                    <label className="block">
                      <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                        {authUser?.hasPassword
                          ? 'Nouveau mot de passe (8 caractères minimum)'
                          : 'Mot de passe (8 caractères minimum)'}
                      </span>
                      <PasswordInput
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={newAccountPassword}
                        onChange={(e) => setNewAccountPassword(e.target.value)}
                        resetSignal={`${tab}-${pwdChangeResetCounter}`}
                        inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                      />
                    </label>
                    <PasswordStrengthMeter
                      password={newAccountPassword}
                      email={reader.email}
                      fullName={reader.name}
                      evaluation={accountPwdEval}
                    />
                  </div>
                  <label className="block">
                    <span className="text-xs text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                      Confirmer le nouveau mot de passe
                    </span>
                    <PasswordInput
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmNewAccountPassword}
                      onChange={(e) => setConfirmNewAccountPassword(e.target.value)}
                      resetSignal={`${tab}-${pwdChangeResetCounter}`}
                      inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                    />
                  </label>
                  {confirmNewAccountPassword && newAccountPassword !== confirmNewAccountPassword && (
                    <p className="text-xs text-[#B91C1C] dark:text-red-400">
                      La confirmation ne correspond pas au nouveau mot de passe.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={busyPasswordChange || !canSubmitPasswordChange}
                    aria-describedby={!canSubmitPasswordChange ? 'change-pwd-help' : undefined}
                    className="min-h-[44px] px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {busyPasswordChange
                      ? 'Enregistrement...'
                      : authUser?.hasPassword
                        ? 'Mettre à jour le mot de passe'
                        : 'Créer mon mot de passe'}
                  </button>
                  {!canSubmitPasswordChange && (
                    <p id="change-pwd-help" className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                      {authUser?.hasPassword
                        ? 'Renseignez votre mot de passe actuel, respectez tous les critères de robustesse et confirmez à l’identique.'
                        : 'Respectez tous les critères de robustesse et confirmez à l’identique.'}
                    </p>
                  )}
                </form>

                <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
                  <h2 className="font-editorial text-2xl font-bold">Données personnelles & RGPD</h2>
                  <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] leading-relaxed">
                    Conformément au Règlement général sur la protection des données, vous pouvez exporter l’intégralité de vos informations (profil, favoris, historique, abonnements, comptes sociaux liés, commentaires) ou supprimer définitivement votre compte.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => void handleExportGdpr()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white dark:hover:bg-[#FAF8F4] dark:hover:text-[#141413]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Exporter mes données (JSON)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#B91C1C] text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer mon compte</span>
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {tab === 'favoris' && (
            <section className="space-y-4">
              <p className="text-xs text-[#57534E]">
                Vos articles favoris sont synchronisés sur nos serveurs et mis en cache par le Service Worker pour une lecture hors-ligne.
              </p>
              {favoriteArticles.length === 0 ? (
                <p className="text-sm text-[#57534E]">Aucun article enregistré pour le moment.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {favoriteArticles.map((art) => (
                    <ArticleCard key={art.id} article={art} />
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'historique' && (
            <section className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {reader.readingHistory.length === 0 ? (
                <p className="text-sm text-[#57534E]">Aucun article lu récemment.</p>
              ) : (
                reader.readingHistory.map((h) => {
                  const matched = articles.find((a) => a.id === h.articleId);
                  const slug = h.articleSlug || matched?.slug;
                  const title = h.articleTitle || matched?.title;
                  if (!slug || !title) return null;
                  return (
                    <div key={`${h.articleId}-${h.readAt}`} className="py-3 flex items-center justify-between gap-4">
                      <Link to={`/article/${slug}`} className="font-editorial font-semibold hover:underline">
                        {title}
                      </Link>
                      <span className="text-xs text-[#57534E] shrink-0 tabular-nums">
                        Lu le {formatFrenchDate(h.readAt, true)}
                      </span>
                    </div>
                  );
                })
              )}
            </section>
          )}

          {tab === 'preferences' && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
                <h2 className="font-editorial text-xl font-bold mb-3">Rubriques suivies</h2>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => {
                    const active = reader.interests.includes(c.slug);
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => void toggleInterest(c.slug)}
                        className={`px-3 py-1.5 text-xs font-medium border ${
                          active ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
                <h2 className="font-editorial text-xl font-bold mb-3">Mes newsletters</h2>
                <div className="space-y-2.5">
                  {newsletterTopics.map((t) => {
                    const sub = reader.subscribedNewsletters.includes(t.id);
                    return (
                      <label key={t.id} className="flex items-center justify-between text-sm cursor-pointer">
                        <span>{t.name}</span>
                        <input
                          type="checkbox"
                          checked={sub}
                          onChange={() => void toggleNewsletterTopic(t.id)}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {tab === 'abonnement' && (
            <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl space-y-4">
              <h2 className="font-editorial text-2xl font-bold">Statut d’abonnement</h2>
              <p className="text-sm">
                Formule actuelle :{' '}
                <strong>{currentPlan?.name || 'Lecteur gratuit'}</strong>
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/abonnement" className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white">
                  Comparer les formules
                </Link>
                {reader.subscriptionPlanId && (
                  <button
                    type="button"
                    onClick={() => void subscribePlan(null)}
                    className="px-4 py-2 text-xs border border-[#B91C1C] text-[#B91C1C]"
                  >
                    Résilier l’abonnement
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}

      {/* Modale de confirmation RGPD sans window.confirm */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#B91C1C] font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Confirmer la suppression définitive</span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] leading-relaxed">
              Cette action effacera votre profil, vos favoris, votre historique et vos abonnements de manière irréversible.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-xs border border-[#D6CEBE] dark:border-[#2C333F]"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleDeleteAccount()}
                className="px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white disabled:opacity-60"
              >
                {deletingAccount ? 'Suppression...' : 'Supprimer définitivement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
