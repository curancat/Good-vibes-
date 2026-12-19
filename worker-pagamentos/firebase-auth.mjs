/** Verificação criptográfica de Firebase ID tokens, não aceita custom tokens. */
export class SessaoInvalida extends Error {
  constructor() { super('Sessão inválida'); this.name='SessaoInvalida'; }
}
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_TOKEN_LENGTH = 16384;
const CLOCK_SKEW = 60;
let cachedKeys = null;
let validUntil = 0;

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new SessaoInvalida();
  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
function parsePart(part) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decodeBase64Url(part)));
}

async function getKeys(fetcher, now, force = false) {
  if (!force && cachedKeys && now < validUntil) return cachedKeys;
  const response = await fetcher(JWKS_URL, { redirect: 'error', headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error('Chaves Firebase indisponíveis');
  const body = await response.json();
  if (!Array.isArray(body.keys) || !body.keys.length) throw new Error('Chaves Firebase inválidas');
  const match = /(?:^|,)\s*max-age=(\d+)/i.exec(response.headers.get('cache-control') || '');
  const maxAge = match ? Math.min(Number(match[1]), 21600) : 300;
  cachedKeys = body.keys;
  validUntil = now + maxAge;
  return cachedKeys;
}

export async function verifyFirebaseIdToken(token, projectId, { fetcher = fetch, now = Math.floor(Date.now()/1000) } = {}) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH || !/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId || '')) throw new SessaoInvalida();
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some(p => !p)) throw new SessaoInvalida();
  let header, claims, signature;
  try { header = parsePart(parts[0]); claims = parsePart(parts[1]); signature = decodeBase64Url(parts[2]); } catch { throw new SessaoInvalida(); }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid || !claims ||
      claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      !Number.isInteger(claims.iat) || claims.iat > now + CLOCK_SKEW ||
      !Number.isInteger(claims.auth_time) || claims.auth_time > now + CLOCK_SKEW) throw new SessaoInvalida();
  let keys = await getKeys(fetcher, now);
  let jwk = keys.find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256'));
  if (!jwk) {
    keys = await getKeys(fetcher, now, true);
    jwk = keys.find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256'));
  }
  if (!jwk) throw new SessaoInvalida();
  const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!valid) throw new SessaoInvalida();
  return { uid: claims.sub, authTime: claims.auth_time };
}
