/* Page de retour OAuth 2.0 / OpenID Connect Google (gère popup postMessage et redirection directe) */
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { SeoHead } from '../components/common/SeoHead';
import { useEditorial } from '../context/EditorialContext';
import { FR_TEXTS } from '../i18n/fr';

export const GoogleCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeGoogleCallback } = useEditorial();
  const processedRef = useRef(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const code = searchParams.get('code') || '';
    const state = searchParams.get('state') || '';
    const error = searchParams.get('error') || '';

    // Si cette fenêtre est un popup ouvert depuis un iframe d'aperçu, renvoyer le résultat au parent
    if (window.opener && window.opener !== window) {
      try {
        window.opener.postMessage(
          {
            type: 'meridien:google-oauth-callback',
            code,
            state,
            error,
          },
          window.location.origin
        );
        window.close();
        return;
      } catch {
        // Poursuite en flux direct si postMessage impossible
      }
    }

    const redirectUri = `${window.location.origin}/auth/google/callback`;
    void completeGoogleCallback({ code, state, redirectUri, error })
      .then((res) => {
        if (res.status === 'merge_required') {
          navigate('/compte', {
            replace: true,
            state: {
              googleMergeChallenge: res.challenge,
              nextPath: res.nextPath || '/compte',
            },
          });
          return;
        }
        const safeNext =
          res.nextPath && res.nextPath.startsWith('/') && !res.nextPath.startsWith('//')
            ? res.nextPath
            : '/compte';
        navigate(safeNext, {
          replace: true,
          state: { authMessage: res.message },
        });
      })
      .catch((err) => {
        const message =
          err instanceof ApiError
            ? err.message
            : 'La connexion avec Google n’a pas pu aboutir.';
        setStatusError(message);
        navigate('/compte', {
          replace: true,
          state: { authError: message },
        });
      });
  }, [completeGoogleCallback, navigate, searchParams]);

  return (
    <main className="max-w-lg mx-auto px-4 py-16">
      <SeoHead
        title={`Connexion Google — ${FR_TEXTS.brand.name}`}
        description="Finalisation sécurisée de votre connexion avec Google."
      />
      <section
        aria-live="polite"
        className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-center space-y-4"
      >
        {statusError ? (
          <>
            <AlertTriangle className="w-8 h-8 text-[#B91C1C] mx-auto" />
            <h1 className="font-editorial text-2xl font-bold">Authentification interrompue</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">{statusError}</p>
            <Link
              to="/compte"
              className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white"
            >
              Retourner à l’écran de connexion
            </Link>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-[#102A43] dark:text-sky-300 mx-auto" />
            <h1 className="font-editorial text-2xl font-bold">Vérification avec Google en cours</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              Validation sécurisée de votre identité auprès de nos serveurs...
            </p>
          </>
        )}
      </section>
    </main>
  );
};
