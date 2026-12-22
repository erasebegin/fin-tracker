import { createMemo, For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { ArrowRight } from "lucide-solid";
import { periodStart } from "../lib/finance";
import { formatCurrency } from "../lib/format";
import type { Budget, Category, Transaction, Wallet } from "../lib/types";

export default function BudgetOverview(props: {
  budgets: Budget[];
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
}) {
  const rows = createMemo(() => {
    const now = new Date();
    const wallets = new Map(props.wallets.map((wallet) => [wallet.id, wallet]));
    const categories = new Map(props.categories.map((category) => [category.id, category]));
    return props.budgets.map((budget) => {
      const currency = wallets.get(budget.wallet ?? "")?.currency || "GBP";
      const spent = props.transactions.filter((transaction) => {
        const date = new Date(transaction.date);
        return !transaction.income
          && !transaction.transferId
          && date >= periodStart(budget.period, now)
          && date <= now
          && (!budget.category || budget.category === transaction.category)
          && (!budget.wallet || budget.wallet === transaction.wallet)
          && (!transaction.wallet || wallets.get(transaction.wallet)?.currency?.toUpperCase() === currency.toUpperCase());
      }).reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
      const actualPercentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
      return {
        budget,
        currency,
        spent,
        remaining: budget.amount - spent,
        percentage: Math.min(100, actualPercentage),
        actualPercentage,
        scope: `${categories.get(budget.category ?? "")?.name || "All categories"} · ${budget.period}`,
      };
    });
  });

  return (
    <article class="panel dashboard-budget-panel">
      <div class="panel-heading">
        <h2>Budget overview</h2>
        <A class="text-link" href="/budgets">View all <ArrowRight size={12} aria-hidden="true" /></A>
      </div>
      <Show when={rows().length > 0} fallback={<div class="empty-state compact"><strong>No budgets yet</strong><p>Create a budget to keep spending on track.</p><A class="text-link" href="/budgets">Create budget <ArrowRight size={12} aria-hidden="true" /></A></div>}>
        <div class="dashboard-budget-list">
          <For each={rows().slice(0, 4)}>{(row) => <section class="dashboard-budget-item">
            <div class="dashboard-budget-top"><strong>{row.budget.name}</strong><span>{Math.round(row.actualPercentage)}%</span></div>
            <p>{row.scope}</p>
            <div class={`progress-track ${row.remaining < 0 ? "progress-over" : ""}`} role="progressbar" aria-label={`${row.budget.name} used`} aria-valuenow={Math.round(row.percentage)} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${row.percentage}%` }} /></div>
            <div class="dashboard-budget-numbers"><span><strong>{formatCurrency(row.spent, row.currency)}</strong> of {formatCurrency(row.budget.amount, row.currency)}</span><span classList={{ "is-over": row.remaining < 0 }}>{row.remaining < 0 ? `${formatCurrency(Math.abs(row.remaining), row.currency)} over` : `${formatCurrency(row.remaining, row.currency)} left`}</span></div>
          </section>}</For>
        </div>
        <Show when={rows().length > 4}><A class="dashboard-budget-more" href="/budgets">+{rows().length - 4} more budgets <ArrowRight size={12} aria-hidden="true" /></A></Show>
      </Show>
    </article>
  );
}
