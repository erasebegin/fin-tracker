import { createMemo, createResource, createSignal, For, Show } from "solid-js";
import { A, useNavigate } from "@solidjs/router";
import { Plus } from "lucide-solid";
import { listAllRecords } from "../lib/pocketbase";
import { calculateNetWorthHistory, convertNetWorthHistory, groupTransferTransactions } from "../lib/finance";
import type { BalanceAdjustment, NetWorthSeries } from "../lib/finance";
import type { AppSetting, Budget, Category, Transaction, Wallet } from "../lib/types";
import { formatCurrency, normalizeColour } from "../lib/format";
import BalanceCard from "../components/BalanceCard";
import BudgetOverview from "../components/BudgetOverview";
import NetWorthChart from "../components/NetWorthChart";
import type { NetWorthRange } from "../components/NetWorthChart";
import FinanceNews from "../components/FinanceNews";
import CreditCardBills from "../components/CreditCardBills";
import WalletBalanceMenu from "../components/WalletBalanceMenu";
import TransactionRow from "../components/TransactionRow";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";

interface Overview {
  wallets: Wallet[];
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  baseCurrency: string;
  exchangeRates: Record<string, number>;
  balanceAdjustments: BalanceAdjustment[];
}
interface CurrencyTotal { currency: string; amount: number; accounts: number }

const rangeDays: Record<Exclude<NetWorthRange, "All">, number> = {
  "7D": 7,
  "30D": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
};

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function loadOverview(): Promise<Overview> {
  const [wallets, transactions, categories, budgets, settings] = await Promise.all([
    listAllRecords<Wallet>("wallets", "sortOrder"),
    listAllRecords<Transaction>("transactions", "-date"),
    listAllRecords<Category>("categories", "name"),
    listAllRecords<Budget>("budgets", "name"),
    listAllRecords<AppSetting>("app_settings", "key").catch(() => [] as AppSetting[]),
  ]);
  const cashew = asObject(settings.find((item) => item.key === "cashew")?.value);
  const baseSetting = settings.find((item) => item.key === "baseCurrency")?.value;
  const baseCurrency = (typeof baseSetting === "string" && baseSetting.trim() ? baseSetting : "GBP").toUpperCase();
  const exchangeRates = Object.fromEntries(
    Object.entries(asObject(cashew.cachedCurrencyExchange))
      .map(([code, rate]) => [code.toLowerCase(), Number(rate)] as const)
      .filter(([, rate]) => Number.isFinite(rate) && rate > 0),
  );
  const balanceAdjustments = settings
    .filter((item) => item.key === "balanceAdjustment")
    .map((item) => {
      const value = asObject(item.value);
      return {
        wallet: typeof value.wallet === "string" ? value.wallet : "",
        delta: Number(value.delta),
        date: typeof value.date === "string" ? value.date : "",
      };
    })
    .filter((item) => item.wallet && item.date && Number.isFinite(item.delta));
  return {
    wallets,
    transactions: transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    categories,
    budgets,
    baseCurrency,
    exchangeRates,
    balanceAdjustments,
  };
}

