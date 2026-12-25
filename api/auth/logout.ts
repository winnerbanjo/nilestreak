import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearCookie, SESSION_COOKIE } from './_shared.js';
export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).setHeader('Allow', 'POST').end();
  clearCookie(res, SESSION_COOKIE);
  return res.status(200).json({ signedOut: true });
}
