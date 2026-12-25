import type { Sale, Settings } from './calculations';
import type { Expense } from './finance';
export const STORE_KEY = 'nile-road-to-10m-v1';
export type SavedState = {
  sales: Sale[];
  expenses: Expense[];
  settings: Settings;
  monthlyExpenseBudgetKobo?: number;
  customCategories?: string[];
  celebrated?: number[];
  deletedIds?: string[];
  deletedExpenseIds?: string[];
  updatedAt?: string;
  settingsUpdatedAt?: string;
};
export const currentYearDefaults = (year: number): Settings => ({ startDate: `${year}-01-01`, targetDate: `${year}-12-31` });
export function readSaved(storage: Pick<Storage, 'getItem'>, fallback: Settings, key = STORE_KEY): SavedState {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { sales: [], expenses: [], settings: fallback, celebrated: [], deletedIds: [], deletedExpenseIds: [], customCategories: [] };
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return { sales: Array.isArray(parsed.sales) ? parsed.sales.map(sale => ({ ...sale, amountKobo: sale.amountKobo ?? Math.round(sale.amount * 100), incomeType: sale.incomeType ?? 'sales', classification: sale.classification ?? 'business' })) : [], expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [], settings: parsed.settings ?? fallback, monthlyExpenseBudgetKobo: parsed.monthlyExpenseBudgetKobo ?? 0, customCategories: parsed.customCategories ?? [], celebrated: parsed.celebrated ?? [], deletedIds: parsed.deletedIds ?? [], deletedExpenseIds: parsed.deletedExpenseIds ?? [], updatedAt: parsed.updatedAt, settingsUpdatedAt: parsed.settingsUpdatedAt };
  } catch { return { sales: [], expenses: [], settings: fallback, monthlyExpenseBudgetKobo: 0, customCategories: [], celebrated: [], deletedIds: [], deletedExpenseIds: [] }; }
}
export function writeSaved(storage: Pick<Storage, 'setItem'>, value: SavedState, key = STORE_KEY): void {
  storage.setItem(key, JSON.stringify(value));
}

const timestamp = (sale: Sale & { updatedAt?: string }) => sale.updatedAt ?? sale.createdAt;
export function mergeSaved(a: SavedState, b: SavedState): SavedState {
  const deletedIds = [...new Set([...(a.deletedIds ?? []), ...(b.deletedIds ?? [])])];
  const deletedExpenseIds = [...new Set([...(a.deletedExpenseIds ?? []), ...(b.deletedExpenseIds ?? [])])];
  const mergeById = <T extends { id: string; createdAt: string; updatedAt?: string }>(left: T[], right: T[]) => {
    const values = new Map<string, T>();
    for (const value of [...left, ...right]) {
      const previous = values.get(value.id);
      if (!previous || (value.updatedAt ?? value.createdAt) >= (previous.updatedAt ?? previous.createdAt)) values.set(value.id, value);
    }
    return [...values.values()];
  };
  const sales = mergeById(a.sales, b.sales).filter(sale => !deletedIds.includes(sale.id));
  const expenses = mergeById(a.expenses ?? [], b.expenses ?? []).filter(expense => !deletedExpenseIds.includes(expense.id));
  const aSettingsAt = a.settingsUpdatedAt ?? '';
  const bSettingsAt = b.settingsUpdatedAt ?? '';
  const settings = bSettingsAt >= aSettingsAt ? b.settings : a.settings;
  const uniqueByReference = <T extends { reference?: string; updatedAt?: string; createdAt: string }>(items: T[]) => {
    const owners = new Set<string>();
    return [...items].sort((left,right)=>(right.updatedAt ?? right.createdAt).localeCompare(left.updatedAt ?? left.createdAt)).filter(item => {
      const key = item.reference?.trim().toLowerCase();
      if (!key) return true;
      if (owners.has(key)) return false;
      owners.add(key);
      return true;
    });
  };
  const combinedRecords = uniqueByReference([...sales, ...expenses].sort((left,right)=>(right.updatedAt ?? right.createdAt).localeCompare(left.updatedAt ?? left.createdAt)));
  const survivingIds = new Set(combinedRecords.map(item => item.id));
  const mergedSales = sales.filter(item => survivingIds.has(item.id));
  const mergedExpenses = expenses.filter(item => survivingIds.has(item.id));
  const budgetSource = (b.settingsUpdatedAt ?? '') >= (a.settingsUpdatedAt ?? '') ? b : a;
  return {
    sales: mergedSales,
    expenses: mergedExpenses,
    settings,
    monthlyExpenseBudgetKobo: budgetSource.monthlyExpenseBudgetKobo ?? 0,
    customCategories: [...new Set([...(a.customCategories ?? []), ...(b.customCategories ?? [])])],
    celebrated: [...new Set([...(a.celebrated ?? []), ...(b.celebrated ?? [])])],
    deletedIds,
    deletedExpenseIds,
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop(),
    settingsUpdatedAt: aSettingsAt >= bSettingsAt ? a.settingsUpdatedAt : b.settingsUpdatedAt,
  };
}
