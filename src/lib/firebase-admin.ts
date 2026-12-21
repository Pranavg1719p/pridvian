import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';

let cachedAuthPromise: Promise<Auth | null> | null = null;

async function resolveFirebaseProjectId(): Promise<string> {
  const envId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    '';
  if (envId.trim()) return envId.trim();

  try {
    const configPath = '../../firebase-applet-config.json';
    const mod = (await import(/* @vite-ignore */ configPath, {
      with: { type: 'json' },
    })) as { default?: { projectId?: string } };
    return mod?.default?.projectId?.trim() || '';
  } catch {
    return '';
  }
}

function getAdminAuth(): Promise<Auth | null> {
  if (!cachedAuthPromise) {
    cachedAuthPromise = resolveFirebaseProjectId()
      .then((projectId) => {
        if (!projectId) return null;
        return getAuth(getApps().length ? getApp() : initializeApp({ projectId }));
      })
      .catch(() => null);
  }
  return cachedAuthPromise;
}

export const adminAuth = {
  async verifyIdToken(token: string): Promise<DecodedIdToken> {
    const authInstance = await getAdminAuth();
    if (!authInstance) {
      throw new Error('Firebase Auth project ID is not configured on the server.');
    }
    return authInstance.verifyIdToken(token);
  },
};
