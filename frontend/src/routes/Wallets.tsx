import { createResource, createSignal, For, Show } from "solid-js";
import { Archive, ArchiveRestore, Pencil, Settings, Trash2 } from "lucide-solid";
import Modal from "../components/Modal";
import WalletBalanceMenu from "../components/WalletBalanceMenu";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";
import { formatCurrency, normalizeColour } from "../lib/format";
import { dateAtNoon, localDateInput, money } from "../lib/finance";
import { createRecord, deleteRecord, errorMessage, listAllRecords, newSourceId, updateRecord } from "../lib/pocketbase";
import type { Wallet } from "../lib/types";

export default function Wallets() {
  const [revision, setRevision] = createSignal(0);
  const [wallets] = createResource(revision, () => listAllRecords<Wallet>("wallets", "sortOrder"));
  const [query, setQuery] = createSignal("");
  const [dialog, setDialog] = createSignal(false);
  const [settingsDialog, setSettingsDialog] = createSignal(false);
  const [editing, setEditing] = createSignal<Wallet>();
  const [accountType, setAccountType] = createSignal<Wallet["accountType"]>("debit");
  const [balanceTarget, setBalanceTarget] = createSignal<{ wallet: Wallet; anchor: HTMLElement }>();
  const [showArchived, setShowArchived] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const filtered = () => (wallets() ?? []).filter((wallet) =>
    wallet.name.toLowerCase().includes(query().toLowerCase()) && Boolean(wallet.archived) === showArchived(),
  );

  function openEditor(wallet?: Wallet) {
    setError("");
    setEditing(wallet);
    setAccountType(wallet?.accountType ?? "debit");
    setDialog(true);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const current = editing();
    const data: Record<string, unknown> = {
      name: String(form.get("name") ?? "").trim(),
      currency: String(form.get("currency") ?? "GBP"),
      balance: money(form.get("balance")),
      icon: String(form.get("icon") ?? "").trim(),
      colour: String(form.get("colour") ?? "#d8e9df"),
      archived: form.has("archived"),
      sortOrder: current?.sortOrder ?? (wallets()?.length ?? 0),
      accountType: accountType(),
      creditDueDate: accountType() === "credit" ? dateAtNoon(String(form.get("creditDueDate"))) : "",
      paymentWallet: accountType() === "credit" ? String(form.get("paymentWallet") ?? "") : "",
    };
    if (!current) data.sourceId = newSourceId();
    setBusy(true);
    setError("");
    try {
      if (current) await updateRecord("wallets", current.id, data);
      else await createRecord("wallets", data);
      setDialog(false);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive(wallet: Wallet) {
    try {
      await updateRecord("wallets", wallet.id, { archived: !wallet.archived });
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  async function remove(wallet: Wallet) {
    if (!window.confirm(`Delete “${wallet.name}”? Transactions linked to it will keep their records.`)) return;
    try {
      await deleteRecord("wallets", wallet.id);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <section class="page">
      <Show when={error()}><Notice tone="error" title="Wallet action failed" message={error()} /></Show>
      <section class="balance-grid wallet-summary">
        <article class="balance-card"><div class="eyebrow">ACTIVE WALLETS</div><div class="balance-value">{(wallets() ?? []).filter((wallet) => !wallet.archived).length}</div><div class="card-detail">Accounts in your workspace</div></article>
        <article class="balance-card"><div class="eyebrow">CURRENCIES</div><div class="balance-value">{new Set((wallets() ?? []).filter((wallet) => !wallet.archived).map((wallet) => wallet.currency || "GBP")).size}</div><div class="card-detail">Each wallet keeps its own currency</div></article>
      </section>
      <section class="panel page-panel">
        <div class="toolbar">
          <label class="search-field"><span aria-hidden="true">⌕</span><input type="search" value={query()} placeholder="Search wallets" onInput={(event) => setQuery(event.currentTarget.value)} /></label>
          <button class="icon-button wallet-settings-button" type="button" aria-label="Wallet settings" title="Wallet settings" onClick={() => setSettingsDialog(true)}><Settings size={16} aria-hidden="true" /></button>
        </div>
        <Show when={!wallets.loading} fallback={<Spinner label="Loading wallets" />}>
          <Show when={filtered().length > 0} fallback={<div class="empty-state"><Show when={wallets.error} fallback={<><span class="empty-mark">▣</span><strong>{showArchived() ? "No archived wallets" : "No wallets yet"}</strong><p>Add an account to start tracking balances.</p></>}><strong>Could not load wallets</strong><p>{errorMessage(wallets.error)}</p></Show></div>}>
            <div class="table-scroll wallet-table-scroll"><table class="data-table wallet-table"><thead><tr><th>Wallet</th><th>Currency</th><th>Balance</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
              <tbody><For each={filtered()}>{(wallet) => <tr>
                <td><button class="table-identity wallet-row-button" type="button" aria-label={`Account actions for ${wallet.name}`} onClick={(event) => setBalanceTarget({ wallet, anchor: event.currentTarget })}><span class="wallet-mark" style={{ "--wallet-colour": normalizeColour(wallet.colour) }}>{wallet.icon || wallet.name.slice(0, 1)}</span><strong>{wallet.name}</strong></button></td>
                <td data-label="Currency">{(wallet.currency || "GBP").toUpperCase()}</td>
                <td data-label="Balance" class="table-money">{formatCurrency(wallet.balance || 0, wallet.currency || "GBP")}</td>
                <td data-label="Status"><span class={`status-pill ${wallet.archived ? "status-muted" : ""}`}>{wallet.archived ? "Archived" : "Active"}</span></td>
                <td class="row-actions"><div class="wallet-row-actions">
                  <button class="icon-button wallet-row-action" type="button" aria-label={`Edit ${wallet.name}`} title={`Edit ${wallet.name}`} onClick={() => openEditor(wallet)}><Pencil size={14} aria-hidden="true" /></button>
                  <button class="icon-button wallet-row-action" type="button" aria-label={`${wallet.archived ? "Restore" : "Archive"} ${wallet.name}`} title={`${wallet.archived ? "Restore" : "Archive"} ${wallet.name}`} onClick={() => void toggleArchive(wallet)}>{wallet.archived ? <ArchiveRestore size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}</button>
                  <button class="icon-button icon-button-danger wallet-row-action" type="button" aria-label={`Delete ${wallet.name}`} title={`Delete ${wallet.name}`} onClick={() => void remove(wallet)}><Trash2 size={14} aria-hidden="true" /></button>
                </div></td>
              </tr>}</For></tbody>
            </table></div>
          </Show>
        </Show>
      </section>
      <Show when={settingsDialog()}>
        <Modal title="Wallet settings" onClose={() => setSettingsDialog(false)}>
          <div class="wallet-settings-actions">
            <button class="button button-primary" type="button" onClick={() => { setSettingsDialog(false); openEditor(); }}>＋ Add wallet</button>
            <button class="button button-quiet" type="button" onClick={() => setShowArchived((value) => !value)}>{showArchived() ? "Show active wallets" : "Show archived wallets"}</button>
          </div>
        </Modal>
      </Show>
      <Show when={dialog()}>
        <Modal title={editing() ? "Edit wallet" : "Add wallet"} onClose={() => setDialog(false)}>
          <form class="form-grid" onSubmit={(event) => void save(event)}>
            <label class="field field-wide">Wallet name<input name="name" required maxlength="255" value={editing()?.name ?? ""} placeholder="e.g. Everyday account" /></label>
            <label class="field">Currency<select name="currency" value={(editing()?.currency || "GBP").toUpperCase()}><option value="GBP">GBP · British pound</option><option value="EUR">EUR · Euro</option><option value="USD">USD · US dollar</option><option value="CAD">CAD · Canadian dollar</option><option value="AUD">AUD · Australian dollar</option></select></label>
            <label class="field">Current balance<input name="balance" type="number" step="0.01" value={editing()?.balance ?? 0} /></label>
            <label class="field">Account type<select name="accountType" value={accountType()} onChange={(event) => setAccountType(event.currentTarget.value as Wallet["accountType"])}><option value="debit">Debit</option><option value="credit">Credit</option><option value="other">Other</option></select></label>
            <Show when={accountType() === "credit"}>
              <label class="field">Next payment due<input name="creditDueDate" type="date" required value={editing()?.creditDueDate ? localDateInput(editing()!.creditDueDate) : ""} /></label>
              <label class="field field-wide">Direct debit account<select name="paymentWallet" required value={editing()?.paymentWallet ?? ""}>
                <option value="" disabled>Select funding account</option>
                <For each={(wallets() ?? []).filter((wallet) => !wallet.archived && wallet.id !== editing()?.id && wallet.accountType !== "credit")}>{(wallet) => <option value={wallet.id}>{wallet.name} · {formatCurrency(wallet.balance || 0, wallet.currency || "GBP")}</option>}</For>
              </select></label>
              <p class="field-hint field-wide">Enter the next date manually; it can be updated when your card provider changes it.</p>
            </Show>
            <label class="field">Icon or emoji<input name="icon" maxlength="255" value={editing()?.icon ?? ""} placeholder="e.g. 🏦" /></label>
            <label class="field">Colour<input name="colour" type="color" value={normalizeColour(editing()?.colour)} /></label>
            <Show when={editing()}><label class="field-check field-wide"><input name="archived" type="checkbox" checked={Boolean(editing()?.archived)} /> Archive this wallet</label></Show>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={() => setDialog(false)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save wallet"}</button></footer>
          </form>
        </Modal>
      </Show>
      <Show when={balanceTarget()}>
        <WalletBalanceMenu wallet={balanceTarget()!.wallet} anchor={balanceTarget()!.anchor} onClose={() => setBalanceTarget(undefined)} onUpdated={() => setRevision((value) => value + 1)} />
      </Show>
    </section>
  );
}
