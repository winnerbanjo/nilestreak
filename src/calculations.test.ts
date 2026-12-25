import { describe, expect, it } from 'vitest';
import { calculateDashboard, type Sale } from './calculations';
const settings = { startDate: '2026-01-01', targetDate: '2026-01-10' };
const sale = (date: string, amount = 100, id = date): Sale => ({ id, date, amount, plan: 'Starter', createdAt: date });

describe('dashboard calculations', () => {
  it('filters to the challenge period and counts same-day sales separately for payments only', () => {
    const stats = calculateDashboard([sale('2025-12-31'), sale('2026-01-02', 400, 'a'), sale('2026-01-02', 600, 'b'), sale('2026-01-11')], settings, '2026-01-03');
    expect(stats.collected).toBe(1000);
    expect(stats.payments).toBe(2);
    expect(stats.dailyRevenue['2026-01-02']).toBe(1000);
    expect(stats.dailyRequired).toBe((10_000_000 - 1000) / 8);
  });
  it('counts today in remaining days and treats today as an open streak day', () => {
    const stats = calculateDashboard([sale('2026-01-02'), sale('2026-01-03', 50, 'b')], settings, '2026-01-03');
    expect(stats.daysRemaining).toBe(8);
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(2);
  });
  it('does not break a streak until a no-sale day is completed', () => {
    expect(calculateDashboard([sale('2026-01-02')], settings, '2026-01-03').currentStreak).toBe(1);
    expect(calculateDashboard([sale('2026-01-02')], settings, '2026-01-04').currentStreak).toBe(0);
  });
  it('counts an entered payment anywhere in the selected period and starts the pace at a future challenge date', () => {
    const stats = calculateDashboard([sale('2026-01-08', 500)], { startDate: '2026-01-05', targetDate: '2026-01-10' }, '2026-01-03');
    expect(stats.collected).toBe(500);
    expect(stats.daysRemaining).toBe(6);
    expect(stats.dailyRequired).toBe((10_000_000 - 500) / 6);
  });
  it('keeps tips and capital contributions out of the sales challenge', () => {
    const stats = calculateDashboard([sale('2026-01-02', 1000, 'sale'), { ...sale('2026-01-02', 500, 'tip'), incomeType: 'tip' }, { ...sale('2026-01-03', 2500, 'capital'), incomeType: 'capital' }], settings, '2026-01-03');
    expect(stats.collected).toBe(1000);
    expect(stats.payments).toBe(1);
    expect(stats.dailyRevenue['2026-01-02']).toBe(1000);
  });
  it('clamps progress at 100% and daily requirement at zero after target', () => {
    const stats = calculateDashboard([sale('2026-01-04', 11_000_000)], settings, '2026-01-11');
    expect(stats.progress).toBe(100);
    expect(stats.remaining).toBe(0);
    expect(stats.dailyRequired).toBe(0);
  });
});
