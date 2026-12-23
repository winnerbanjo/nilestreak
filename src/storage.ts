import type { Sale, Settings } from './calculations';
export const STORE_KEY = 'nile-road-to-10m-v1';
export type SavedState = {
  sales: Sale[];
  settings: Settings;
  celebrated?: number[];
  deletedIds?: string[];
  updatedAt?: string;
  settingsUpdatedAt?: string;
};
export const currentYearDefaults = (year: number): Settings => ({ startDate: `${year}-01-01`, targetDate: `${year}-12-31` });
export function readSaved(storage: Pick<Storage, 'getItem'>, fallback: Settings): SavedState {
  try {
    const raw = storage.getItem(STORE_KEY);
    if (!raw) return { sales: [], settings: fallback, celebrated: [], deletedIds: [] };
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return { sales: Array.isArray(parsed.sales) ? parsed.sales : [], settings: parsed.settings ?? fallback, celebrated: parsed.celebrated ?? [], deletedIds: parsed.deletedIds ?? [], updatedAt: parsed.updatedAt, settingsUpdatedAt: parsed.settingsUpdatedAt };
  } catch { return { sales: [], settings: fallback, celebrated: [], deletedIds: [] }; }
}
export function writeSaved(storage: Pick<Storage, 'setItem'>, value: SavedState): void {
  storage.setItem(STORE_KEY, JSON.stringify(value));
}

const timestamp = (sale: Sale & { updatedAt?: string }) => sale.updatedAt ?? sale.createdAt;
export function mergeSaved(a: SavedState, b: SavedState): SavedState {
  const deletedIds = [...new Set([...(a.deletedIds ?? []), ...(b.deletedIds ?? [])])];
  const mergedSales = new Map<string, Sale>();
  for (const sale of [...a.sales, ...b.sales]) {
    const current = mergedSales.get(sale.id);
    if (!current || timestamp(sale as Sale & { updatedAt?: string }) >= timestamp(current as Sale & { updatedAt?: string })) mergedSales.set(sale.id, sale);
  }
  const aSettingsAt = a.settingsUpdatedAt ?? '';
  const bSettingsAt = b.settingsUpdatedAt ?? '';
  const settings = bSettingsAt >= aSettingsAt ? b.settings : a.settings;
  const referenceOwners = new Set<string>();
  const sales = [...mergedSales.values()]
    .filter(sale => !deletedIds.includes(sale.id))
    .sort((left, right) => timestamp(right as Sale & { updatedAt?: string }).localeCompare(timestamp(left as Sale & { updatedAt?: string })))
    .filter(sale => {
      const reference = sale.reference?.trim().toLowerCase();
      if (!reference) return true;
      if (referenceOwners.has(reference)) return false;
      referenceOwners.add(reference);
      return true;
    });
  return {
    sales,
    settings,
    celebrated: [...new Set([...(a.celebrated ?? []), ...(b.celebrated ?? [])])],
    deletedIds,
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop(),
    settingsUpdatedAt: aSettingsAt >= bSettingsAt ? a.settingsUpdatedAt : b.settingsUpdatedAt,
  };
}
