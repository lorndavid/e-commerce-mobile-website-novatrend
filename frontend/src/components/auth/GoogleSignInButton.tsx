import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../../services/auth-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { loadGoogleIdentityServices } from '../../services/google-gsi';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import type { AuthPayload } from '../../types/api';

interface GoogleSignInButtonProps {
  mode: 'signin' | 'signup';
}

function GoogleMark() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.996 11.996 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleSignInButton({ mode }: GoogleSignInButtonProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.pushToast);

  const gsiContainerRef = useRef<HTMLDivElement | null>(null);
  const consumedCodeRef = useRef<string | null>(null);

  const [gsiReady, setGsiReady] = useState(false);
  const [gsiFailed, setGsiFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: config, isError: isConfigError } = useQuery({
    queryKey: ['auth-google-config'],
    queryFn: () => authApi.getGoogleConfig(),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const envFallbackClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
  const clientId = config?.client_id || envFallbackClientId || '';
  const redirectEnabled = Boolean(config?.redirect_enabled);
  const configResolved = config !== undefined || isConfigError;
  const enabled = Boolean(config?.enabled || clientId);

  const finishAuth = (payload: AuthPayload) => {
    setSession(payload.user, payload.access_token);
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    pushToast({
      type: 'success',
      title: payload.is_new_user
        ? `Welcome to NovaTrend, ${payload.user.name}`
        : `Welcome back, ${payload.user.name}`,
    });
    navigate('/my-account', { replace: true });
  };

  // Exchange single-use server OAuth code if redirected back from /api/v1/auth/google/callback.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const googleCode = params.get('google_code')?.trim();
    const googleError = params.get('google_error')?.trim();
    if (!googleCode && !googleError) return;

    params.delete('google_code');
    params.delete('google_error');
    const cleanedSearch = params.toString();
    window.history.replaceState(
      {},
      '',
      `${location.pathname}${cleanedSearch ? `?${cleanedSearch}` : ''}${location.hash}`
    );

    if (googleError) {
      setNotice(googleError);
      return;
    }

    if (!googleCode || consumedCodeRef.current === googleCode) return;
    consumedCodeRef.current = googleCode;
    setBusy(true);
    setNotice(null);

    authApi
      .exchangeGoogleCode(googleCode)
      .then(finishAuth)
      .catch((err) => {
        const msg = extractApiErrorMessage(err, 'Google sign-in failed. Please try again.');
        setNotice(msg);
        pushToast({ type: 'error', title: 'Google sign-in failed', description: msg });
      })
      .finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // Mount the official Google Identity Services button only when server PKCE redirect is unavailable.
  // When redirect_enabled is true, full-page PKCE redirect avoids cross-origin popup postMessage/COOP blocks.
  useEffect(() => {
    if (!configResolved || redirectEnabled || !clientId || !gsiContainerRef.current) {
      setGsiReady(false);
      return;
    }

    let cancelled = false;
    loadGoogleIdentityServices()
      .then((googleId) => {
        if (cancelled || !gsiContainerRef.current) return;
        const width = Math.max(
          220,
          Math.min(400, Math.floor(gsiContainerRef.current.clientWidth || 334))
        );
        gsiContainerRef.current.innerHTML = '';
        googleId.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            if (!credential) {
              setNotice('Google did not return a sign-in credential. Please try again.');
              return;
            }
            setBusy(true);
            setNotice(null);
            try {
              const payload = await authApi.loginWithGoogle(credential);
              finishAuth(payload);
            } catch (err) {
              const msg = extractApiErrorMessage(err, 'Google sign-in failed. Please try again.');
              setNotice(msg);
              pushToast({ type: 'error', title: 'Google sign-in failed', description: msg });
            } finally {
              setBusy(false);
            }
          },
        });
        googleId.renderButton(gsiContainerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width,
        });
        setGsiReady(true);
        setGsiFailed(false);
      })
      .catch(() => {
        if (!cancelled) {
          setGsiReady(false);
          setGsiFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, configResolved, mode, redirectEnabled]);

  const handleFallbackClick = () => {
    setNotice(null);
    if (redirectEnabled) {
      const target = `${window.location.origin}${location.pathname}`;
      setBusy(true);
      window.location.assign(authApi.buildGoogleRedirectUrl(target));
      return;
    }
    if (!enabled) {
      setNotice('Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env.');
      return;
    }
    if (gsiFailed) {
      setNotice('Could not reach Google Sign-In. Disable script blockers or try again.');
    }
  };

  const buttonLabel = busy
    ? 'Connecting to Google...'
    : mode === 'signup'
      ? 'Sign up with Google'
      : 'Continue with Google';

  return (
    <div className="mt-5">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E7EAE7]" />
        <span className="mx-3 shrink text-[11px] font-medium text-[#7A827B]">or</span>
        <div className="flex-grow border-t border-[#E7EAE7]" />
      </div>

      <div className="mt-4">
        {clientId && !redirectEnabled && (
          <div
            ref={gsiContainerRef}
            className={`flex min-h-[44px] w-full justify-center ${gsiReady && !busy ? '' : 'hidden'}`}
          />
        )}

        {(!gsiReady || redirectEnabled || busy) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleFallbackClick}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#D7DED8] bg-white px-4 text-[13px] font-medium text-[#171B18] transition-colors hover:border-[#164A36] hover:bg-[#F7F9F7] disabled:opacity-60"
          >
            <GoogleMark />
            <span>{buttonLabel}</span>
          </button>
        )}

        {notice && (
          <p
            role="status"
            className="mt-2.5 rounded-lg border border-[#E7EAE7] bg-[#F7F9F7] px-3 py-2 text-center text-[11.5px] leading-relaxed text-[#5F665F]"
          >
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
