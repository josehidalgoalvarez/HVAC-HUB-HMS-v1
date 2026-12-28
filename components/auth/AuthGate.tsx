import React, { useEffect, useState } from 'react';
import { apiClient } from '../../src/api/client';
import { ViewType } from '../../types';

export const PUBLIC_VIEWS: ViewType[] = [
  ViewType.PROPERTIES,
  ViewType.PROPERTY_LANDING,
  ViewType.PROPERTY_DETAIL,
  ViewType.APPLIANCES,
  ViewType.APPLIANCE_DETAIL,
  ViewType.PARTS,
  ViewType.STOCKPILE_INVENTORY,
  ViewType.RESET_PASSWORD,
];

export const isPublicView = (view: ViewType): boolean => PUBLIC_VIEWS.includes(view);

interface AuthGateProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  publicView?: boolean;
  hidePublicBar?: boolean;
  initialPrompt?: 'login' | 'forgot' | null;
  onPromptHandled?: () => void;
  onBrowsePublic?: () => void;
  children: React.ReactNode;
}

// Gate is on by default in dev and production; only an explicit VITE_REQUIRE_LOGIN=false disables it, for the static mockup build.
const gateEnabled = import.meta.env.VITE_REQUIRE_LOGIN !== 'false';

const ACCENT = '#0077b6';

export const AuthGate: React.FC<AuthGateProps> = ({
  token,
  onTokenChange,
  publicView = false,
  hidePublicBar = false,
  initialPrompt = null,
  onPromptHandled,
  onBrowsePublic,
  children,
}) => {
  const [showLogin, setShowLogin] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'forgot'>('login');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initialPrompt) return;
    setShowLogin(true);
    setAuthMode(initialPrompt);
    setForgotSubmitted(false);
    setError('');
    onPromptHandled?.();
  }, [initialPrompt, onPromptHandled]);

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiClient.forgotPassword(email.trim());
      setForgotSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onUnauthorized = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string }>).detail;
      setError(detail?.message || 'Your session expired. Please sign in again.');
      onTokenChange(null);
    };
    window.addEventListener('hvachome:unauthorized', onUnauthorized);
    return () => window.removeEventListener('hvachome:unauthorized', onUnauthorized);
  }, [onTokenChange]);

  if (!gateEnabled) return <>{children}</>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiClient.login(email.trim(), password);
      if (res?.token) {
        setPassword('');
        setShowLogin(false);
        onTokenChange(res.token);
      } else {
        setError('Sign-in failed. Please try again.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    apiClient.clearToken();
    onTokenChange(null);
    setShowLogin(false);
    setError('');
  };

  if (!token && (!publicView || showLogin)) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <form
          onSubmit={authMode === 'login' ? submit : submitForgot}
          id="login-form"
          noValidate
          className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
        >
          <div className="flex items-center gap-3 mb-6">
            <span className="material-symbols-outlined" style={{ color: ACCENT, fontSize: 32 }} aria-hidden="true">
              thermostat
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {authMode === 'login' ? 'Sign in' : 'Reset password'}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {authMode === 'login'
                  ? 'Technician or management account'
                  : 'Enter your email for a reset link'}
              </p>
            </div>
          </div>

          {authMode === 'forgot' ? (
            <>
              <label htmlFor="forgot-email" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Email
              </label>
              <div className="relative mb-4">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: 20 }} aria-hidden="true">mail</span>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-12 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
                />
              </div>

              {forgotSubmitted && (
                <p
                  id="forgot-confirmation"
                  className="flex items-start gap-2 mb-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">check_circle</span>
                  <span>If an account exists for that email, we sent a reset link. The link works for one hour.</span>
                </p>
              )}

              {error && (
                <p
                  id="login-error"
                  role="alert"
                  className="flex items-start gap-2 mb-4 text-sm font-semibold text-red-700 dark:text-red-400"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">error</span>
                  <span>{error}</span>
                </p>
              )}

              <button
                id="forgot-submit"
                type="submit"
                disabled={busy || !email.trim()}
                className="w-full h-12 rounded-lg text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50 mb-3"
                style={{ backgroundColor: ACCENT }}
              >
                {busy ? 'Sending...' : 'Send reset link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setForgotSubmitted(false);
                  setError('');
                }}
                className="w-full h-11 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Back to sign in
              </button>
            </>
          ) : (
            <>
          <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
            Email
          </label>
          <div className="relative mb-4">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: 20 }} aria-hidden="true">mail</span>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
            />
          </div>

          <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
            Password
          </label>
          <div className="relative mb-1.5">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: 20 }} aria-hidden="true">lock</span>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
            />
          </div>

          <div className="flex justify-end mb-4">
            <button
              id="forgot-password-link"
              type="button"
              onClick={() => {
                setAuthMode('forgot');
                setForgotSubmitted(false);
                setError('');
              }}
              className="text-sm font-semibold text-[#0077b6] hover:underline"
            >
              Forgot password?
            </button>
          </div>

          {error && (
            <p
              id="login-error"
              role="alert"
              className="flex items-start gap-2 mb-4 text-sm font-semibold text-red-700 dark:text-red-400"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">error</span>
              <span>{error}</span>
            </p>
          )}

          <button
            id="login-submit"
            type="submit"
            disabled={busy || !email || !password}
            className="w-full h-12 rounded-lg text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            style={{ backgroundColor: ACCENT }}
           aria-label="Sign in">
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">login</span>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
            </>
          )}
          <button
            id="browse-public-button"
            type="button"
            onClick={() => {
              setShowLogin(false);
              onBrowsePublic?.();
            }}
            className="mt-3 w-full h-11 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Browse public inventory
          </button>
        </form>
      </main>
    );
  }

  if (!token && publicView) {
    if (hidePublicBar) {
      return <>{children}</>;
    }
    return (
      <>
        <div
          id="public-bar"
          className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
        >
          <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-200">
            <span className="material-symbols-outlined" style={{ color: ACCENT, fontSize: 20 }} aria-hidden="true">visibility</span>
            <span className="truncate">Viewing public inventory</span>
          </span>
          <button
            id="public-sign-in-button"
            type="button"
            onClick={() => setShowLogin(true)}
            className="flex items-center gap-1 h-10 px-3 rounded-lg font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 shrink-0"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">login</span>
            Sign in
          </button>
        </div>
        {children}
      </>
    );
  }

  const user = apiClient.getUser();
  return (
    <>
      <div
        id="auth-bar"
        className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
      >
        <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-200">
          <span className="material-symbols-outlined" style={{ color: ACCENT, fontSize: 20 }} aria-hidden="true">account_circle</span>
          <span id="auth-user-email" className="truncate">{user?.email || 'Signed in'}</span>
        </span>
        <button
          id="logout-button"
          type="button"
          onClick={logout}
          className="flex items-center gap-1 h-10 px-3 rounded-lg font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 shrink-0"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">logout</span>
          Log out
        </button>
      </div>
      {children}
    </>
  );
};

export default AuthGate;
