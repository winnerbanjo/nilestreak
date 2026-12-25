import { SignJWT, jwtVerify } from 'jose';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const SESSION_COOKIE = 'nile_session';
const FLOW_COOKIE = 'nile_oauth_flow';
const encoder = new TextEncoder();
const secret = () => process.env.VERCEL_APP_CLIENT_SECRET;
export type NileUser = { sub: string; name?: string; email?: string; picture?: string };
export function cookieOptions(maxAge: number) {
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}
export function setCookie(res: VercelResponse, name: string, value: string, maxAge: number) {
  const previous = res.getHeader('Set-Cookie');
  const values = previous ? (Array.isArray(previous) ? previous : [String(previous)]) : [];
  res.setHeader('Set-Cookie', [...values, `${name}=${encodeURIComponent(value)}; ${cookieOptions(maxAge)}`]);
}
export function clearCookie(res: VercelResponse, name: string) { setCookie(res, name, '', 0); }
export function cookies(req: VercelRequest): Record<string, string> {
  return Object.fromEntries((req.headers.cookie ?? '').split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=');
    try { return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))]; } catch { return ['', '']; }
  }));
}
export function requireOAuthConfig(res: VercelResponse) {
  if (!process.env.VERCEL_APP_CLIENT_ID || !secret() || !process.env.VERCEL_APP_REDIRECT_URI) {
    res.status(503).json({ error: 'Sign-in is not configured yet.' });
    return false;
  }
  return true;
}
export async function signSession(user: NileUser) {
  if (!secret()) throw new Error('Missing OAuth secret');
  return new SignJWT({ name: user.name, email: user.email, picture: user.picture })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(user.sub).setIssuedAt().setExpirationTime('14d').sign(encoder.encode(secret()));
}
export async function readSession(req: VercelRequest): Promise<NileUser | null> {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token || !secret()) return null;
  try {
    const { payload } = await jwtVerify(token, encoder.encode(secret()), { algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    return { sub: payload.sub, name: typeof payload.name === 'string' ? payload.name : undefined, email: typeof payload.email === 'string' ? payload.email : undefined, picture: typeof payload.picture === 'string' ? payload.picture : undefined };
  } catch { return null; }
}
export { FLOW_COOKIE, SESSION_COOKIE };
