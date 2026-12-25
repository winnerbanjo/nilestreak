import { get, put } from '@vercel/blob';
import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readSession } from './auth/_shared.js';
const MAX_BYTES = 1_000_000;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const user = await readSession(req);
  if (!user) return res.status(401).json({ error: 'Sign in to sync your private data.' });
  // Hash the provider subject so it cannot influence a Blob pathname.
  const PATH = `nile/users/${createHash('sha256').update(user.sub).digest('hex')}/state.json`;

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host && new URL(origin).host !== host) return res.status(403).json({ error: 'Cross-origin requests are not allowed.' });

  if (req.method === 'GET') {
    try {
      const blob = await get(PATH, { access: 'private', useCache: false });
      if (!blob || blob.statusCode !== 200 || !blob.stream) return res.status(200).json({ state: null });
      const state = await new Response(blob.stream).json();
      return res.status(200).json({ state });
    } catch (error) {
      console.error('Could not read synced sales state', error);
      return res.status(503).json({ error: 'Sync storage is temporarily unavailable.' });
    }
  }

  if (req.method === 'PUT') {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) return res.status(413).json({ error: 'Sales backup is too large.' });
    let state: unknown;
    try { state = JSON.parse(raw); } catch { return res.status(400).json({ error: 'Invalid JSON.' }); }
    if (!isSavedState(state)) return res.status(400).json({ error: 'Invalid sales state.' });
    try {
      await put(PATH, JSON.stringify(state), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
      return res.status(200).json({ saved: true });
    } catch (error) {
      console.error('Could not write synced sales state', error);
      return res.status(503).json({ error: 'Sync storage is temporarily unavailable.' });
    }
  }

  res.setHeader('Allow', 'GET, PUT');
  return res.status(405).json({ error: 'Method not allowed.' });
}

function isSavedState(value: unknown): value is { sales: unknown[]; expenses: unknown[]; settings: { startDate: string; targetDate: string } } {
  if (!value || typeof value !== 'object') return false;
  const state = value as Record<string, unknown>;
  if (!Array.isArray(state.sales) || !Array.isArray(state.expenses) || !state.settings || typeof state.settings !== 'object') return false;
  const settings = state.settings as Record<string, unknown>;
  const valid = typeof settings.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(settings.startDate)
    && typeof settings.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(settings.targetDate)
    && state.sales.every(sale => !!sale && typeof sale === 'object' && typeof (sale as Record<string, unknown>).id === 'string' && Number.isFinite((sale as Record<string, unknown>).amount) && typeof (sale as Record<string, unknown>).date === 'string')
    && state.expenses.every(expense => !!expense && typeof expense === 'object' && typeof (expense as Record<string, unknown>).id === 'string' && Number.isSafeInteger((expense as Record<string, unknown>).amountKobo) && Number((expense as Record<string, unknown>).amountKobo) > 0 && typeof (expense as Record<string, unknown>).date === 'string' && typeof (expense as Record<string, unknown>).description === 'string' && typeof (expense as Record<string, unknown>).category === 'string');
  if (!valid) return false;
  const references = [...state.sales, ...state.expenses].map(record => (record as Record<string, unknown>).reference).filter((reference): reference is string => typeof reference === 'string' && !!reference.trim()).map(reference => reference.trim().toLocaleLowerCase());
  return new Set(references).size === references.length;
}
