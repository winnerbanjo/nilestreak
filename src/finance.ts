import { addDays, dateOrdinal, type Sale } from './calculations';

export type IncomeType = 'sales' | 'tip' | 'gift' | 'capital';
export type MoneyScope = 'business' | 'personal';
export type Expense = {
  id: string;
  amountKobo: number;
  date: string;
  description: string;
  category: string;
  paymentMethod: 'Bank transfer' | 'Card' | 'Cash' | 'Other';
  reference?: string;
  notes?: string;
  classification: MoneyScope;
  createdAt: string;
  updatedAt?: string;
};
export type FinanceRange = { startDate: string; endDate: string };
export type RangePreset = 'today' | 'week' | 'month' | 'custom';
export type FinanceStats = {
  salesRevenueKobo: number;
  otherInflowsKobo: number;
  businessInflowsKobo: number;
  personalInflowsKobo: number;
  businessExpensesKobo: number;
  personalExpensesKobo: number;
  allExpensesKobo: number;
  netBusinessKobo: number;
  spentPercent: number;
};
export const DEFAULT_CATEGORIES = [
  'Advertising & marketing', 'Salaries & contractors', 'Hosting & cloud infrastructure',
  'Software subscriptions', 'Domains', 'Office & utilities', 'Transport & logistics',
  'Equipment', 'Taxes & bank charges', 'Other',
] as const;
export const PAYMENT_METHODS: Expense['paymentMethod'][] = ['Bank transfer', 'Card', 'Cash', 'Other'];
export const INCOME_TYPES: { value: IncomeType; label: string }[] = [
  { value: 'sales', label: 'Sales revenue' }, { value: 'tip', label: 'Tip' },
  { value: 'gift', label: 'Gift' }, { value: 'capital', label: 'Capital contribution' },
];

export function saleAmountKobo(sale: Sale): number {
  return sale.amountKobo ?? Math.round(sale.amount * 100);
}
export function parseNgnToKobo(value: string): number | null {
  const cleaned = value.trim().replaceAll(',', '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ''] = cleaned.split('.');
  const kobo = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(kobo) && kobo > 0 ? kobo : null;
}
export function formatKobo(kobo: number, compact = false): string {
  return new Intl.NumberFormat('en-NG', compact
    ? { notation: 'compact', maximumFractionDigits: 1 }
    : { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(kobo / 100);
}
export function rangeForPreset(preset: RangePreset, today: string, custom: FinanceRange): FinanceRange {
  if (preset === 'custom') return custom;
  if (preset === 'today') return { startDate: today, endDate: today };
  if (preset === 'month') return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  const weekday = new Date(dateOrdinal(today) * 86_400_000).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  return { startDate: addDays(today, -mondayOffset), endDate: today };
}
export function inRange(date: string, range: FinanceRange): boolean {
  return date >= range.startDate && date <= range.endDate;
}
export function calculateFinance(sales: Sale[], expenses: Expense[], range: FinanceRange): FinanceStats {
  let salesRevenueKobo = 0;
  let otherInflowsKobo = 0;
  let businessInflowsKobo = 0;
  let personalInflowsKobo = 0;
  for (const sale of sales) {
    if (!inRange(sale.date, range)) continue;
    const amount = saleAmountKobo(sale);
    const type = sale.incomeType ?? 'sales';
    if (type === 'sales') salesRevenueKobo += amount;
    else otherInflowsKobo += amount;
    if ((sale.classification ?? 'business') === 'personal') personalInflowsKobo += amount;
    else businessInflowsKobo += amount;
  }
  let businessExpensesKobo = 0;
  let personalExpensesKobo = 0;
  for (const expense of expenses) {
    if (!inRange(expense.date, range)) continue;
    if (expense.classification === 'business') businessExpensesKobo += expense.amountKobo;
    else personalExpensesKobo += expense.amountKobo;
  }
  const allExpensesKobo = businessExpensesKobo + personalExpensesKobo;
  return {
    salesRevenueKobo, otherInflowsKobo, businessInflowsKobo, personalInflowsKobo,
    businessExpensesKobo, personalExpensesKobo, allExpensesKobo,
    netBusinessKobo: businessInflowsKobo - businessExpensesKobo,
    spentPercent: salesRevenueKobo ? businessExpensesKobo / salesRevenueKobo * 100 : 0,
  };
}
export function totalExpenseKobo(expenses: Expense[], range: FinanceRange): number {
  return expenses.reduce((sum, expense) => sum + (inRange(expense.date, range) ? expense.amountKobo : 0), 0);
}
export function categoryTotals(expenses: Expense[], range: FinanceRange): Array<{ category: string; amountKobo: number }> {
  const totals = new Map<string, number>();
  for (const expense of expenses) if (inRange(expense.date, range)) totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amountKobo);
  return [...totals.entries()].map(([category, amountKobo]) => ({ category, amountKobo })).sort((a,b)=>b.amountKobo-a.amountKobo);
}
export function monthlyExpenseTotals(expenses: Expense[], today: string, months = 6): Array<{ month: string; amountKobo: number }> {
  const [year, month] = today.slice(0, 7).split('-').map(Number);
  return Array.from({ length: months }, (_, index) => {
    const d = new Date(Date.UTC(year, month - months + 1 + index, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`;
    const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)).getUTCDate();
    const range = { startDate: `${key}-01`, endDate: key === today.slice(0,7) ? today : `${key}-${String(days).padStart(2,'0')}` };
    return { month: key, amountKobo: totalExpenseKobo(expenses, range) };
  });
}
export function dailyExpenseTotal(expenses: Expense[], date: string): number {
  return totalExpenseKobo(expenses, { startDate: date, endDate: date });
}
