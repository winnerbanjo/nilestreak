import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash } from 'node:crypto';
import { readSession } from './_shared.js';
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').end();
  if (!process.env.VERCEL_APP_CLIENT_ID || !process.env.VERCEL_APP_CLIENT_SECRET || !process.env.VERCEL_APP_REDIRECT_URI) return res.status(503).json({ configured: false, user: null });
  const user = await readSession(req);
  return res.status(200).json({ configured: true, user: user ? { name: user.name, email: user.email, storageKey: createHash('sha256').update(user.sub).digest('hex').slice(0, 32) } : null });
}
