import { createEffect, createMemo, createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { useLocation, useNavigate, useSearchParams } from "@solidjs/router";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";
import CategoryIcon from "../components/CategoryIcon";
import SearchBar from "../components/SearchBar";
import WalletBadge from "../components/WalletBadge";
import CategoryPicker from "../components/CategoryPicker";
import { CalendarDays, ChevronLeft, ChevronRight, Filter, Trash2 } from "lucide-solid";
import { formatCurrency } from "../lib/format";
import { dateAtNoon, groupTransferTransactions, localDateInput, money, transactionSignedAmount, type TransactionView } from "../lib/finance";
import { createRecord, deleteRecord, errorMessage, listAllRecords, newSourceId, updateRecord } from "../lib/pocketbase";
import type { Category, Transaction, Wallet } from "../lib/types";

const PAGE_SIZE = 50;
type TransactionType = "expense" | "income" | "transfer";

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function dayHeading(date: string): string {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" }).format(parsed);
}

interface TransactionData {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
}

export default function Transactions() {
  const navigate = useNavigate();
  const location = useLocation<{ returnAfterTransaction?: boolean }>();
  const [searchParams] = useSearchParams();
  const [revision, setRevision] = createSignal(0);
  const [data] = createResource<TransactionData, number>(revision, async () => {
    const [transactions, wallets, categories] = await Promise.all([
      listAllRecords<Transaction>("transactions", "-date"),
      listAllRecords<Wallet>("wallets", "sortOrder"),
      listAllRecords<Category>("categories", "name"),
    ]);
    return { transactions, wallets, categories };
  });
  const [query, setQuery] = createSignal("");
  const [kind, setKind] = createSignal("all");
  const [walletId, setWalletId] = createSignal("all");
  const [categoryId, setCategoryId] = createSignal("all");
  const [entryCategoryId, setEntryCategoryId] = createSignal("");
  const [startDate, setStartDate] = createSignal("");
  const [endDate, setEndDate] = createSignal("");
  const [showFilters, setShowFilters] = createSignal(false);
  const [month, setMonth] = createSignal(monthKey(new Date()));
  const [page, setPage] = createSignal(1);
  const [dialog, setDialog] = createSignal(false);
  const [editing, setEditing] = createSignal<Transaction>();
  const [transferCounterpart, setTransferCounterpart] = createSignal<Transaction>();
  const [transactionType, setTransactionType] = createSignal<TransactionType>("expense");
  const [entryWalletId, setEntryWalletId] = createSignal("");
  const [transferFromWalletId, setTransferFromWalletId] = createSignal("");
  const [transferToWalletId, setTransferToWalletId] = createSignal("");
  const [transferFromAmount, setTransferFromAmount] = createSignal("");
  const [transferToAmount, setTransferToAmount] = createSignal("");
  const [transferToAmountOverridden, setTransferToAmountOverridden] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [descriptionValue, setDescriptionValue] = createSignal("");
  const [showDescriptionSuggestions, setShowDescriptionSuggestions] = createSignal(false);
  const [activeDescriptionSuggestion, setActiveDescriptionSuggestion] = createSignal(-1);
  let descriptionInput!: HTMLInputElement;
  let transferFromInput!: HTMLSelectElement;
  let modalHistoryEntry = false;
  let returnAfterTransaction = false;

  function closeEditor() {
    if (!dialog()) return;
    const returnToPreviousScreen = returnAfterTransaction;
    returnAfterTransaction = false;
    setDialog(false);
    setEditing(undefined);
    setTransferCounterpart(undefined);
    if (returnToPreviousScreen) {
      modalHistoryEntry = false;
      window.history.back();
    } else if (modalHistoryEntry) {
      modalHistoryEntry = false;
      window.history.back();
    }
  }

  function handleModalPopState() {
    if (!dialog()) return;
    modalHistoryEntry = false;
    returnAfterTransaction = false;
    setDialog(false);
    setEditing(undefined);
    setTransferCounterpart(undefined);
  }

  onMount(() => window.addEventListener("popstate", handleModalPopState));
  onCleanup(() => window.removeEventListener("popstate", handleModalPopState));

  const previousTitles = createMemo(() => {
    const titles = new Map<string, { name: string; count: number; latest: number }>();
    for (const transaction of data()?.transactions ?? []) {
      const name = transaction.name?.trim();
      if (!name || ["transfer", "expense", "income"].includes(name.toLocaleLowerCase())) continue;
      const key = name.toLocaleLowerCase();
      const current = titles.get(key);
      if (current) {
        current.count += 1;
        current.latest = Math.max(current.latest, new Date(transaction.date).getTime() || 0);
      } else {
        titles.set(key, { name, count: 1, latest: new Date(transaction.date).getTime() || 0 });
      }
    }
    return [...titles.values()]
      .sort((a, b) => b.count - a.count || b.latest - a.latest || a.name.localeCompare(b.name))
      .map((item) => item.name);
  });
  const descriptionSuggestions = createMemo(() => {
    const search = descriptionValue().trim().toLocaleLowerCase();
    if (!search || !showDescriptionSuggestions()) return [];
    const matching = previousTitles().filter((title) => title.toLocaleLowerCase().includes(search));
    return [
      ...matching.filter((title) => title.toLocaleLowerCase().startsWith(search)),
      ...matching.filter((title) => !title.toLocaleLowerCase().startsWith(search)),
    ].slice(0, 8);
  });

  function chooseDescriptionSuggestion(value: string) {
    setDescriptionValue(value);
    setActiveDescriptionSuggestion(-1);
    setShowDescriptionSuggestions(false);
    descriptionInput?.blur();
  }

  createEffect(() => {
    if (!dialog() || editing()) return;
    const type = transactionType();
    requestAnimationFrame(() => {
      if (type === "transfer") transferFromInput?.focus({ preventScroll: true });
      else descriptionInput?.focus({ preventScroll: true });
    });
  });

  const category = (id?: string) => data()?.categories.find((item) => item.id === id);
  const categoryName = (id?: string) => category(id)?.name || "Uncategorised";
  const suggestedCategoryIds = createMemo(() => {
    const description = descriptionValue().trim().toLocaleLowerCase();
    const type = transactionType();
    if (!description || type === "transfer") return [];

    const usage = new Map<string, { count: number; latest: number }>();
    for (const transaction of data()?.transactions ?? []) {
      if (transaction.transferId || transaction.income !== (type === "income")) continue;
      if (transaction.name.trim().toLocaleLowerCase() !== description || !transaction.category) continue;
      if (category(transaction.category)?.type !== type) continue;
      const current = usage.get(transaction.category);
      const latest = new Date(transaction.date).getTime() || 0;
      if (current) {
        current.count += 1;
        current.latest = Math.max(current.latest, latest);
      } else {
        usage.set(transaction.category, { count: 1, latest });
      }
    }

    return [...usage.entries()]
      .sort(([leftId, left], [rightId, right]) => right.count - left.count
        || right.latest - left.latest
        || (category(leftId)?.name ?? "").localeCompare(category(rightId)?.name ?? ""))
      .map(([id]) => id);
  });
  createEffect(() => {
    if (!dialog() || editing() || transactionType() === "transfer") return;
    if (!descriptionValue().trim()) return;
    const mostUsed = suggestedCategoryIds()[0];
    if (mostUsed) setEntryCategoryId(mostUsed);
  });
  const wallet = (id?: string) => data()?.wallets.find((item) => item.id === id);
  const wallets = () => data()?.wallets ?? [];
  const views = () => groupTransferTransactions(data()?.transactions ?? []);
  const viewWalletLabel = (view: TransactionView) => view.counterpart
    ? `${wallet(view.transaction.wallet)?.name || "Account"} → ${wallet(view.counterpart.wallet)?.name || "Account"}`
    : wallet(view.transaction.wallet)?.name || "No wallet";
  const viewCategoryName = (view: TransactionView) => view.counterpart ? "Transfer" : categoryName(view.transaction.category);
  const viewAmountLabel = (view: TransactionView) => view.counterpart
    ? `−${formatCurrency(Math.abs(view.transaction.amount), wallet(view.transaction.wallet)?.currency || "GBP")} → +${formatCurrency(Math.abs(view.counterpart.amount), wallet(view.counterpart.wallet)?.currency || "GBP")}`
    : formatCurrency(view.transaction.amount, wallet(view.transaction.wallet)?.currency || "GBP");
  const filtered = () => views().filter((view) => {
    const transaction = view.transaction;
    const isTransfer = Boolean(transaction.transferId);
    const searchText = `${transaction.name} ${transaction.note ?? ""} ${viewCategoryName(view)} ${viewWalletLabel(view)}`.toLowerCase();
    const transactionDate = transaction.date?.slice(0, 10) ?? "";
    const hasDateRange = Boolean(startDate() || endDate());
    const matchesMonth = hasDateRange || transactionDate.slice(0, 7) === month();
    const matchesKind = kind() === "all"
      || (kind() === "transfer" ? isTransfer : !isTransfer && (kind() === "income" ? transaction.income : !transaction.income));
    const matchesWallet = walletId() === "all"
      || transaction.wallet === walletId()
      || view.counterpart?.wallet === walletId();
    const matchesCategory = categoryId() === "all" || (!isTransfer && transaction.category === categoryId());
    return (!query() || searchText.includes(query().toLowerCase()))
      && matchesMonth
      && matchesKind
      && matchesWallet
      && matchesCategory
      && (!startDate() || transactionDate >= startDate())
      && (!endDate() || transactionDate <= endDate());
  });
  const totalPages = () => Math.max(1, Math.ceil(filtered().length / PAGE_SIZE));
  const visible = () => filtered().slice((page() - 1) * PAGE_SIZE, page() * PAGE_SIZE);
  const monthDate = () => {
    const [year, monthNumber] = month().split("-").map(Number);
    return new Date(year, (monthNumber || 1) - 1, 1);
  };
  const monthLabel = () => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(monthDate());
  const currentMonth = () => monthKey(new Date());
  function shiftMonth(delta: number) {
    const next = monthDate();
    next.setMonth(next.getMonth() + delta);
    setMonth(monthKey(next));
    setPage(1);
  }
  const dayGroups = createMemo(() => {
    const groups: { date: string; label: string; items: TransactionView[] }[] = [];
    for (const view of visible()) {
      const date = view.transaction.date?.slice(0, 10) ?? "";
      const last = groups[groups.length - 1];
      if (last && last.date === date) last.items.push(view);
      else groups.push({ date, label: dayHeading(date), items: [view] });
    }
    return groups;
  });
  const activeFilterCount = () => [kind() !== "all", walletId() !== "all", categoryId() !== "all", Boolean(startDate()), Boolean(endDate())].filter(Boolean).length;
  const transferFromWallet = () => wallet(transferFromWalletId());
  const transferToWallet = () => wallet(transferToWalletId());
  const selectableWallets = () => wallets().filter((item) => !item.archived || item.id === editing()?.wallet || item.id === transferCounterpart()?.wallet);

  function updateFilter<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setKind("all");
    setWalletId("all");
    setCategoryId("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
  }

  function openEditor(transaction?: Transaction, returnToPreviousScreen = false) {
    setError("");
    returnAfterTransaction = returnToPreviousScreen;
    const pair = transaction?.transferId
      ? (data()?.transactions ?? []).filter((item) => item.transferId === transaction.transferId)
      : [];
    const outgoing = pair.find((item) => !item.income) ?? transaction;
    const incoming = pair.find((item) => item.income && item.id !== outgoing?.id);
    setEditing(outgoing);
    setTransferCounterpart(incoming);
    setDescriptionValue(outgoing?.name ?? "");
    setShowDescriptionSuggestions(false);
    setActiveDescriptionSuggestion(-1);
    setEntryWalletId(transaction?.wallet ?? wallets().find((item) => !item.archived)?.id ?? "");
    setEntryCategoryId(transaction?.category ?? "");
    setTransactionType(transaction?.transferId ? "transfer" : transaction?.income ? "income" : "expense");
    setTransferFromWalletId(outgoing?.wallet ?? wallets().find((item) => !item.archived)?.id ?? "");
    setTransferToWalletId(incoming?.wallet ?? wallets().find((item) => !item.archived && item.id !== outgoing?.wallet)?.id ?? "");
    setTransferFromAmount(outgoing ? String(Math.abs(outgoing.amount)) : "");
    setTransferToAmount(incoming ? String(Math.abs(incoming.amount)) : outgoing ? String(Math.abs(outgoing.amount)) : "");
    setTransferToAmountOverridden(Boolean(incoming && Math.abs(incoming.amount) !== Math.abs(outgoing?.amount ?? 0)));
    if (!dialog() && !returnToPreviousScreen) {
      window.history.pushState(window.history.state, "", window.location.href);
      modalHistoryEntry = true;
    }
    setDialog(true);
  }

  createEffect(() => {
    if (searchParams.add !== "1" || data.loading || !data()) return;
    const returnToPreviousScreen = Boolean(location.state?.returnAfterTransaction);
    navigate("/transactions", { replace: true });
    if (!dialog()) openEditor(undefined, returnToPreviousScreen);
  });

  function changeTransactionType(next: TransactionType) {
    const previous = transactionType();
    if (next !== "transfer" && category(entryCategoryId())?.type !== next) setEntryCategoryId("");
    setTransactionType(next);
    if (next !== "transfer" || previous === "transfer") return;

    const available = wallets().filter((item) => !item.archived);
    const from = editing()?.wallet || available[0]?.id || "";
    const to = available.find((item) => item.id !== from)?.id || "";
    const startingAmount = editing() ? String(Math.abs(editing()!.amount)) : transferFromAmount();
    setTransferFromWalletId(from);
    setTransferToWalletId(to);
    setTransferFromAmount(startingAmount);
    setTransferToAmount(startingAmount);
    setTransferToAmountOverridden(false);
  }

  function selectTransferFrom(id: string) {
    setTransferFromWalletId(id);
    if (transferToWalletId() === id) {
      setTransferToWalletId(wallets().find((item) => !item.archived && item.id !== id)?.id ?? "");
      setTransferToAmount(transferFromAmount());
      setTransferToAmountOverridden(false);
    }
  }

  function selectTransferTo(id: string) {
    setTransferToWalletId(id);
    setTransferToAmount(transferFromAmount());
    setTransferToAmountOverridden(false);
  }

  function changeTransferFromAmount(value: string) {
    setTransferFromAmount(value);
    if (!transferToAmountOverridden()) setTransferToAmount(value);
  }

  function changeTransferToAmount(value: string) {
    setTransferToAmount(value);
    setTransferToAmountOverridden(true);
  }

  function parseTransferAmount(value: string): number {
    return Number(value.trim().replace(",", "."));
  }

  async function changeWalletBalances(deltas: Map<string, number>) {
    for (const [id, delta] of deltas) {
      if (!delta) continue;
      const current = wallet(id);
      if (current) await updateRecord("wallets", id, { balance: (current.balance || 0) + delta });
    }
  }

  function addDelta(deltas: Map<string, number>, id: string | undefined, delta: number) {
    if (id) deltas.set(id, (deltas.get(id) ?? 0) + delta);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const current = editing();
    const enteredName = String(form.get("name") ?? "").trim();
    const note = String(form.get("note") ?? "").trim();
    const date = dateAtNoon(String(form.get("date") ?? localDateInput()));
    const paid = form.has("paid");
    const priorRecords = [current, transferCounterpart()].filter((record): record is Transaction => Boolean(record));
    const deltas = new Map<string, number>();
    for (const record of priorRecords) {
      if (record.paid) addDelta(deltas, record.wallet, -record.amount);
    }
    setBusy(true);
    setError("");

    try {
      if (transactionType() === "transfer") {
        const fromId = transferFromWalletId();
        const toId = transferToWalletId();
        const fromAmount = parseTransferAmount(transferFromAmount());
        const toAmount = parseTransferAmount(transferToAmount());
        if (!fromId || !toId || fromId === toId) throw new Error("Choose two different accounts for this transfer.");
        if (!Number.isFinite(fromAmount) || fromAmount <= 0 || !Number.isFinite(toAmount) || toAmount <= 0) {
          throw new Error("Enter a positive amount for both accounts.");
        }

        const transferId = current?.transferId || newSourceId();
        const transferName = current?.transferId ? current.name || "Transfer" : "Transfer";
        const shared = { name: transferName, note, date, paid, transferId, category: "", budget: "", objective: "", recurring: null };
        const outgoingData = { ...shared, amount: -Math.abs(fromAmount), income: false, wallet: fromId };
        const incomingData = { ...shared, amount: Math.abs(toAmount), income: true, wallet: toId };

        if (current) {
          await updateRecord("transactions", current.id, outgoingData);
          if (transferCounterpart()) {
            await updateRecord("transactions", transferCounterpart()!.id, incomingData);
          } else {
            await createRecord("transactions", { ...incomingData, sourceId: newSourceId() });
          }
        } else {
          await createRecord("transactions", { ...outgoingData, sourceId: newSourceId() });
          await createRecord("transactions", { ...incomingData, sourceId: newSourceId() });
        }

        if (paid) {
          addDelta(deltas, fromId, -Math.abs(fromAmount));
          addDelta(deltas, toId, Math.abs(toAmount));
        }
      } else {
        const income = transactionType() === "income";
        const amount = transactionSignedAmount(money(form.get("amount")), income);
        const selectedWallet = String(form.get("wallet") ?? "");
        const selectedCategory = String(form.get("category") ?? "");
        const name = enteredName || (selectedCategory ? categoryName(selectedCategory) : income ? "Income" : "Expense");
        const recordData: Record<string, unknown> = {
          name,
          amount,
          note,
          date,
          income,
          paid,
          wallet: selectedWallet,
          category: selectedCategory,
          transferId: "",
        };
        if (current) await updateRecord("transactions", current.id, recordData);
        else await createRecord("transactions", { ...recordData, sourceId: newSourceId() });
        if (transferCounterpart()) await deleteRecord("transactions", transferCounterpart()!.id);
        if (paid) addDelta(deltas, selectedWallet, amount);
      }

      await changeWalletBalances(deltas);
      closeEditor();
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function remove(transaction: Transaction) {
    const records = transaction.transferId
      ? (data()?.transactions ?? []).filter((item) => item.transferId === transaction.transferId)
      : [transaction];
    const description = transaction.transferId ? "this transfer and both account entries" : `“${transaction.name}”`;
    if (!window.confirm(`Delete ${description}? Wallet balances will be reversed.`)) return;
    setError("");
    try {
      await Promise.all(records.map((record) => deleteRecord("transactions", record.id)));
      if (records.some((record) => record.id === editing()?.id)) {
        closeEditor();
      }
      const deltas = new Map<string, number>();
      for (const record of records) {
        if (record.paid) addDelta(deltas, record.wallet, -record.amount);
      }
      try {
        await changeWalletBalances(deltas);
      } catch (reason) {
        setError(`Record deleted, but wallet balance update failed: ${errorMessage(reason)}`);
      }
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <section class="page transactions-page">
      <Show when={error()}><Notice tone="error" title="Transaction update" message={error()} /></Show>
      <section class="panel page-panel">
        <div class="month-nav" role="group" aria-label="Month navigation">
          <button class="button button-quiet button-small month-nav-step" type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}><ChevronLeft size={16} aria-hidden="true" /></button>
          <div class="month-nav-center">
            <span class="month-nav-label" aria-live="polite">{monthLabel()}</span>
            <Show when={month() !== currentMonth()}><button class="button button-quiet button-small month-nav-today" type="button" onClick={() => { setMonth(currentMonth()); setPage(1); }}>This month</button></Show>
          </div>
          <button class="button button-quiet button-small month-nav-step" type="button" aria-label="Next month" onClick={() => shiftMonth(1)}><ChevronRight size={16} aria-hidden="true" /></button>
        </div>
        <div class="toolbar transaction-toolbar">
          <div class="transaction-search-row">
            <SearchBar value={query()} onInput={(value) => updateFilter(setQuery, value)} placeholder="Search transactions" />
            <button class="button button-quiet filter-toggle" type="button" aria-expanded={showFilters()} aria-controls="transaction-filters" onClick={() => setShowFilters((value) => !value)}>
              <Filter size={15} aria-hidden="true" /><span>Filters</span>
              <Show when={activeFilterCount() > 0}><span class="filter-count">{activeFilterCount()}</span></Show>
            </button>
          </div>
          <div id="transaction-filters" class="transaction-filter-panel" hidden={!showFilters()}>
            <label class="select-filter"><span class="sr-only">Transaction type</span><select value={kind()} onChange={(event) => updateFilter(setKind, event.currentTarget.value)}><option value="all">All activity</option><option value="expense">Expenses</option><option value="income">Income</option><option value="transfer">Transfers</option></select></label>
            <label class="select-filter"><span class="sr-only">Wallet</span><select value={walletId()} onChange={(event) => updateFilter(setWalletId, event.currentTarget.value)}><option value="all">All wallets</option><For each={data()?.wallets ?? []}>{(item) => <option value={item.id}>{item.name}</option>}</For></select></label>
            <label class="select-filter"><span class="sr-only">Category</span><select value={categoryId()} onChange={(event) => updateFilter(setCategoryId, event.currentTarget.value)}><option value="all">All categories</option><For each={data()?.categories ?? []}>{(item) => <option value={item.id}>{item.name}</option>}</For></select></label>
            <div class="date-filter-pair" role="group" aria-label="Transaction date range">
              <label class="date-picker-field"><input class={`date-picker-input ${startDate() ? "has-date" : ""}`} aria-label="From date" type="date" value={startDate()} onInput={(event) => updateFilter(setStartDate, event.currentTarget.value)} /><Show when={!startDate()}><span class="date-picker-placeholder">From date</span></Show><CalendarDays class="date-picker-icon" size={16} aria-hidden="true" /></label>
              <label class="date-picker-field"><input class={`date-picker-input ${endDate() ? "has-date" : ""}`} aria-label="To date" type="date" value={endDate()} onInput={(event) => updateFilter(setEndDate, event.currentTarget.value)} /><Show when={!endDate()}><span class="date-picker-placeholder">To date</span></Show><CalendarDays class="date-picker-icon" size={16} aria-hidden="true" /></label>
            </div>
            <Show when={activeFilterCount() > 0}><button class="filter-reset" type="button" onClick={clearFilters}>Clear filters</button></Show>
          </div>
        </div>
        <Show when={!data.loading} fallback={<Spinner label="Loading transactions" />}>
          <Show when={visible().length > 0} fallback={<div class="empty-state"><Show when={data.error} fallback={<><span class="empty-mark">↕</span><strong>{filtered().length ? "No transactions on this page" : "No transactions found"}</strong><p>Clear filters or add a transaction to get started.</p></>}><strong>Could not load transactions</strong><p>{errorMessage(data.error)}</p></Show></div>}>
            <div class="table-scroll transaction-desktop-table"><table class="data-table"><thead><tr><th>Transaction</th><th>Wallet</th><th>Status</th><th>Amount</th><th><span class="sr-only">Actions</span></th></tr></thead>
              <tbody><For each={dayGroups()}>{(group) => <>
                <tr class="transaction-day-row"><td colSpan={5}><span class="transaction-day-divider"><span class="day-rule" aria-hidden="true" /><span class="transaction-day-label">{group.label || group.date}</span><span class="day-rule" aria-hidden="true" /></span></td></tr>
                <For each={group.items}>{(view) => {
                  const transaction = view.transaction;
                  const isTransfer = Boolean(transaction.transferId);
                  const paid = transaction.paid && (view.counterpart?.paid ?? true);
                  return <tr>
                    <td><span class="table-identity"><CategoryIcon label={viewCategoryName(view)} icon={isTransfer ? "arrow-right-left" : category(transaction.category)?.icon} size={16} /><span class="table-copy"><strong>{transaction.name}</strong><small>{viewCategoryName(view)}{transaction.note ? ` · ${transaction.note}` : ""}</small></span></span></td>
                    <td><Show when={view.counterpart} fallback={<WalletBadge name={wallet(transaction.wallet)?.name} colour={wallet(transaction.wallet)?.colour} compact />}><div class="wallet-pair"><WalletBadge name={wallet(transaction.wallet)?.name} colour={wallet(transaction.wallet)?.colour} compact /><span class="wallet-pair-arrow" aria-hidden="true">→</span><WalletBadge name={wallet(view.counterpart?.wallet)?.name} colour={wallet(view.counterpart?.wallet)?.colour} compact /></div></Show></td>
                    <td><span class={`status-pill ${paid ? "" : "status-muted"}`}>{paid ? "Paid" : "Pending"}</span></td>
                    <td class={`table-money ${isTransfer ? "transfer-amount-label" : transaction.income ? "amount-positive" : "amount-negative"}`}>{viewAmountLabel(view)}</td>
                    <td class="row-actions"><button class="button button-quiet button-small" type="button" onClick={() => openEditor(transaction)}>Edit</button></td>
                  </tr>;
                }}</For>
              </>}</For></tbody>
            </table></div>
            <div class="transaction-mobile-list"><For each={dayGroups()}>{(group) => <>
              <div class="transaction-day-heading"><span class="day-rule" aria-hidden="true" /><span class="transaction-day-label">{group.label || group.date}</span><span class="day-rule" aria-hidden="true" /></div>
              <For each={group.items}>{(view) => {
                const transaction = view.transaction;
                const isTransfer = Boolean(transaction.transferId);
                const paid = transaction.paid && (view.counterpart?.paid ?? true);
                return <div class="mobile-transaction-entry">
                  <button class="mobile-transaction-card" type="button" onClick={() => openEditor(transaction)} aria-label={`Edit ${isTransfer ? "transfer" : transaction.name}`}>
                    <span class="mobile-transaction-heading">
                      <span class="mobile-transaction-identity"><CategoryIcon label={viewCategoryName(view)} icon={isTransfer ? "arrow-right-left" : category(transaction.category)?.icon} colour={category(transaction.category)?.colour} size={17} /><span class="mobile-transaction-name"><strong>{transaction.name}</strong><small>{viewCategoryName(view)}</small></span></span>
                      <strong class={`mobile-transaction-amount ${isTransfer ? "transfer-amount-label" : transaction.income ? "amount-positive" : "amount-negative"}`}>{viewAmountLabel(view)}</strong>
                    </span>
                    <span class="mobile-transaction-meta"><span><small>{isTransfer ? "Accounts" : "Wallet"}</small><Show when={view.counterpart} fallback={<WalletBadge name={wallet(transaction.wallet)?.name} colour={wallet(transaction.wallet)?.colour} compact />}><span class="wallet-pair"><WalletBadge name={wallet(transaction.wallet)?.name} colour={wallet(transaction.wallet)?.colour} compact /><span class="wallet-pair-arrow" aria-hidden="true">→</span><WalletBadge name={wallet(view.counterpart?.wallet)?.name} colour={wallet(view.counterpart?.wallet)?.colour} compact /></span></Show></span><span><small>Status</small><strong><span class={`status-pill ${paid ? "" : "status-muted"}`}>{paid ? "Paid" : "Pending"}</span></strong></span></span>
                    <Show when={transaction.note}><span class="mobile-transaction-note">{transaction.note}</span></Show>
                    <span class="mobile-card-hint">Tap transaction to edit <span aria-hidden="true">↗</span></span>
                  </button>
                </div>;
              }}</For>
            </>}</For></div>
            <div class="pagination"><span>Showing {Math.min(filtered().length, (page() - 1) * PAGE_SIZE + 1)}–{Math.min(filtered().length, page() * PAGE_SIZE)} of {filtered().length}</span><div><button class="button button-quiet button-small" type="button" disabled={page() <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><span>Page {page()} of {totalPages()}</span><button class="button button-quiet button-small" type="button" disabled={page() >= totalPages()} onClick={() => setPage((value) => Math.min(totalPages(), value + 1))}>Next</button></div></div>
          </Show>
        </Show>
      </section>
      <Show when={dialog()}>
        <Modal
          title={editing() ? transactionType() === "transfer" ? "Edit transfer" : "Edit transaction" : transactionType() === "transfer" ? "New transfer" : transactionType() === "income" ? "Add income" : "Add expense"}
          onClose={closeEditor}
          headerAction={editing() ? <button class="icon-button icon-button-danger" type="button" aria-label={transactionType() === "transfer" ? "Delete transfer" : "Delete transaction"} title={transactionType() === "transfer" ? "Delete transfer" : "Delete transaction"} onClick={() => { const transaction = editing(); if (transaction) void remove(transaction); }}><Trash2 size={16} aria-hidden="true" /></button> : undefined}
        >
          <form class="form-grid" onSubmit={(event) => void save(event)}>
            <div class="transaction-type-tabs field-wide" role="group" aria-label="Transaction type">
              <button class={`transaction-type-tab tab-expense ${transactionType() === "expense" ? "active" : ""}`} type="button" aria-pressed={transactionType() === "expense"} onClick={() => changeTransactionType("expense")}><span aria-hidden="true">−</span> Expense</button>
              <button class={`transaction-type-tab tab-income ${transactionType() === "income" ? "active" : ""}`} type="button" aria-pressed={transactionType() === "income"} onClick={() => changeTransactionType("income")}><span aria-hidden="true">＋</span> Income</button>
              <button class={`transaction-type-tab tab-transfer ${transactionType() === "transfer" ? "active" : ""}`} type="button" aria-pressed={transactionType() === "transfer"} onClick={() => changeTransactionType("transfer")}><span aria-hidden="true">⇄</span> Transfer</button>
            </div>
            <Show when={transactionType() !== "transfer"}>
              <div class="field field-wide">
                <span>Description <small class="field-optional">optional</small></span>
                <div class="description-autocomplete" onFocusOut={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setShowDescriptionSuggestions(false);
                }}>
                  <input
                    ref={descriptionInput}
                    name="name"
                    type="text"
                    aria-label="Description (optional)"
                    autocomplete="off"
                    maxlength="255"
                    value={descriptionValue()}
                    placeholder="e.g. Weekly groceries"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={descriptionSuggestions().length > 0}
                    aria-controls="previous-description-suggestions"
                    aria-activedescendant={activeDescriptionSuggestion() >= 0 ? `previous-description-option-${activeDescriptionSuggestion()}` : undefined}
                    onFocus={() => { if (descriptionValue().trim()) setShowDescriptionSuggestions(true); }}
                    onInput={(event) => {
                      setDescriptionValue(event.currentTarget.value);
                      setShowDescriptionSuggestions(true);
                      setActiveDescriptionSuggestion(-1);
                    }}
                    onKeyDown={(event) => {
                      const suggestions = descriptionSuggestions();
                      if (event.key === "ArrowDown" && suggestions.length > 0) {
                        event.preventDefault();
                        setActiveDescriptionSuggestion((index) => Math.min(index + 1, suggestions.length - 1));
                      } else if (event.key === "ArrowUp" && suggestions.length > 0) {
                        event.preventDefault();
                        setActiveDescriptionSuggestion((index) => Math.max(index - 1, 0));
                      } else if (event.key === "Enter" && activeDescriptionSuggestion() >= 0) {
                        event.preventDefault();
                        chooseDescriptionSuggestion(suggestions[activeDescriptionSuggestion()]);
                      } else if (event.key === "Escape") {
                        setShowDescriptionSuggestions(false);
                        setActiveDescriptionSuggestion(-1);
                      }
                    }}
                  />
                  <Show when={descriptionSuggestions().length > 0}>
                    <div class="description-suggestions" id="previous-description-suggestions" role="listbox" aria-label="Previous descriptions">
                      <For each={descriptionSuggestions()}>{(suggestion, index) => (
                        <button
                          id={`previous-description-option-${index()}`}
                          class={`description-suggestion ${activeDescriptionSuggestion() === index() ? "active" : ""}`}
                          type="button"
                          role="option"
                          aria-selected={activeDescriptionSuggestion() === index()}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => chooseDescriptionSuggestion(suggestion)}
                        >{suggestion}</button>
                      )}</For>
                    </div>
                  </Show>
                </div>
              </div>
            </Show>
            <label class="field">Date<input name="date" type="date" required value={localDateInput(editing()?.date)} /></label>
            <Show when={transactionType() !== "transfer"}>
              <label class="field">{transactionType() === "income" ? "Income amount" : "Expense amount"}<input name="amount" type="number" min="0.01" step="0.01" required value={Math.abs(editing()?.amount ?? 0) || ""} placeholder="0.00" /></label>
              <label class="field">{transactionType() === "income" ? "To account" : "From account"}<select name="wallet" value={entryWalletId()} onChange={(event) => setEntryWalletId(event.currentTarget.value)}><option value="">No wallet</option><For each={data()?.wallets ?? []}>{(item) => <option value={item.id}>{item.name} · {(item.currency || "GBP").toUpperCase()}</option>}</For></select><WalletBadge name={wallet(entryWalletId())?.name} colour={wallet(entryWalletId())?.colour} compact /></label>
              <div class="field field-wide"><span>{transactionType() === "income" ? "Income category" : "Expense category"}</span><CategoryPicker categories={data()?.categories ?? []} value={entryCategoryId()} type={transactionType() as "expense" | "income"} suggestedCategoryIds={suggestedCategoryIds()} onChange={setEntryCategoryId} /></div>
            </Show>
            <Show when={transactionType() === "transfer"}>
              <div class="transfer-fields field-wide">
                <p class="transfer-help">Currency follows each account. Receiving amount mirrors the sender until you edit it.</p>
                <section class="transfer-leg">
                  <h3>From account</h3>
                  <label class="field">Account<select ref={transferFromInput} required value={transferFromWalletId()} onChange={(event) => selectTransferFrom(event.currentTarget.value)}><option value="">Choose account</option><For each={selectableWallets()}>{(item) => <option value={item.id}>{item.name} · {(item.currency || "GBP").toUpperCase()}</option>}</For></select><WalletBadge name={transferFromWallet()?.name ?? "Choose account"} colour={transferFromWallet()?.colour} compact /></label>
                  <label class="field">Amount<div class="amount-currency-field"><input type="text" inputmode="decimal" required value={transferFromAmount()} onInput={(event) => changeTransferFromAmount(event.currentTarget.value)} placeholder="0.00" /><span>{(transferFromWallet()?.currency || "GBP").toUpperCase()}</span></div></label>
                </section>
                <section class="transfer-leg">
                  <h3>To account</h3>
                  <label class="field">Account<select required value={transferToWalletId()} onChange={(event) => selectTransferTo(event.currentTarget.value)}><option value="">Choose different account</option><For each={selectableWallets().filter((item) => item.id !== transferFromWalletId())}>{(item) => <option value={item.id}>{item.name} · {(item.currency || "GBP").toUpperCase()}</option>}</For></select><WalletBadge name={transferToWallet()?.name ?? "Choose account"} colour={transferToWallet()?.colour} compact /></label>
                  <label class="field">Amount<div class="amount-currency-field"><input type="text" inputmode="decimal" required value={transferToAmount()} onInput={(event) => changeTransferToAmount(event.currentTarget.value)} placeholder="0.00" /><span>{(transferToWallet()?.currency || "GBP").toUpperCase()}</span></div></label>
                  <Show when={transferToAmountOverridden()}><button class="transfer-match-button" type="button" onClick={() => { setTransferToAmount(transferFromAmount()); setTransferToAmountOverridden(false); }}>Match sender amount</button></Show>
                </section>
              </div>
            </Show>
            <label class="field field-wide">Note<textarea name="note" rows="3" maxlength="10000" value={editing()?.note ?? ""} placeholder="Optional details" /></label>
            <label class="field-check field-wide"><input name="paid" type="checkbox" checked={editing() ? Boolean(editing()?.paid && (!transferCounterpart() || transferCounterpart()?.paid)) : true} /> {transactionType() === "income" ? "Mark as received" : transactionType() === "transfer" ? "Mark as completed" : "Mark as paid"}</label>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={closeEditor}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : transactionType() === "transfer" ? "Save transfer" : transactionType() === "income" ? "Save income" : "Save expense"}</button></footer>
          </form>
        </Modal>
      </Show>
    </section>
  );
}
