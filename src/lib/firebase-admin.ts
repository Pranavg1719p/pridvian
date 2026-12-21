import crypto from 'node:crypto';

export interface DecodedIdToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { keys: Record<string, string>; expiresAtMs: number; fetchedAtMs: number } | null =
  null;
let cachedProjectId: string | null = null;

async function resolveFirebaseProjectId(): Promise<string> {
  const envId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    '';
  if (envId.trim()) return envId.trim();

  if (cachedProjectId !== null) return cachedProjectId;

  try {
    const configPath = '../../firebase-applet-config.json';
    const mod = (await import(/* @vite-ignore */ configPath, {
      with: { type: 'json' },
    })) as { default?: { projectId?: string } };
    cachedProjectId = mod?.default?.projectId?.trim() || '';
    return cachedProjectId;
  } catch {
    cachedProjectId = '';
    return '';
  }
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const parsed = match ? Number(match[1]) : 3600;
  if (!Number.isFinite(parsed) || parsed <= 0) return 3600;
  return Math.min(parsed, 86_400);
}

async function fetchGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCerts.expiresAtMs) {
    return cachedCerts.keys;
  }
  if (forceRefresh && cachedCerts && now - cachedCerts.fetchedAtMs < 60_000) {
    return cachedCerts.keys;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google signing certificates (${res.status}).`);
  }
  const keys = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedCerts = {
    keys,
    fetchedAtMs: now,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return keys;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64');
}

export async function verifyFirebaseJwtWithCerts(
  token: string,
  expectedProjectId: string,
  certs: Record<string, string>,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<DecodedIdToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) {
    throw new Error('Malformed Firebase ID token segments.');
  }

  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerB64);
  if (header.alg !== 'RS256') {
    throw new Error('Invalid token signing algorithm.');
  }
  if (typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Missing token key ID (kid).');
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    const err = new Error('Unknown token signing key ID.');
    (err as Error & { code?: string }).code = 'UNKNOWN_KID';
    throw err;
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64UrlBuffer(signatureB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature.');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;

  if (payload.aud !== expectedProjectId) {
    throw new Error('Invalid token audience.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Invalid token issuer.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token issued-at time is invalid.');
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 300)
  ) {
    throw new Error('Token auth_time is invalid.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Invalid token subject.');
  }

  return {
    ...(payload as DecodedIdToken),
    uid: payload.sub,
  };
}

/**
 * Pure Node.js crypto verifier for Firebase ID tokens (RS256 against Google public X.509 certs).
 * Avoids firebase-admin's jwks-rsa -> jose ERR_REQUIRE_ESM crash on Vercel Node.js runtimes.
 */
export const adminAuth = {
  async verifyIdToken(token: string): Promise<DecodedIdToken> {
    const projectId = await resolveFirebaseProjectId();
    if (!projectId) {
      throw new Error('Firebase Auth project ID is not configured on the server.');
    }

    const certs = await fetchGoogleCerts(false);
    try {
      return await verifyFirebaseJwtWithCerts(token, projectId, certs);
    } catch (err) {
      if ((err as { code?: string })?.code === 'UNKNOWN_KID') {
        const refreshed = await fetchGoogleCerts(true);
        return await verifyFirebaseJwtWithCerts(token, projectId, refreshed);
      }
      throw err;
    }
  },
};
