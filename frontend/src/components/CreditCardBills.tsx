import { For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { AlertTriangle, ArrowRight, CalendarDays, Check, WalletCards } from "lucide-solid";
import type { Wallet } from "../lib/types";
import { formatCurrency } from "../lib/format";

function daysUntil(value: string): number | undefined {
  if (!value) return undefined;
  const due = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (!Number.isFinite(due.getTime())) return undefined;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}

function dueLabel(days: number | undefined): string {
  if (days === undefined) return "Set next due date";
  if (days < -1) return `${Math.abs(days)} days overdue`;
  if (days === -1) return "1 day overdue";
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

function urgency(days: number | undefined): string {
  if (days === undefined || days < 0 || days <= 3) return "critical";
  if (days <= 7) return "urgent";
  if (days <= 14) return "approaching";
  return "upcoming";
}

export default function CreditCardBills(props: { wallets: Wallet[]; allWallets: Wallet[] }) {
  const cards = () => props.wallets.filter((wallet) => wallet.accountType === "credit");
  const fundingAccount = (card: Wallet) => props.allWallets.find((wallet) => wallet.id === card.paymentWallet);

  return (
    <Show when={cards().length > 0}>
      <section class="panel credit-bills-panel" aria-label="Credit card payments">
        <header class="panel-heading credit-bills-heading">
          <div><div class="eyebrow">UPCOMING PAYMENTS</div><h2>Credit card bills</h2></div>
          <A class="text-link" href="/wallets">Manage <ArrowRight size={12} aria-hidden="true" /></A>
        </header>
        <div class="credit-bills-grid">
          <For each={cards()}>{(card) => {
            const days = () => daysUntil(card.creditDueDate ?? "");
            const balance = () => Math.max(0, -(Number(card.balance) || 0));
            const funding = () => fundingAccount(card);
            const funds = () => {
              const account = funding();
              if (!account) return { tone: "warning", label: "Link a funding account" };
              if (account.archived) return { tone: "warning", label: "Funding account archived" };
              if ((account.currency || "GBP").toUpperCase() !== (card.currency || "GBP").toUpperCase()) {
                return { tone: "warning", label: `Check ${account.currency.toUpperCase()} balance` };
              }
              if (balance() === 0) return { tone: "good", label: "No balance to clear" };
              const available = Number(account.balance) || 0;
              if (available >= balance()) return { tone: "good", label: "Funds available" };
              return { tone: "bad", label: `${formatCurrency(balance() - available, card.currency || "GBP")} short` };
            };
            return (
              <article class={`credit-bill-card is-${urgency(days())}`}>
                <div class="credit-bill-top">
                  <div class="credit-bill-identity"><span class="credit-bill-icon"><WalletCards size={19} aria-hidden="true" /></span><div><strong>{card.name}</strong><small>{(card.currency || "GBP").toUpperCase()}</small></div></div>
                  <span class={`credit-bill-due-label is-${urgency(days())}`}>{dueLabel(days())}</span>
                </div>
                <div class="credit-bill-details">
                  <div class="credit-bill-balance"><small>Balance to clear</small><strong>{formatCurrency(balance(), card.currency || "GBP")}</strong></div>
                  <div class="credit-bill-date"><CalendarDays size={14} aria-hidden="true" /><span>{card.creditDueDate ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${card.creditDueDate.slice(0, 10)}T12:00:00`)) : "No due date set"}</span></div>
                </div>
                <div class={`credit-bill-funding is-${funds().tone}`}>
                  <span class="credit-bill-funding-icon">{funds().tone === "good" ? <Check size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}</span>
                  <div><strong>{funds().label}</strong><small>{funding() ? `From ${funding()!.name} · ${formatCurrency(funding()!.balance || 0, funding()!.currency || "GBP")} available` : "Set a direct debit account on this card"}</small></div>
                </div>
              </article>
            );
          }}</For>
        </div>
      </section>
    </Show>
  );
}
