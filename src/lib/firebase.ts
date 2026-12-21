import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';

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

export const signInWithGoogle = () => {
  if (!authInstance) {
    throw new Error('Google Sign-In is not configured for this deployment.');
  }
  return signInWithPopup(authInstance, googleAuthProvider);
};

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
