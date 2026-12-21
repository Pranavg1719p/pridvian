import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyFirebaseJwtWithCerts } from './firebase-admin.ts';

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createSignedJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject
): string {
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKey);
  return `${h}.${p}.${b64url(sig)}`;
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const certs = { 'test-kid-1': publicPem };
const projectId = 'pridvian-test-proj';
const nowSec = 1_800_000_000;

test('verifies a valid RS256 Firebase ID token', async () => {
  const token = createSignedJwt(
    { alg: 'RS256', kid: 'test-kid-1', typ: 'JWT' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'firebase-uid-123',
      email: 'student@example.edu',
      email_verified: true,
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );
  const decoded = await verifyFirebaseJwtWithCerts(token, projectId, certs, nowSec);
  assert.equal(decoded.uid, 'firebase-uid-123');
  assert.equal(decoded.email, 'student@example.edu');
});

test('rejects expired, wrong-aud, wrong-iss, alg=none, and forged Firebase tokens', async () => {
  const expired = createSignedJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: 'u1', iat: nowSec - 4000, exp: nowSec - 1 },
    privateKey
  );
  await assert.rejects(() => verifyFirebaseJwtWithCerts(expired, projectId, certs, nowSec), /expired/i);

  const wrongAud = createSignedJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { aud: 'other-proj', iss: `https://securetoken.google.com/${projectId}`, sub: 'u1', iat: nowSec - 10, exp: nowSec + 300 },
    privateKey
  );
  await assert.rejects(() => verifyFirebaseJwtWithCerts(wrongAud, projectId, certs, nowSec), /audience/i);

  const wrongIss = createSignedJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { aud: projectId, iss: 'https://evil.example.com', sub: 'u1', iat: nowSec - 10, exp: nowSec + 300 },
    privateKey
  );
  await assert.rejects(() => verifyFirebaseJwtWithCerts(wrongIss, projectId, certs, nowSec), /issuer/i);

  const algNone = `${b64url(JSON.stringify({ alg: 'none', kid: 'test-kid-1' }))}.${b64url(
    JSON.stringify({ aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: 'u1', iat: nowSec, exp: nowSec + 300 })
  )}.sig`;
  await assert.rejects(() => verifyFirebaseJwtWithCerts(algNone, projectId, certs, nowSec), /algorithm/i);

  const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  const forged = createSignedJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: 'u1', iat: nowSec - 10, exp: nowSec + 300 },
    otherKey
  );
  await assert.rejects(() => verifyFirebaseJwtWithCerts(forged, projectId, certs, nowSec), /signature/i);
});
