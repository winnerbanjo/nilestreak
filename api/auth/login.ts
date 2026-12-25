import { createHash, randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FLOW_COOKIE, requireOAuthConfig, setCookie } from './_shared.js';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').end();
  if (!requireOAuthConfig(res)) return;
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  setCookie(res, FLOW_COOKIE, `${state}.${verifier}`, 600);
  const url = new URL('https://vercel.com/oauth/authorize');
  url.searchParams.set('client_id', process.env.VERCEL_APP_CLIENT_ID!);
  url.searchParams.set('redirect_uri', process.env.VERCEL_APP_REDIRECT_URI!);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid');
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return res.redirect(302, url.toString());
}
