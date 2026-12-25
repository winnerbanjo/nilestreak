import { describe, expect, it } from 'vitest';
import { calculateFinance, categoryTotals, dailyExpenseTotal, formatKobo, parseNgnToKobo, rangeForPreset, type Expense } from './finance';
import type { Sale } from './calculations';
const expense = (date: string, amountKobo: number, classification: Expense['classification'] = 'business', category = 'Domains'): Expense => ({ id: `${date}-${amountKobo}-${classification}`, amountKobo, date, description: 'Test', category, paymentMethod: 'Cash', classification, createdAt: date });
const sale = (type: Sale['incomeType'], amountKobo: number, classification: Sale['classification'] = 'business'): Sale => ({ id: `${type}-${amountKobo}`, amount: amountKobo / 100, amountKobo, incomeType: type, classification, date: '2026-03-15', plan: 'Starter', createdAt: '2026-03-15' });

describe('money and Lagos periods', () => {
  it('parses NGN to integer kobo precisely', () => {
    expect(parseNgnToKobo('12,345.67')).toBe(1_234_567);
    expect(parseNgnToKobo('0.01')).toBe(1);
    expect(parseNgnToKobo('2.345')).toBeNull();
    expect(parseNgnToKobo('-1')).toBeNull();
    expect(formatKobo(1_234_567)).toBe('12,345.67');
  });
  it('uses Monday week starts and the Lagos calendar month', () => {
    expect(rangeForPreset('week', '2026-03-15', { startDate: '', endDate: '' })).toEqual({ startDate: '2026-03-09', endDate: '2026-03-15' });
    expect(rangeForPreset('month', '2026-03-15', { startDate: '', endDate: '' })).toEqual({ startDate: '2026-03-01', endDate: '2026-03-15' });
  });
});

describe('cash flow calculations', () => {
  it('separates sales, other inflows, and business/personal expenses', () => {
    const stats = calculateFinance([sale('sales', 1_000_000), sale('tip', 50_000), sale('capital', 200_000, 'personal')], [expense('2026-03-15', 250_000), expense('2026-03-15', 75_000, 'personal')], { startDate: '2026-03-01', endDate: '2026-03-31' });
    expect(stats.salesRevenueKobo).toBe(1_000_000);
    expect(stats.otherInflowsKobo).toBe(250_000);
    expect(stats.businessExpensesKobo).toBe(250_000);
    expect(stats.personalExpensesKobo).toBe(75_000);
    expect(stats.netBusinessKobo).toBe(800_000);
    expect(stats.spentPercent).toBe(25);
  });
  it('sums daily expenses and ranks category totals', () => {
    const expenses = [expense('2026-03-15', 10_000), expense('2026-03-15', 20_000), expense('2026-03-16', 50_000, 'personal', 'Transport & logistics')];
    expect(dailyExpenseTotal(expenses, '2026-03-15')).toBe(30_000);
    expect(categoryTotals(expenses, { startDate: '2026-03-01', endDate: '2026-03-31' })[0]).toEqual({ category: 'Transport & logistics', amountKobo: 50_000 });
  });
});
