import type { Sale, Settings } from './calculations';
export const STORE_KEY = 'nile-road-to-10m-v1';
export type SavedState = { sales: Sale[]; settings: Settings; celebrated?: number[] };
export const currentYearDefaults = (year: number): Settings => ({ startDate: `${year}-01-01`, targetDate: `${year}-12-31` });
export function readSaved(storage: Pick<Storage, 'getItem'>, fallback: Settings): SavedState {
  try {
    const raw = storage.getItem(STORE_KEY);
    if (!raw) return { sales: [], settings: fallback, celebrated: [] };
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return { sales: Array.isArray(parsed.sales) ? parsed.sales : [], settings: parsed.settings ?? fallback, celebrated: parsed.celebrated ?? [] };
  } catch { return { sales: [], settings: fallback, celebrated: [] }; }
}
export function writeSaved(storage: Pick<Storage, 'setItem'>, value: SavedState): void {
  storage.setItem(STORE_KEY, JSON.stringify(value));
}
