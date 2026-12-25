import { describe, expect, it } from 'vitest';
import { currentYearDefaults, mergeSaved, readSaved, STORE_KEY, writeSaved, type SavedState } from './storage';
class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}
describe('local persistence', () => {
  it('restores settings and sales after a fresh app read', () => {
    const storage = new MemoryStorage();
    const value: SavedState = { expenses: [], monthlyExpenseBudgetKobo: 0, customCategories: [], deletedIds: [], deletedExpenseIds: [], settings: { startDate: '2026-03-01', targetDate: '2026-09-30' }, sales: [{ id: 'sale-1', amount: 15000, amountKobo: 1_500_000, incomeType: 'sales', classification: 'business', date: '2026-03-04', plan: 'Growth', reference: 'REF-1', createdAt: '2026-03-04T08:00:00.000Z' }], celebrated: [1000000], updatedAt: undefined, settingsUpdatedAt: undefined };
    writeSaved(storage, value);
    expect(storage.values.has(STORE_KEY)).toBe(true);
    expect(readSaved(storage, currentYearDefaults(2026))).toEqual(value);
  });
  it('uses this year for a fresh challenge and recovers from malformed storage', () => {
    expect(currentYearDefaults(2027)).toEqual({ startDate: '2027-01-01', targetDate: '2027-12-31' });
    const storage = new MemoryStorage(); storage.setItem(STORE_KEY, '{bad json');
    expect(readSaved(storage, currentYearDefaults(2026))).toEqual({ sales: [], expenses: [], settings: currentYearDefaults(2026), monthlyExpenseBudgetKobo: 0, customCategories: [], celebrated: [], deletedIds: [], deletedExpenseIds: [] });
  });
});

describe('cross-device merge', () => {
  it('combines sales and keeps the newer version of an edited sale', () => {
    const older = { id: 'a', amount: 100, date: '2026-01-01', plan: 'Starter' as const, createdAt: '2026-01-01T00:00:00.000Z' };
    const newer = { ...older, amount: 200, updatedAt: '2026-01-02T00:00:00.000Z' };
    const result = mergeSaved({ sales: [older], expenses: [], settings: currentYearDefaults(2026) }, { sales: [newer, { ...older, id: 'b' }], expenses: [], settings: currentYearDefaults(2026) });
    expect(result.sales.map(s => s.id).sort()).toEqual(['a', 'b']);
    expect(result.sales.find(s => s.id === 'a')?.amount).toBe(200);
  });
  it('keeps one newest sale when two devices enter the same reference', () => {
    const base = { date: '2026-01-01', plan: 'Starter' as const, createdAt: '2026-01-01T00:00:00.000Z', reference: ' ref-1 ' };
    const result = mergeSaved({ sales: [{ ...base, id: 'a', amount: 100 }], expenses: [], settings: currentYearDefaults(2026) }, { sales: [{ ...base, id: 'b', amount: 200, updatedAt: '2026-01-02T00:00:00.000Z', reference: 'REF-1' }], expenses: [], settings: currentYearDefaults(2026) });
    expect(result.sales).toHaveLength(1);
    expect(result.sales[0].amount).toBe(200);
  });
  it('propagates deletions and keeps the newer challenge dates', () => {
    const settings = currentYearDefaults(2026);
    const result = mergeSaved({ sales: [{ id: 'deleted', amount: 1, date: '2026-01-01', plan: 'Starter', createdAt: '2026-01-01T00:00:00.000Z' }], expenses: [], settings, deletedIds: ['deleted'], settingsUpdatedAt: '2026-01-01T00:00:00.000Z' }, { sales: [], expenses: [], settings: { startDate: '2026-02-01', targetDate: '2026-11-30' }, settingsUpdatedAt: '2026-02-01T00:00:00.000Z' });
    expect(result.sales).toEqual([]);
    expect(result.settings.startDate).toBe('2026-02-01');
    expect(result.deletedIds).toContain('deleted');
  });
});
