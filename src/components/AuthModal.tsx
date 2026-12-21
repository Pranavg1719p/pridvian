import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import {
  describeGoogleAuthError,
  isFirebaseClientConfigured,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase';
import type { UserProfile } from '../shared/types';

interface AuthModalProps {
  open: boolean;
  canClose: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile, isNewRegistration?: boolean) => void;
  initialError?: string;
}

export function AuthModal({
  open,
  canClose,
  onClose,
  onAuthenticated,
  initialError,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin-claim'>('login');
  const [hasAdmin, setHasAdmin] = useState(true);
  const [claimEnabled, setClaimEnabled] = useState(false);
  const [setupPasscode, setSetupPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [course, setCourse] = useState('');
  const [year, setYear] = useState('2nd Year');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && initialError) {
      setError(initialError);
      setErrorCode('REDIRECT_AUTH_FAILED');
    }
  }, [open, initialError]);

  useEffect(() => {
    if (!open) return;
    apiFetch<{ hasAdmin: boolean; claimEnabled?: boolean }>('/api/auth/admin-bootstrap-status')
      .then((res) => {
        setHasAdmin(res.hasAdmin);
        setClaimEnabled(Boolean(res.claimEnabled));
      })
      .catch(() => {
        setHasAdmin(true);
        setClaimEnabled(false);
      });
  }, [open]);

  if (!open) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorCode('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'register') {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, college, course, year }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user, true);
      } else {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, setupPasscode }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
      setErrorCode(
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : ''
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setErrorCode('');
    if (!isFirebaseClientConfigured) {
      setError(
        'Google Sign-In is not configured for this deployment yet. Please register / sign in with your email and password.'
      );
      setErrorCode('GOOGLE_NOT_CONFIGURED');
      return;
    }
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await apiFetch<{
        token: string;
        user: UserProfile;
        isNewRegistration?: boolean;
      }>('/api/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ idToken }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, Boolean(res.isNewRegistration));
      onClose();
    } catch (err) {
      const described = describeGoogleAuthError(err);
      if (
        described.code === 'auth/popup-blocked' ||
        described.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        // Popups are blocked in this browser/webview — fall back to a full-page redirect flow.
        try {
          await signInWithGoogleRedirect();
          return;
        } catch {
          // fall through and show the popup error below
        }
      }
      const apiMessage = err instanceof Error ? err.message : '';
      setError(apiMessage && !described.message ? apiMessage : described.message);
      setErrorCode(described.code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#120D0A]/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-3xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] shadow-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg text-[#F8FAFC]">PRIDVIAN Account</h2>
            <p className="text-xs text-[#B8ABA0]">Connect • Collaborate • Grow</p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="p-2 rounded-xl text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-[#2A1F17]/80"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F1F5F9] text-[#140D07] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{busy ? 'Please wait...' : 'Continue with Google'}</span>
          </button>
          {mode === 'login' && (
            <p className="text-[11px] text-[#8C7F75] text-center leading-relaxed -mt-1">
              First time here? Use <span className="text-[#F59E08] font-medium">Register</span> to
              create a free account, or continue with Google.
            </p>
          )}

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[11px] text-[#B8ABA0] uppercase tracking-wider">or</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#140F0C] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setErrorCode('');
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-[#F59E08] text-[#140D07]' : 'text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setErrorCode('');
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-[#F59E08] text-[#140D07]'
                  : 'text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              Register
            </button>
            {!hasAdmin && claimEnabled && (
              <button
                type="button"
                onClick={() => {
                  setMode('admin-claim');
                  setError('');
                  setErrorCode('');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'admin-claim'
                    ? 'bg-[#FF6B00] text-[#140D07]'
                    : 'text-[#F59E08] hover:bg-[#2A1F17]/80'
                }`}
              >
                Admin Setup
              </button>
            )}
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5] space-y-2">
              <p className="leading-relaxed">{error}</p>
              {(errorCode === 'ACCOUNT_NOT_FOUND' ||
                errorCode === 'REDIRECT_AUTH_FAILED' ||
                errorCode === 'USE_GOOGLE_SIGN_IN') &&
                mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                      setErrorCode('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#EF4444]/20 hover:bg-[#EF4444]/30 border border-[#EF4444]/40 text-[11px] font-semibold text-[#FEE2E2] transition-colors"
                  >
                    Create a new account instead
                  </button>
                )}
              {errorCode === 'ACCOUNT_EXISTS' && mode === 'register' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setErrorCode('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#EF4444]/20 hover:bg-[#EF4444]/30 border border-[#EF4444]/40 text-[11px] font-semibold text-[#FEE2E2] transition-colors"
                >
                  Go to Sign In
                </button>
              )}
            </div>
          )}

          <form onSubmit={submit} className="space-y-3">
            {(mode === 'register' || mode === 'admin-claim') && (
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ananya Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'login' ? 1 : mode === 'admin-claim' ? 12 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'login'
                      ? 'Enter your password'
                      : mode === 'admin-claim'
                        ? 'Minimum 12 characters'
                        : 'Minimum 8 characters'
                  }
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#8C7F75] hover:text-[#F8FAFC]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'admin-claim' && (
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Admin Setup Passcode
                </label>
                <input
                  type="password"
                  required
                  value={setupPasscode}
                  onChange={(e) => setSetupPasscode(e.target.value)}
                  placeholder="Matches ADMIN_PASSCODE env var"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                />
              </div>
            )}

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">College</label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="IIT / NIT / COEP"
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Course</label>
                  <input
                    type="text"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder="B.Tech CSE"
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                  >
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                    <option>Postgraduate</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] disabled:opacity-60"
            >
              {mode === 'login' && (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{busy ? 'Signing in...' : 'Sign In'}</span>
                </>
              )}
              {mode === 'register' && (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{busy ? 'Creating account...' : 'Create Student Account'}</span>
                </>
              )}
              {mode === 'admin-claim' && (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{busy ? 'Configuring...' : 'Claim Administrator Account'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
