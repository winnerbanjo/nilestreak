import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cookies, FLOW_COOKIE, requireOAuthConfig, SESSION_COOKIE, setCookie, clearCookie, signSession } from './_shared.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').end();
  if (!requireOAuthConfig(res)) return;
  const query = req.query as Record<string, string | string[] | undefined>;
  const code = typeof query.code === 'string' ? query.code : '';
  const state = typeof query.state === 'string' ? query.state : '';
  const [expectedState, verifier] = (cookies(req)[FLOW_COOKIE] ?? '').split('.');
  clearCookie(res, FLOW_COOKIE);
  if (!code || !state || !expectedState || state !== expectedState || !verifier) return res.status(400).send('Sign-in could not be verified. Please try again.');
  try {
    const tokenResponse = await fetch('https://api.vercel.com/login/oauth/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: process.env.VERCEL_APP_CLIENT_ID!, client_secret: process.env.VERCEL_APP_CLIENT_SECRET!, redirect_uri: process.env.VERCEL_APP_REDIRECT_URI!, code_verifier: verifier }),
    });
    if (!tokenResponse.ok) throw new Error(`Token exchange failed (${tokenResponse.status})`);
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) throw new Error('No access token');
    const profileResponse = await fetch('https://api.vercel.com/login/oauth/userinfo', { headers: { authorization: `Bearer ${token.access_token}`, accept: 'application/json' } });
    if (!profileResponse.ok) throw new Error(`Profile lookup failed (${profileResponse.status})`);
    const profile = await profileResponse.json() as { sub?: string; name?: string; email?: string; picture?: string };
    if (!profile.sub) throw new Error('No user identifier');
    setCookie(res, SESSION_COOKIE, await signSession({ sub: profile.sub, name: profile.name, email: profile.email, picture: profile.picture }), 60 * 60 * 24 * 14);
    return res.redirect(302, '/');
  } catch (error) {
    console.error('Vercel sign-in failed', error);
    return res.status(401).send('Sign-in failed. Please return to Nile and try again.');
  }
}