function allHistoryDays(data: Overview): number {
  const timestamps = [
    ...data.transactions.map((transaction) => new Date(transaction.date).getTime()),
    ...data.balanceAdjustments.map((adjustment) => new Date(adjustment.date).getTime()),
  ].filter(Number.isFinite);
  if (timestamps.length === 0) return 30;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(30, Math.ceil((today - Math.min(...timestamps)) / 86_400_000) + 1);
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [overview, { refetch }] = createResource(loadOverview);
  const [balanceTarget, setBalanceTarget] = createSignal<{ wallet: Wallet; anchor: HTMLElement }>();
  const [chartRange, setChartRange] = createSignal<NetWorthRange>("30D");
  const allWallets = () => overview()?.wallets ?? [];
  const wallets = () => allWallets().filter((wallet) => !wallet.archived);
  const primaryWallet = () => wallets()[0];
  const baseCurrency = () => overview()?.baseCurrency ?? "GBP";
  const calculateHistory = (data: Overview, days: number): NetWorthSeries | undefined => {
    const byCurrency = calculateNetWorthHistory(wallets(), data.transactions, new Date(), data.balanceAdjustments, days);
    return convertNetWorthHistory(byCurrency, data.baseCurrency, data.exchangeRates);
  };
  const summaryNetWorth = createMemo(() => {
    const data = overview();
    return data ? calculateHistory(data, 30) : undefined;
  });
  const chartNetWorth = createMemo(() => {
    const data = overview();
    if (!data) return [];
    const range = chartRange();
    const converted = calculateHistory(data, range === "All" ? allHistoryDays(data) : rangeDays[range]);
    return converted ? [converted] : [];
  });
  const now = () => new Date();
  const currencyTotals = (): CurrencyTotal[] => {
    const totals = new Map<string, CurrencyTotal>();
    for (const wallet of wallets()) {
      const currency = (wallet.currency || "GBP").toUpperCase();
      const total = totals.get(currency) ?? { currency, amount: 0, accounts: 0 };
      total.amount += Number(wallet.balance) || 0;
      total.accounts += 1;
      totals.set(currency, total);
    }
    return [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  };
  const monthTransactions = () => (overview()?.transactions ?? []).filter((transaction) => {
    const date = new Date(transaction.date);
    return date.getFullYear() === now().getFullYear()
      && date.getMonth() === now().getMonth()
      && !transaction.transferId
      && (!primaryWallet() || transaction.wallet === primaryWallet()?.id);
  });
  const incomeThisMonth = () => monthTransactions().filter((transaction) => transaction.income).reduce((sum, item) => sum + Math.abs(item.amount), 0);
  const spentThisMonth = () => monthTransactions().filter((transaction) => !transaction.income).reduce((sum, item) => sum + Math.abs(item.amount), 0);
  const cashFlowThisMonth = () => incomeThisMonth() - spentThisMonth();
  const netWorthTrend = createMemo(() => {
    const points = summaryNetWorth()?.points ?? [];
    const first = points[0]?.amount ?? 0;
    const latest = points.at(-1)?.amount ?? 0;
    const change = latest - first;
    const percentage = first === 0 ? 0 : Math.abs((change / first) * 100);
    return {
      direction: change > 0 ? "up" as const : change < 0 ? "down" as const : "flat" as const,
      label: `${formatCurrency(Math.abs(change), baseCurrency())} (${percentage.toFixed(2)}%) over the last 30 days`,
    };
  });
  const category = (id?: string) => overview()?.categories.find((item) => item.id === id);
  const categoryName = (id?: string) => category(id)?.name ?? "Uncategorised";
  const wallet = (id?: string) => allWallets().find((item) => item.id === id);
  const recent = () => groupTransferTransactions(overview()?.transactions ?? []).slice(0, 7);
  const currency = () => primaryWallet()?.currency || "GBP";
  const monthLabel = () => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(now());
  const todayLabel = () => new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now());
  const monthlyDetail = () => `${monthLabel()} · ${primaryWallet()?.name ?? "Primary wallet"}`;
  const displayWalletIcon = (item: Wallet) => item.icon && !item.icon.toLowerCase().endsWith(".png") ? item.icon : item.name.slice(0, 1);
  const addTransaction = () => navigate("/transactions?add=1", { state: { returnAfterTransaction: true } });

  return (
    <div class="page dashboard-page">
      <header class="page-header dashboard-header">
        <div><h1>Overview</h1><p class="dashboard-date">{todayLabel()}</p></div>
        <button class="button button-primary dashboard-header-action" type="button" onClick={addTransaction}><Plus size={16} strokeWidth={2.4} aria-hidden="true" /> Add transaction</button>
      </header>
      <Show when={overview.error}><Notice title="Could not load your finances" message={String(overview.error.message || overview.error)} tone="error" /></Show>
      <Show when={overview.loading}><Spinner label="Loading your overview" /></Show>
      <Show when={overview()}>
        <section class="balance-grid dashboard-summary-grid" aria-label="Financial summary">
          <BalanceCard label="Net worth" amount={summaryNetWorth()?.points.at(-1)?.amount} currency={baseCurrency()} hero trend={summaryNetWorth() ? netWorthTrend().label : undefined} trendDirection={netWorthTrend().direction} detail={summaryNetWorth() ? undefined : wallets().length > 0 ? "Exchange rates unavailable" : "Add an account to see net worth"} />
          <BalanceCard label="Income" amount={incomeThisMonth()} currency={currency()} detail={monthlyDetail()} accent="accent-income" />
          <BalanceCard label="Expenses" amount={spentThisMonth()} currency={currency()} detail={monthlyDetail()} accent="accent-expense" />
          <BalanceCard label="Cash flow" amount={cashFlowThisMonth()} currency={currency()} detail={monthlyDetail()} accent="accent-savings" />
        </section>
        <section class="content-grid dashboard-main-grid">
          <NetWorthChart series={chartNetWorth()} baseCurrency={baseCurrency()} range={chartRange()} onRangeChange={setChartRange} />
          <div class="dashboard-upcoming"><CreditCardBills wallets={wallets()} allWallets={allWallets()} onUpdated={() => { void refetch(); }} /></div>
          <article class="panel recent-panel">
            <div class="panel-heading"><h2>Recent transactions</h2><A class="text-link" href="/transactions">View all <span aria-hidden="true">↗</span></A></div>
            <Show when={recent().length > 0} fallback={<div class="empty-state"><span class="empty-mark">↕</span><strong>No transactions yet</strong><p>Imported and new activity will show here.</p><A class="text-link" href="/transactions">Add first transaction <span aria-hidden="true">→</span></A></div>}>
              <div class="transaction-list"><For each={recent()}>{(view) => <TransactionRow transaction={view.transaction} counterpart={view.counterpart} categoryName={view.counterpart ? "Transfer" : categoryName(view.transaction.category)} categoryIcon={view.counterpart ? "arrow-right-left" : category(view.transaction.category)?.icon} currency={wallet(view.transaction.wallet)?.currency || "GBP"} counterpartCurrency={wallet(view.counterpart?.wallet)?.currency || "GBP"} walletName={wallet(view.transaction.wallet)?.name} walletColour={wallet(view.transaction.wallet)?.colour} counterpartWalletName={wallet(view.counterpart?.wallet)?.name} counterpartWalletColour={wallet(view.counterpart?.wallet)?.colour} />}</For></div>
            </Show>
          </article>
          <BudgetOverview budgets={overview()!.budgets} transactions={overview()!.transactions} categories={overview()!.categories} wallets={overview()!.wallets} />
        </section>
        <section class="panel accounts-overview" aria-label="All account balances">
          <div class="panel-heading accounts-heading">
            <div><h2>All account balances</h2><p class="account-caption">Subtotals stay separate by currency; no conversion applied.</p></div>
            <A class="text-link" href="/wallets">Manage accounts <span aria-hidden="true">↗</span></A>
          </div>
          <Show when={wallets().length > 0} fallback={<div class="empty-state compact"><strong>No active accounts</strong><p>Add a wallet to see balances here.</p><A class="text-link" href="/wallets">Add account <span aria-hidden="true">→</span></A></div>}>
            <div class="currency-total-grid" aria-label="Balance totals by currency">
              <For each={currencyTotals()}>{(total) => <article class="currency-total-card">
                <span class="currency-total-label">{total.currency} total</span>
                <strong>{formatCurrency(total.amount, total.currency)}</strong>
                <small>{total.accounts} {total.accounts === 1 ? "account" : "accounts"}</small>
              </article>}</For>
            </div>
            <div class="account-card-grid"><For each={wallets()}>{(item) => <button class="account-card account-card-button" type="button" aria-label={`Account actions for ${item.name}`} title={`Account actions for ${item.name}`} onClick={(event) => setBalanceTarget({ wallet: item, anchor: event.currentTarget })} style={{ "--wallet-colour": normalizeColour(item.colour) }}>
              <span class="wallet-mark" style={{ "--wallet-colour": normalizeColour(item.colour) }}>{displayWalletIcon(item)}</span>
              <span class="wallet-copy"><strong>{item.name}</strong><small>{(item.currency || "GBP").toUpperCase()}</small></span>
              <strong class="account-card-balance">{formatCurrency(item.balance || 0, item.currency || "GBP")}</strong>
            </button>}</For></div>
          </Show>
        </section>
        <FinanceNews />
      </Show>
      <Show when={balanceTarget()}>
        <WalletBalanceMenu wallet={balanceTarget()!.wallet} anchor={balanceTarget()!.anchor} onClose={() => setBalanceTarget(undefined)} onUpdated={() => { void refetch(); }} />
      </Show>
    </div>
  );
}
