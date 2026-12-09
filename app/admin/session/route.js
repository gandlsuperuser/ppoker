import { NextResponse } from 'next/server';
import {
  adminAvailable,
  adminCookie,
  authenticate,
  localStorageEnabled,
  newAdminSession,
  sameOrigin,
  sessionSeconds,
} from '../../../lib/admin.mjs';

const attempts = new Map();
const attemptWindow = 10 * 60 * 1000;

function redirect(status) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: status ? `/admin?status=${status}` : '/admin',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  if (!form) return redirect('invalid');

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: !localStorageEnabled(),
    path: '/admin',
  };
  if (form.get('action') === 'logout') {
    const response = redirect();
    response.cookies.set(adminCookie, '', { ...cookieOptions, maxAge: 0 });
    return response;
  }
  if (!adminAvailable()) return redirect('unavailable');

  const client =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ??
    'unknown';
  const now = Date.now();
  for (const [key, attempt] of attempts) {
    if (attempt.until <= now) attempts.delete(key);
  }
  const key =
    attempts.size < 1000 || attempts.has(client) ? client : 'overflow';
  const attempt = attempts.get(key) ?? { count: 0, until: now + attemptWindow };
  if (attempt.count >= 8) return redirect('limited');

  if (!authenticate(form.get('username'), form.get('password'))) {
    attempt.count++;
    attempts.set(key, attempt);
    return redirect('invalid');
  }

  attempts.delete(key);
  const response = redirect();
  response.cookies.set(adminCookie, newAdminSession(), {
    ...cookieOptions,
    maxAge: sessionSeconds,
  });
  return response;
}
