'use client';

import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { useUser } from '@/contexts/UserContext';
import apiService, { ApiError, hasStoredSession } from '@/services/api';
import { API } from '@/config/constants';
import { getApiBaseUrl } from '@/utils/api-url';
import { rememberNextPath, safeNextPath } from '@/utils/next-path';
import { currentReferralCode } from '@/utils/referral';
import { isPendingPresetKind, isPresetName, rememberPendingPreset } from '@/utils/pending-preset';
import { Goals, trackGoal } from '@/utils/analytics';
import { entryFromCheckoutNext } from '@/utils/purchase-entry';
import { providersForOrigin, type OfferedProvider } from '@/config/authProviders';
import { useAsyncForm } from '@/hooks/useAsyncForm';
import AuthShell from '@/components/landing/AuthShell';
import AuthCard from '@/components/auth/AuthCard';
import { AuthSpinner } from '@/components/auth/AuthSpinner';
import { ProviderIcon } from '@/components/auth/ProviderIcon';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { EnvelopeIcon } from '@heroicons/react/24/outline';

const subscribe = () => () => {};
const getSnapshot = () => window.location.origin;
const getServerSnapshot = () => '';

// Same shape for the referral code (URL, then storage): read on the client only, absent
// during SSR. Both snapshots are primitives, so re-reading per render is free.
const getReferralSnapshot = () => currentReferralCode();
const getReferralServerSnapshot = (): string | null => null;

// Whether a sign-in might already be restorable. The server knows nothing about
// this browser, so SSR renders the sign-in form as before — the spinner only
// appears where there is actually something to restore.
const getStoredSessionSnapshot = () => hasStoredSession();
const getStoredSessionServerSnapshot = () => false;

type AuthMode = 'login' | 'register';

