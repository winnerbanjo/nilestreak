export const TARGET = 10_000_000;
export const MILESTONES = [1_000_000, 2_500_000, 5_000_000, 7_500_000, 10_000_000];

export type Sale = {
  id: string;
  amount: number; // Whole or decimal NGN kept for older backups.
  amountKobo?: number;
  incomeType?: 'sales' | 'tip' | 'gift' | 'capital';
  classification?: 'business' | 'personal';
  business?: string;
  date: string; // YYYY-MM-DD, deliberately timezone-free
  plan: 'Starter' | 'Growth' | 'Premium' | 'Other';
  reference?: string;
  createdAt: string;
  updatedAt?: string;
};
export type Settings = { startDate: string; targetDate: string };
export type DashboardStats = {
  collected: number; remaining: number; progress: number; daysRemaining: number;
  dailyRequired: number; payments: number; currentStreak: number; longestStreak: number;
  dailyRevenue: Record<string, number>;
};

export function lagosToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function dateOrdinal(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}
export function addDays(date: string, amount: number): string {
  const d = new Date(dateOrdinal(date) * 86_400_000 + amount * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function calculateDashboard(sales: Sale[], settings: Settings, today: string): DashboardStats {
  const eligible = sales.filter(s => s.date >= settings.startDate && s.date <= settings.targetDate && (!s.incomeType || s.incomeType === 'sales'));
  const amountNgn = (sale: Sale) => (sale.amountKobo ?? Math.round(sale.amount * 100)) / 100;
  const dailyRevenue: Record<string, number> = {};
  for (const sale of eligible) dailyRevenue[sale.date] = (dailyRevenue[sale.date] ?? 0) + amountNgn(sale);
  const collected = eligible.reduce((sum, sale) => sum + amountNgn(sale), 0);
  const remaining = Math.max(0, TARGET - collected);
  const activeDay = today < settings.startDate ? settings.startDate : today;
  const daysRemaining = Math.max(0, dateOrdinal(settings.targetDate) - dateOrdinal(activeDay) + 1);

  const saleDays = new Set(Object.keys(dailyRevenue));
  let currentStreak = 0;
  if (today >= settings.startDate && today <= settings.targetDate) {
    // Today is still open. If there is no sale today, anchor on yesterday.
    let cursor = saleDays.has(today) ? today : addDays(today, -1);
    while (cursor >= settings.startDate && saleDays.has(cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }
  }
  let longestStreak = 0;
  let running = 0;
  let previous: string | undefined;
  for (const date of [...saleDays].sort()) {
    running = previous && dateOrdinal(date) === dateOrdinal(previous) + 1 ? running + 1 : 1;
    longestStreak = Math.max(longestStreak, running);
    previous = date;
  }
  return {
    collected, remaining, progress: Math.min(100, (collected / TARGET) * 100),
    daysRemaining, dailyRequired: daysRemaining ? remaining / daysRemaining : remaining,
    payments: eligible.length, currentStreak, longestStreak, dailyRevenue,
  };
}

export function money(amount: number, compact = false): string {
  return new Intl.NumberFormat('en-NG', compact ? { notation: 'compact', maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }).format(amount);
}
