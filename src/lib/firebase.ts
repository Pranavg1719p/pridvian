import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
} from 'firebase/auth';

const localConfigModules = import.meta.glob<{ default: FirebaseOptions }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const localConfig = Object.values(localConfigModules)[0]?.default;

const envConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || localConfig?.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || localConfig?.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || localConfig?.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || localConfig?.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || localConfig?.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || localConfig?.appId || '',
};

export const isFirebaseClientConfigured = Boolean(envConfig.apiKey && envConfig.projectId);

let authInstance: Auth | null = null;
if (isFirebaseClientConfigured) {
  const app = getApps().length ? getApp() : initializeApp(envConfig);
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = () => {
  if (!authInstance) {
    throw new Error('Google Sign-In is not configured for this deployment.');
  }
  return signInWithPopup(authInstance, googleAuthProvider);
};

export const signInWithGoogleRedirect = () => {
  if (!authInstance) {
    throw new Error('Google Sign-In is not configured for this deployment.');
  }
  return signInWithRedirect(authInstance, googleAuthProvider);
};

/**
 * Completes a Google redirect sign-in (fallback when popups are blocked or on mobile browsers).
 * Returns a Firebase ID token that can be exchanged with /api/auth/google, or null if we did not
 * return from a Google redirect flow.
 */
export async function getGoogleRedirectIdToken(): Promise<string | null> {
  if (!authInstance) return null;
  try {
    const result = await getRedirectResult(authInstance);
    if (!result?.user) return null;
    return await result.user.getIdToken();
  } catch (err) {
    throw err;
  }
}

export const logOut = () => (authInstance ? signOut(authInstance) : Promise.resolve());

export async function getFreshFirebaseToken(): Promise<string | null> {
  if (!authInstance) return null;
  await authInstance.authStateReady();
  const current = authInstance.currentUser;
  if (!current) return null;
  try {
    return await current.getIdToken();
  } catch {
    return null;
  }
}

function firebaseErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

/**
 * Turns raw Firebase Auth error codes into clear, actionable messages for students.
 */
export function describeGoogleAuthError(error: unknown): { message: string; code: string } {
  const code = firebaseErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          'Google Sign-In is not authorised for this website domain yet (Firebase: auth/unauthorized-domain). Please register / sign in with your email and password — it works instantly. An admin needs to add this domain to Firebase Authentication → Settings → Authorized domains to enable Google Sign-In.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
      };
    case 'auth/cancelled-popup-request':
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google sign-in was cancelled. Click “Continue with Google” and finish choosing your account.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Google Sign-In is disabled for this app. Please use email and password sign-in, or contact an admin.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Could not reach Google Sign-In. Check your internet connection and try again.',
      };
    case 'auth/configuration-not-found':
    case 'auth/internal-error':
      return {
        code,
        message:
          'Google Sign-In is misconfigured on the server. Please sign in with email and password instead.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'An account already exists with this email using a different sign-in method. Try signing in with email and password.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many Google sign-in attempts. Please wait a minute and try again.',
      };
    default:
      return {
        code: code || 'google-auth-error',
        message:
          rawMessage ||
          'Google sign-in failed. Please try again, or use email and password sign-in.',
      };
  }
}
