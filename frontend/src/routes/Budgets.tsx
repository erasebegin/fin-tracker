import { createResource, createSignal, For, Show } from "solid-js";
import { ChartNoAxesCombined } from "lucide-solid";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";
import { formatCurrency } from "../lib/format";
import { money, periodStart } from "../lib/finance";
import { createRecord, deleteRecord, errorMessage, listAllRecords, newSourceId, updateRecord } from "../lib/pocketbase";
import type { Budget, Category, Transaction, Wallet } from "../lib/types";

interface BudgetData { budgets: Budget[]; transactions: Transaction[]; categories: Category[]; wallets: Wallet[] }

export default function Budgets() {
  const [revision, setRevision] = createSignal(0);
  const [data] = createResource<BudgetData, number>(revision, async () => {
    const [budgets, transactions, categories, wallets] = await Promise.all([
      listAllRecords<Budget>("budgets", "name"),
      listAllRecords<Transaction>("transactions", "-date"),
      listAllRecords<Category>("categories", "name"),
      listAllRecords<Wallet>("wallets", "sortOrder"),
    ]);
    return { budgets, transactions, categories, wallets };
  });
  const [dialog, setDialog] = createSignal(false);
  const [editing, setEditing] = createSignal<Budget>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const wallet = (id?: string) => data()?.wallets.find((item) => item.id === id);
  const category = (id?: string) => data()?.categories.find((item) => item.id === id);
  const spent = (budget: Budget) => (data()?.transactions ?? []).filter((transaction) => {
    const date = new Date(transaction.date);
    return !transaction.income
      && !transaction.transferId
      && date >= periodStart(budget.period)
      && date <= new Date()
      && (!budget.category || budget.category === transaction.category)
      && (!budget.wallet || budget.wallet === transaction.wallet)
      && (!transaction.wallet || wallet(transaction.wallet)?.currency?.toUpperCase() === currency(budget).toUpperCase());
  }).reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
  const remaining = (budget: Budget) => budget.amount - spent(budget);
  const percentage = (budget: Budget) => budget.amount > 0 ? Math.min(100, (spent(budget) / budget.amount) * 100) : 0;
  const currency = (budget: Budget) => wallet(budget.wallet)?.currency || "GBP";

  function openEditor(budget?: Budget) {
    setError("");
    setEditing(budget);
    setDialog(true);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const current = editing();
    const dataToSave: Record<string, unknown> = {
      name: String(form.get("name") ?? "").trim(),
      amount: money(form.get("amount")),
      period: String(form.get("period") ?? "monthly"),
      category: String(form.get("category") ?? ""),
      wallet: String(form.get("wallet") ?? ""),
    };
    if (!current) dataToSave.sourceId = newSourceId();
    setBusy(true);
    setError("");
    try {
      if (current) await updateRecord("budgets", current.id, dataToSave);
      else await createRecord("budgets", dataToSave);
      setDialog(false);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function remove(budget: Budget) {
    if (!window.confirm(`Delete budget “${budget.name}”?`)) return;
    try {
      await deleteRecord("budgets", budget.id);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <section class="page">
      <Show when={error()}><Notice tone="error" title="Budget action failed" message={error()} /></Show>
      <Show when={data.loading} fallback={
        <Show when={(data()?.budgets.length ?? 0) > 0} fallback={<section class="panel"><div class="empty-state"><Show when={data.error} fallback={<><span class="empty-mark">▤</span><strong>No budgets yet</strong><p>Create a budget to track spending by category, wallet, or period.</p></>}><strong>Could not load budgets</strong><p>{errorMessage(data.error)}</p></Show></div></section>}>
          <div class="budget-grid"><For each={data()?.budgets ?? []}>{(budget) => <article class="panel budget-card">
            <div class="budget-card-top"><div><div class="eyebrow">{budget.period} budget</div><h2>{budget.name}</h2></div><div class="row-actions"><button class="button button-quiet button-small" type="button" onClick={() => openEditor(budget)}>Edit</button><button class="button button-danger button-small" type="button" onClick={() => void remove(budget)}>Delete</button></div></div>
            <p class="budget-scope">{category(budget.category)?.name || "All categories"}{budget.wallet ? ` · ${wallet(budget.wallet)?.name ?? "Wallet"}` : " · All wallets"}</p>
            <div class="budget-numbers"><strong>{formatCurrency(spent(budget), currency(budget))}</strong><span>of {formatCurrency(budget.amount, currency(budget))}</span></div>
            <div class={`progress-track ${remaining(budget) < 0 ? "progress-over" : ""}`} role="progressbar" aria-label={`${budget.name} used`} aria-valuenow={Math.round(percentage(budget))} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${percentage(budget)}%` }} /></div>
            <div class="budget-foot"><span>{remaining(budget) < 0 ? `${formatCurrency(Math.abs(remaining(budget)), currency(budget))} over budget` : `${formatCurrency(remaining(budget), currency(budget))} remaining`}</span><strong>{Math.round(budget.amount > 0 ? (spent(budget) / budget.amount) * 100 : 0)}%</strong></div>
          </article>}</For></div>
        </Show>
      }><Spinner label="Loading budgets" /></Show>
      <Show when={dialog()}>
        <Modal title={editing() ? "Edit budget" : "New budget"} onClose={() => setDialog(false)}>
          <form class="form-grid" onSubmit={(event) => void save(event)}>
            <label class="field field-wide">Budget name<input name="name" required maxlength="255" value={editing()?.name ?? ""} placeholder="e.g. Monthly groceries" /></label>
            <label class="field">Limit amount<input name="amount" type="number" min="0.01" step="0.01" required value={editing()?.amount ?? ""} placeholder="0.00" /></label>
            <label class="field">Period<select name="period" value={editing()?.period ?? "monthly"}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
            <label class="field">Category<select name="category" value={editing()?.category ?? ""}><option value="">All categories</option><For each={data()?.categories ?? []}>{(item) => <option value={item.id}>{item.name}</option>}</For></select></label>
            <label class="field">Wallet<select name="wallet" value={editing()?.wallet ?? ""}><option value="">All wallets</option><For each={data()?.wallets ?? []}>{(item) => <option value={item.id}>{item.name}</option>}</For></select></label>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={() => setDialog(false)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save budget"}</button></footer>
          </form>
        </Modal>
      </Show>
      <button class="floating-add-transaction floating-page-action" type="button" onClick={() => openEditor()} aria-label="Add budget" title="Add budget">
        <ChartNoAxesCombined size={21} strokeWidth={2.2} aria-hidden="true" />
        <span>New budget</span>
      </button>
    </section>
  );
}
