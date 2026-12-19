import { createSignal, For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { AlertTriangle, ArrowRight, CalendarDays, Check, Pencil, WalletCards } from "lucide-solid";
import type { Wallet } from "../lib/types";
import { formatCurrency } from "../lib/format";
import { errorMessage, updateRecord } from "../lib/pocketbase";
import Modal from "./Modal";
import Notice from "./Notice";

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

function balanceToClear(card: Wallet): number {
  if (card.creditBalanceOverrideEnabled) return Math.max(0, Number(card.creditBalanceToClear) || 0);
  return Math.max(0, -(Number(card.balance) || 0));
}

export default function CreditCardBills(props: { wallets: Wallet[]; allWallets: Wallet[]; onUpdated: () => void }) {
  const [editingCard, setEditingCard] = createSignal<Wallet>();
  const [amount, setAmount] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const cards = () => props.wallets.filter((wallet) => wallet.accountType === "credit");
  const fundingAccount = (card: Wallet) => props.allWallets.find((wallet) => wallet.id === card.paymentWallet);

  function editBalance(card: Wallet) {
    setError("");
    setAmount(String(balanceToClear(card)));
    setEditingCard(card);
  }

  async function saveOverride(event: SubmitEvent) {
    event.preventDefault();
    const card = editingCard();
    if (!card) return;
    const entered = String(new FormData(event.currentTarget as HTMLFormElement).get("amount") ?? "").trim().replace(",", ".");
    const value = Number(entered);
    if (!entered || !Number.isFinite(value) || value < 0) {
      setError("Enter a valid amount of zero or more.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await updateRecord("wallets", card.id, { creditBalanceToClear: value, creditBalanceOverrideEnabled: true });
      setEditingCard(undefined);
      props.onUpdated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function resetOverride() {
    const card = editingCard();
    if (!card) return;
    setBusy(true);
    setError("");
    try {
      await updateRecord("wallets", card.id, { creditBalanceToClear: 0, creditBalanceOverrideEnabled: false });
      setEditingCard(undefined);
      props.onUpdated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Show when={cards().length > 0}>
        <section class="panel credit-bills-panel" aria-label="Credit card payments">
          <header class="panel-heading credit-bills-heading">
            <div><div class="eyebrow">UPCOMING PAYMENTS</div><h2>Credit card bills</h2></div>
            <A class="text-link" href="/wallets">Manage <ArrowRight size={12} aria-hidden="true" /></A>
          </header>
          <div class="credit-bills-grid">
            <For each={cards()}>{(card) => {
              const days = () => daysUntil(card.creditDueDate ?? "");
              const balance = () => balanceToClear(card);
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
                    <div class="credit-bill-balance-row">
                      <div class="credit-bill-balance"><small>Balance to clear</small><strong>{formatCurrency(balance(), card.currency || "GBP")}</strong></div>
                      <button class="credit-bill-edit" type="button" aria-label={`Edit balance to clear for ${card.name}`} title="Edit balance to clear" onClick={() => editBalance(card)}><Pencil size={13} aria-hidden="true" /></button>
                    </div>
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
      <Show when={editingCard()}>
        <Modal title={`Balance to clear · ${editingCard()!.name}`} onClose={() => setEditingCard(undefined)}>
          <form class="form-grid credit-bill-edit-form" onSubmit={(event) => void saveOverride(event)}>
            <label class="field field-wide">Amount to clear<div class="amount-currency-field"><input name="amount" type="number" min="0" step="0.01" required value={amount()} onInput={(event) => setAmount(event.currentTarget.value)} /><span>{(editingCard()!.currency || "GBP").toUpperCase()}</span></div></label>
            <p class="field-hint field-wide">This amount stays fixed until you reset it. Reset uses the card's full current balance.</p>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><Show when={editingCard()?.creditBalanceOverrideEnabled}><button class="button button-quiet" type="button" disabled={busy()} onClick={() => void resetOverride()}>Use full balance</button></Show><button class="button button-quiet" type="button" disabled={busy()} onClick={() => setEditingCard(undefined)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save amount"}</button></footer>
          </form>
        </Modal>
      </Show>
    </>
  );
}
