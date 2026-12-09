import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

export const adminCookie = 'river_lab_admin';
export const sessionSeconds = 8 * 60 * 60;
export const localStorageEnabled = () =>
  process.env.NODE_ENV === 'development' || process.env.PPOKER_LOCAL_DB === '1';

const localSecret = randomBytes(32).toString('hex');
const hash = (value) => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(hash(a), hash(b));

function config() {
  const password =
    process.env.PPOKER_ADMIN_PASSWORD ?? (localStorageEnabled() ? '8888' : '');
  const secret =
    process.env.PPOKER_ADMIN_SECRET ??
    (localStorageEnabled() ? localSecret : '');
  return password && secret.length >= 32 ? { password, secret } : null;
}

export const adminAvailable = () => !!config();

export function authenticate(username, password) {
  const settings = config();
  if (!settings || typeof username !== 'string' || typeof password !== 'string')
    return false;
  const passwordMatches = equal(password, settings.password);
  return passwordMatches && equal(username, 'admin');
}

function sign(expiry, settings) {
  return createHmac('sha256', settings.secret)
    .update(`admin:${expiry}:${settings.password}`)
    .digest('base64url');
}

export function newAdminSession() {
  const settings = config();
  const expiry = Math.floor(Date.now() / 1000) + sessionSeconds;
  return `${expiry}.${sign(expiry, settings)}`;
}

export function validAdminSession(token) {
  const settings = config();
  if (!token || !settings) return false;
  const [expiry, signature, extra] = token.split('.');
  return (
    !extra &&
    !!signature &&
    /^\d{10}$/.test(expiry) &&
    Number(expiry) > Date.now() / 1000 &&
    equal(signature, sign(expiry, settings))
  );
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return (
      new URL(origin).host ===
      (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
    );
  } catch {
    return false;
  }
}
