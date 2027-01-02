import type { Transaction, Wallet } from "./types";

export function localDateInput(value?: string): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export function dateAtNoon(value: string): string {
  return new Date(`${value}T12:00:00`).toISOString();
}

export function money(value: FormDataEntryValue | null): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function periodStart(period: string, from = new Date()): Date {
  const start = new Date(from);
  if (period === "weekly") {
    const day = start.getDay();
    start.setDate(start.getDate() - ((day + 6) % 7));
  } else if (period === "yearly") {
    start.setMonth(0, 1);
  } else {
    start.setDate(1);
  }
  start.setHours(0, 0, 0, 0);
  return start;
}

export function transactionSignedAmount(amount: number, income: boolean): number {
  return income ? Math.abs(amount) : -Math.abs(amount);
}

export interface BalanceAdjustment {
  wallet: string;
  delta: number;
  date: string;
}

export interface NetWorthPoint {
  date: Date;
  amount: number;
}

export interface NetWorthSeries {
  currency: string;
  accounts: number;
  points: NetWorthPoint[];
}

function transactionMovementTimestamp(transaction: Transaction): number {
  const transactionDate = new Date(transaction.date);
  const transactionTime = transactionDate.getTime();
  if (!Number.isFinite(transactionTime)) return Number.NaN;

  // Use PocketBase's automatic updated/created timestamp for same-day entries,
  // since date-only transaction dates are normalized to noon.
  const recordedTime = new Date(transaction.updated || transaction.created || "").getTime();
  if (!Number.isFinite(recordedTime)) return transactionTime;
  const recordedDate = new Date(recordedTime);
  const isSameLocalDay = recordedDate.getFullYear() === transactionDate.getFullYear()
    && recordedDate.getMonth() === transactionDate.getMonth()
    && recordedDate.getDate() === transactionDate.getDate();
  return isSameLocalDay ? recordedTime : transactionTime;
}

export function calculateNetWorthHistory(
  wallets: Wallet[],
  transactions: Transaction[],
  now = new Date(),
  balanceAdjustments: BalanceAdjustment[] = [],
  days = 30,
): NetWorthSeries[] {
  const groups = new Map<string, { balance: number; walletIds: Set<string>; movements: { date: number; amount: number }[] }>();
  const walletCurrencies = new Map<string, string>();

  for (const wallet of wallets) {
    const currency = (wallet.currency || "GBP").toUpperCase();
    const group = groups.get(currency) ?? { balance: 0, walletIds: new Set<string>(), movements: [] };
    group.balance += Number(wallet.balance) || 0;
    group.walletIds.add(wallet.id);
    groups.set(currency, group);
    walletCurrencies.set(wallet.id, currency);
  }

  for (const transaction of transactions) {
    const currency = transaction.wallet ? walletCurrencies.get(transaction.wallet) : undefined;
    const timestamp = transactionMovementTimestamp(transaction);
    if (!transaction.paid || !currency || !Number.isFinite(timestamp)) continue;
    groups.get(currency)!.movements.push({
      date: timestamp,
      amount: transactionSignedAmount(Number(transaction.amount) || 0, transaction.income),
    });
  }

  for (const adjustment of balanceAdjustments) {
    const currency = walletCurrencies.get(adjustment.wallet);
    const timestamp = new Date(adjustment.date).getTime();
    if (!currency || !Number.isFinite(timestamp) || !Number.isFinite(adjustment.delta)) continue;
    groups.get(currency)!.movements.push({ date: timestamp, amount: adjustment.delta });
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const pointCount = Math.max(2, Math.round(days));
  const dates = Array.from({ length: pointCount }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - pointCount + 1 + index);
    return day;
  });

  return [...groups.entries()].map(([currency, group]) => ({
    currency,
    accounts: group.walletIds.size,
    points: dates.map((date) => {
      const isToday = date.getTime() === today.getTime();
      const nextDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
      const movementAfterDay = group.movements
        .filter((movement) => isToday ? movement.date > now.getTime() : movement.date >= nextDay)
        .reduce((sum, movement) => sum + movement.amount, 0);
      return { date, amount: group.balance - movementAfterDay };
    }),
  })).sort((a, b) => a.currency.localeCompare(b.currency));
}

export function convertNetWorthHistory(
  series: NetWorthSeries[],
  baseCurrency: string,
  ratesPerUsd: Record<string, number>,
): NetWorthSeries | undefined {
  if (series.length === 0) return undefined;
  const targetCurrency = baseCurrency.toUpperCase();
  const unitsPerUsd = (currency: string) => currency === "USD" ? 1 : Number(ratesPerUsd[currency.toLowerCase()]);
  const targetRate = unitsPerUsd(targetCurrency);
  if (!Number.isFinite(targetRate) || targetRate <= 0) return undefined;

  const conversionFactors = series.map((item) => {
    const sourceRate = unitsPerUsd(item.currency);
    return Number.isFinite(sourceRate) && sourceRate > 0 ? targetRate / sourceRate : undefined;
  });
  if (conversionFactors.some((factor) => factor === undefined)) return undefined;

  return {
    currency: targetCurrency,
    accounts: series.reduce((count, item) => count + item.accounts, 0),
    points: series[0].points.map((point, index) => ({
      date: point.date,
      amount: series.reduce((total, item, seriesIndex) => {
        return total + item.points[index].amount * conversionFactors[seriesIndex]!;
      }, 0),
    })),
  };
}

export interface TransactionView {
  transaction: Transaction;
  counterpart?: Transaction;
}

export function groupTransferTransactions(transactions: Transaction[]): TransactionView[] {
  const views: TransactionView[] = [];
  const transfers = new Map<string, Transaction[]>();

  for (const transaction of transactions) {
    if (!transaction.transferId) {
      views.push({ transaction });
      continue;
    }
    const group = transfers.get(transaction.transferId) ?? [];
    group.push(transaction);
    transfers.set(transaction.transferId, group);
  }

  for (const group of transfers.values()) {
    const outgoing = group.find((transaction) => !transaction.income) ?? group[0];
    const incoming = group.find((transaction) => transaction.income && transaction.id !== outgoing.id);
    views.push({ transaction: outgoing, counterpart: incoming });
  }

  return views.sort((a, b) => new Date(b.transaction.date).getTime() - new Date(a.transaction.date).getTime());
}
