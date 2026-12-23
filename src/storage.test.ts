import { describe, expect, it } from 'vitest';
import { currentYearDefaults, readSaved, STORE_KEY, writeSaved, type SavedState } from './storage';
class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}
describe('local persistence', () => {
  it('restores settings and sales after a fresh app read', () => {
    const storage = new MemoryStorage();
    const value: SavedState = { settings: { startDate: '2026-03-01', targetDate: '2026-09-30' }, sales: [{ id: 'sale-1', amount: 15000, date: '2026-03-04', plan: 'Growth', reference: 'REF-1', createdAt: '2026-03-04T08:00:00.000Z' }], celebrated: [1000000] };
    writeSaved(storage, value);
    expect(storage.values.has(STORE_KEY)).toBe(true);
    expect(readSaved(storage, currentYearDefaults(2026))).toEqual(value);
  });
  it('uses this year for a fresh challenge and recovers from malformed storage', () => {
    expect(currentYearDefaults(2027)).toEqual({ startDate: '2027-01-01', targetDate: '2027-12-31' });
    const storage = new MemoryStorage(); storage.setItem(STORE_KEY, '{bad json');
    expect(readSaved(storage, currentYearDefaults(2026))).toEqual({ sales: [], settings: currentYearDefaults(2026), celebrated: [] });
  });
});