function LoginContent() {
  const t = useTranslations('Login');
  const tr = useTranslations('Register');
  // Provider names live in Common: the sign-in screen and the "ways in" card in
  // settings name the same four things.
  const tp = useTranslations('Common');
  const origin = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // Where to land after sign-in, when the user was sent here mid-flow (the MCP
  // OAuth callback carries single-use parameters, so the whole address travels
  // through the round trip instead of being stored anywhere).
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));
  // Set only when sign-in is a step in the plans → checkout funnel.
  const purchaseEntry = entryFromCheckoutNext(next);
  // A catalog preset: the dashboard opens the wizard or the connection form
  // with it after sign-in. `kind` says which; an absent one is an agent preset,
  // the only kind the catalog had before services were added.
  const preset = searchParams.get('preset');
  const kindParam = searchParams.get('kind');
  const presetKind = isPendingPresetKind(kindParam) ? kindParam : 'agent';
  useEffect(() => {
    if (isPresetName(preset)) rememberPendingPreset(presetKind, preset);
  }, [preset, presetKind]);
  // Whoever's invite link brought this visitor here, possibly days ago.
  const referral = useSyncExternalStore(subscribe, getReferralSnapshot, getReferralServerSnapshot);
  const authParams = useMemo(() => {
    const params = new URLSearchParams();
    // Exactly the allow-listed address: `next` goes through sessionStorage instead.
    if (origin) params.set('redirect_to', `${origin}/login-check`);
    // The one moment the backend can learn who invited this account: it is
    // stored against the user only if the sign-in creates one. An unusable code
    // costs nothing — the backend drops it and the sign-in proceeds.
    if (referral) params.set('ref', referral);
    const query = params.toString();
    return query ? `?${query}` : '';
  }, [origin, referral]);
  const [pendingProvider, setPendingProvider] = useState<OfferedProvider | null>(null);
  // Signing in again on top of a live sign-in is not a no-op: the backend opens a
  // second session, and the account collects a device row nobody asked for. So
  // this page never offers a way in to someone who is already signed in.
  const { user, loading, fetchUser } = useUser();
  const router = useRouter();
  const storedSession = useSyncExternalStore(
    subscribe,
    getStoredSessionSnapshot,
    getStoredSessionServerSnapshot,
  );
  // Only while there is a sign-in to restore: without one, `loading` is briefly
  // true on every visit and would flash a spinner over the form for nothing.
  const restoring = storedSession && loading;

  const [mode, setMode] = useState<AuthMode>(() =>
    searchParams.get('mode') === 'register' ? 'register' : 'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    if (nextMode === 'login') {
      setSent(false);
      setResent(false);
    }
    const params = new URLSearchParams(searchParams.toString());
    if (nextMode === 'register') params.set('mode', 'register');
    else params.delete('mode');
    const query = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}`,
    );
  };

  const { loading: submitting, error, handleSubmit } = useAsyncForm({
    onSuccess: async () => {
      trackGoal(Goals.SignIn, {
        method: 'password',
        ...(purchaseEntry ? { entry: purchaseEntry } : {}),
      });
      await fetchUser();
      router.replace(next ?? '/dashboard');
    },
    defaultError: t('signInFailed'),
  });

  const onSubmit = (e: React.FormEvent) =>
    handleSubmit(e, async () => {
      try {
        await apiService.loginWithPassword(email.trim(), password);
      } catch (err) {
        // An unknown address and a wrong password answer 401 alike, on purpose
        // and in the same time — so the screen says the one thing that covers
        // both. Judged by status, not by matching the English message.
        if (err instanceof ApiError && err.status === 401) {
          throw new ApiError(t('invalidCredentials'), null, 401);
        }
        throw err;
      }
    }).catch(() => {});

  const registerForm = useAsyncForm({
    onSuccess: () => {
      trackGoal(Goals.SignUp, purchaseEntry ? { entry: purchaseEntry } : undefined);
      setSent(true);
      setResent(false);
    },
    defaultError: tr('failed'),
  });

  const onRegister = (e: React.FormEvent) =>
    registerForm.handleSubmit(e, () =>
      apiService.registerAccount({
        email: email.trim(),
        displayName: displayName.trim() || undefined,
        ref: referral ?? undefined,
      }),
    ).catch(() => {});

  const resend = useAsyncForm({ onSuccess: () => setResent(true), defaultError: tr('failed') });
  const onResend = (e: React.FormEvent) =>
    resend.handleSubmit(e, () => apiService.resendRegistrationEmail(email.trim())).catch(() => {});

  useEffect(() => {
    // `next` is where the interrupted flow wanted to go; it survives the check
    // exactly as it would have survived the sign-in.
    if (user) router.replace(next ?? '/dashboard');
  }, [user, next, router]);

  const providers = providersForOrigin(origin);

  if (restoring || user) {
    return (
      <AuthCard>
        <div className="flex items-center justify-center text-sm text-foreground">
          <AuthSpinner />
          {user ? t('alreadySignedIn') : t('checkingSession')}
        </div>
        {/* Nothing to do here for someone who wants a different account: the
            way to one is signing out, not signing in twice. */}
        {user && (
          <div className="mt-6 pt-5 border-t border-border/50 text-center">
            <Link href="/logout" className="text-xs text-muted hover:text-foreground hover:underline">
              {t('signInAsAnother')}
            </Link>
          </div>
        )}
      </AuthCard>
    );
  }

  const termsFooter = (
    <div className="mt-8 pt-6 border-t border-border/50 text-center">
      <p className="text-muted text-xs">
        {t('terms')}{' '}
        <Link href="/terms" className="text-accent hover:underline">{t('termsLink')}</Link>
        {' '}{t('and')}{' '}
        <Link href="/privacy" className="text-accent hover:underline">{t('privacyLink')}</Link>.
      </p>
    </div>
  );

  if (mode === 'register' && sent) {
    return (
      <AuthCard>
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-surface-secondary flex items-center justify-center">
            <EnvelopeIcon className="w-6 h-6 text-accent" />
          </div>
          <h1 className="text-xl font-semibold text-foreground mb-2">{tr('sentTitle')}</h1>
          {/* The answer is the same whether the address was free, taken, or has
              already had its letters this hour — this endpoint is otherwise a
              check of who is registered here. So the screen promises a
              condition, not a fact. */}
          <p className="text-muted text-sm mb-6">{tr('sentBody', { email: email.trim() })}</p>
          <p className="text-muted text-xs mb-6">{tr('sentNote')}</p>

          {resend.error && <div className="mb-4 text-left"><ErrorAlert>{resend.error}</ErrorAlert></div>}

          <form onSubmit={onResend}>
            <Button type="submit" variant="outline" loading={resend.loading} disabled={resent} className="w-full">
              {resent ? tr('resent') : tr('resend')}
            </Button>
          </form>

          <p className="mt-6 text-sm text-muted">
            <button type="button" onClick={() => switchMode('login')} className="text-accent hover:underline">
              {tr('backToSignIn')}
            </button>
          </p>
        </div>
      </AuthCard>
    );
  }

  if (mode === 'register') {
    return (
      <AuthCard>
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground mb-2">{tr('title')}</h1>
          <p className="text-muted text-sm">{tr('subtitle')}</p>
        </div>

        <form onSubmit={onRegister} className="space-y-4">
          {registerForm.error && <ErrorAlert>{registerForm.error}</ErrorAlert>}

          <FormField label={tr('email')} required>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              maxLength={254}
            />
          </FormField>

          <FormField label={tr('displayName')} hint={tr('displayNameHint')}>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
              maxLength={200}
            />
          </FormField>

          {/* No password field, and that is not an omission: it is named by
              whoever opens the letter. Otherwise one person picks the password
              and another proves the mailbox. */}
          <p className="text-xs text-muted">{tr('passwordLater')}</p>

          <Button type="submit" loading={registerForm.loading} className="w-full">
            {tr('submit')}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {tr('haveAccount')}{' '}
          <button type="button" onClick={() => switchMode('login')} className="text-accent hover:underline">
            {tr('signInLink')}
          </button>
        </p>

        {termsFooter}
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-foreground mb-2">{t('title')}</h1>
        <p className="text-muted text-sm">{t('subtitle')}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {error && <ErrorAlert>{error}</ErrorAlert>}

        <FormField label={t('email')} required>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            maxLength={254}
          />
        </FormField>

        <FormField label={t('password')} required>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </FormField>

        <Button type="submit" loading={submitting} className="w-full">
          {t('signIn')}
        </Button>
      </form>

      <div className="mt-3 text-center">
        <Link href="/password/forgot" className="text-xs text-muted hover:text-foreground hover:underline">
          {t('forgotPassword')}
        </Link>
      </div>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-border/50" />
        <span className="text-xs text-muted">{t('or')}</span>
        <span className="h-px flex-1 bg-border/50" />
      </div>

      <div className="space-y-3">
        {providers.map((provider) => (
          <a
            key={provider}
            href={`${getApiBaseUrl()}${API.ENDPOINTS.USER_API}/oauth2/authorization/${provider}${authParams}`}
            onClick={(e) => {
              if (pendingProvider) { e.preventDefault(); return; }
              rememberNextPath(next);
              setPendingProvider(provider);
            }}
            className={`w-full py-3 px-4 rounded-lg flex items-center justify-center font-medium transition-colors border border-border/50 ${
              pendingProvider
                ? 'opacity-60 bg-surface-secondary text-foreground cursor-default'
                : 'bg-surface-secondary hover:bg-border text-foreground'
            }`}
            aria-disabled={!!pendingProvider}
            // The visible label is the bare provider name — "Sign in with" once in the
            // heading is enough. Assistive tech still gets the whole phrase.
            aria-label={t('signInWith', { provider: tp(`providers.${provider}`) })}
          >
            {pendingProvider === provider
              ? <AuthSpinner />
              : <ProviderIcon provider={provider} className="w-5 h-5 mr-3" />}
            {pendingProvider === provider ? t('redirecting') : tp(`providers.${provider}`)}
          </a>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        {t('noAccount')}{' '}
        <button type="button" onClick={() => switchMode('register')} className="text-accent hover:underline">
          {t('registerLink')}
        </button>
      </p>

      {termsFooter}
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <LoginContent />
      </Suspense>
    </AuthShell>
  );
}
