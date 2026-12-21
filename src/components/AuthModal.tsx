import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { UserProfile } from '../shared/types';

interface AuthModalProps {
  open: boolean;
  canClose: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile, isNewRegistration?: boolean) => void;
}

export function AuthModal({ open, canClose, onClose, onAuthenticated }: AuthModalProps) {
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

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#120D0A]/85 backdrop-blur-md p-3 sm:p-4">
      <div className="min-h-full flex items-center justify-center py-2 sm:py-4">
      <div className="w-full max-w-md rounded-3xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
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

        <div className="p-4 sm:p-6 space-y-4">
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
              {errorCode === 'ACCOUNT_NOT_FOUND' && mode === 'login' && (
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                <div className="sm:col-span-2">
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
    </div>
  );
}
