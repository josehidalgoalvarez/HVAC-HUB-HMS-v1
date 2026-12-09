import React, { useEffect, useState } from 'react';
import { apiClient } from '../../src/api/client';

interface ResetPasswordViewProps {
  onBackToSignIn: () => void;
  onRequestNewLink: () => void;
}

const ACCENT = '#0077b6';

export const ResetPasswordView: React.FC<ResetPasswordViewProps> = ({
  onBackToSignIn,
  onRequestNewLink,
}) => {
  const [token] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token')?.trim() || '';
  });
  const [status, setStatus] = useState<'checking' | 'valid' | 'invalid' | 'done'>(() =>
    token ? 'checking' : 'invalid'
  );
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      return;
    }
    let cancelled = false;
    apiClient
      .validateResetToken(token)
      .then((res) => {
        if (cancelled) return;
        setStatus(res?.valid ? 'valid' : 'invalid');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('invalid');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.resetPassword(token, password, passwordConfirm);
      setPassword('');
      setPasswordConfirm('');
      setStatus('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center gap-3 mb-5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: ACCENT }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 24 }} aria-hidden="true">
              lock_reset
            </span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
              HVACHome
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Reset your password
            </p>
          </div>
        </div>

        {status === 'checking' && (
          <p className="text-sm text-slate-600 dark:text-slate-300 py-4">
            Checking your reset link...
          </p>
        )}

        {status === 'invalid' && (
          <div className="space-y-4">
            <p
              role="alert"
              className="flex items-start gap-2 text-sm font-semibold text-red-700 dark:text-red-400"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">
                error
              </span>
              <span>This reset link is no longer valid. Request a new one.</span>
            </p>
            <button
              type="button"
              onClick={onRequestNewLink}
              className="w-full h-12 rounded-lg text-white font-bold flex items-center justify-center gap-2"
              style={{ backgroundColor: ACCENT }}
            >
              Request a new link
            </button>
            <button
              type="button"
              onClick={onBackToSignIn}
              className="w-full h-11 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Back to sign in
            </button>
          </div>
        )}

        {status === 'done' && (
          <div className="space-y-4">
            <p className="flex items-start gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">
                check_circle
              </span>
              <span>Your password has been updated. Sign in with your new password.</span>
            </p>
            <button
              type="button"
              onClick={onBackToSignIn}
              className="w-full h-12 rounded-lg text-white font-bold flex items-center justify-center gap-2"
              style={{ backgroundColor: ACCENT }}
            >
              Back to sign in
            </button>
          </div>
        )}

        {status === 'valid' && (
          <form id="reset-password-form" onSubmit={handleSubmit}>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Choose a new password with at least 8 characters.
            </p>

            <label
              htmlFor="reset-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              New password
            </label>
            <div className="relative mb-3">
              <span
                className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                style={{ fontSize: 20 }}
                aria-hidden="true"
              >
                lock
              </span>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-12 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
              />
            </div>

            <label
              htmlFor="reset-password-confirm"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Confirm password
            </label>
            <div className="relative mb-4">
              <span
                className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                style={{ fontSize: 20 }}
                aria-hidden="true"
              >
                lock
              </span>
              <input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                className="w-full h-12 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
              />
            </div>

            {error && (
              <p
                id="reset-error"
                role="alert"
                className="flex items-start gap-2 mb-4 text-sm font-semibold text-red-700 dark:text-red-400"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">
                  error
                </span>
                <span>{error}</span>
              </p>
            )}

            <button
              id="reset-submit"
              type="submit"
              disabled={busy || !password || !passwordConfirm}
              className="w-full h-12 rounded-lg text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: ACCENT }}
            >
              {busy ? 'Updating...' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordView;
