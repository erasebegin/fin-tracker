import { createResource, createSignal, For, Show } from "solid-js";
import { Target } from "lucide-solid";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";
import { formatCurrency, formatDate } from "../lib/format";
import { dateAtNoon, money } from "../lib/finance";
import { createRecord, deleteRecord, errorMessage, listAllRecords, newSourceId, updateRecord } from "../lib/pocketbase";
import type { Objective, Wallet } from "../lib/types";

interface ObjectiveData { objectives: Objective[]; wallets: Wallet[] }

export default function Objectives() {
  const [revision, setRevision] = createSignal(0);
  const [data] = createResource<ObjectiveData, number>(revision, async () => {
    const [objectives, wallets] = await Promise.all([
      listAllRecords<Objective>("objectives", "deadline"),
      listAllRecords<Wallet>("wallets", "sortOrder"),
    ]);
    return { objectives, wallets };
  });
  const [dialog, setDialog] = createSignal(false);
  const [contributionDialog, setContributionDialog] = createSignal(false);
  const [editing, setEditing] = createSignal<Objective>();
  const [contributing, setContributing] = createSignal<Objective>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const wallet = (id?: string) => data()?.wallets.find((item) => item.id === id);
  const progress = (objective: Objective) => objective.target > 0 ? Math.min(100, Math.max(0, objective.current / objective.target * 100)) : 0;
  const currency = (objective: Objective) => wallet(objective.wallet)?.currency || "GBP";
  const objectiveTotal = (field: "current" | "target") => {
    const objectives = data()?.objectives ?? [];
    const codes = new Set(objectives.map((item) => currency(item).toUpperCase()));
    if (codes.size > 1) return `${codes.size} currencies`;
    const total = objectives.reduce((sum, item) => sum + item[field], 0);
    return formatCurrency(total, [...codes][0] || "GBP");
  };

  function openEditor(objective?: Objective) {
    setError("");
    setEditing(objective);
    setDialog(true);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const current = editing();
    const deadlineValue = String(form.get("deadline") ?? "");
    const dataToSave: Record<string, unknown> = {
      name: String(form.get("name") ?? "").trim(),
      target: money(form.get("target")),
      current: money(form.get("current")),
      deadline: deadlineValue ? dateAtNoon(deadlineValue) : "",
      wallet: String(form.get("wallet") ?? ""),
    };
    if (!current) dataToSave.sourceId = newSourceId();
    setBusy(true);
    setError("");
    try {
      if (current) await updateRecord("objectives", current.id, dataToSave);
      else await createRecord("objectives", dataToSave);
      setDialog(false);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function addContribution(event: SubmitEvent) {
    event.preventDefault();
    const objective = contributing();
    if (!objective) return;
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const amount = money(form.get("amount"));
    setBusy(true);
    setError("");
    try {
      await updateRecord("objectives", objective.id, { current: objective.current + amount });
      setContributionDialog(false);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function remove(objective: Objective) {
    if (!window.confirm(`Delete objective “${objective.name}”?`)) return;
    try {
      await deleteRecord("objectives", objective.id);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <section class="page">
      <Show when={error()}><Notice tone="error" title="Objective action failed" message={error()} /></Show>
      <section class="balance-grid wallet-summary">
        <article class="balance-card"><div class="eyebrow">SAVED SO FAR</div><div class="balance-value">{objectiveTotal("current")}</div><div class="card-detail">Across all objectives</div></article>
        <article class="balance-card"><div class="eyebrow">TOTAL TARGETS</div><div class="balance-value">{objectiveTotal("target")}</div><div class="card-detail">{(data()?.objectives.length ?? 0)} active objectives</div></article>
      </section>
      <Show when={!data.loading} fallback={<Spinner label="Loading objectives" />}>
        <Show when={(data()?.objectives.length ?? 0) > 0} fallback={<section class="panel"><div class="empty-state"><Show when={data.error} fallback={<><span class="empty-mark">◎</span><strong>No objectives yet</strong><p>Create a goal and record contributions as you save.</p></>}><strong>Could not load objectives</strong><p>{errorMessage(data.error)}</p></Show></div></section>}>
          <div class="objective-grid"><For each={data()?.objectives ?? []}>{(objective) => <article class="panel objective-card">
            <div class="objective-top"><div><div class="eyebrow">SAVINGS GOAL</div><h2>{objective.name}</h2></div><div class="row-actions"><button class="button button-quiet button-small" type="button" onClick={() => openEditor(objective)}>Edit</button><button class="button button-danger button-small" type="button" onClick={() => void remove(objective)}>Delete</button></div></div>
            <div class="objective-progress-line"><strong>{formatCurrency(objective.current, currency(objective))}</strong><span>of {formatCurrency(objective.target, currency(objective))}</span></div>
            <div class="progress-track" role="progressbar" aria-label={`${objective.name} progress`} aria-valuenow={Math.round(progress(objective))} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress(objective)}%` }} /></div>
            <div class="objective-meta"><span>{Math.round(progress(objective))}% complete</span><span>{objective.deadline ? `Due ${formatDate(objective.deadline)}` : "No deadline"}</span></div>
            <div class="objective-bottom"><span>{wallet(objective.wallet)?.name ?? "No linked wallet"}</span><button class="button button-primary button-small" type="button" onClick={() => { setContributing(objective); setError(""); setContributionDialog(true); }}>＋ Add savings</button></div>
          </article>}</For></div>
        </Show>
      </Show>
      <Show when={dialog()}>
        <Modal title={editing() ? "Edit objective" : "New objective"} onClose={() => setDialog(false)}>
          <form class="form-grid" onSubmit={(event) => void save(event)}>
            <label class="field field-wide">Objective name<input name="name" required maxlength="255" value={editing()?.name ?? ""} placeholder="e.g. Summer holiday" /></label>
            <label class="field">Target amount<input name="target" type="number" min="0.01" step="0.01" required value={editing()?.target ?? ""} placeholder="0.00" /></label>
            <label class="field">Already saved<input name="current" type="number" min="0" step="0.01" value={editing()?.current ?? 0} /></label>
            <label class="field">Deadline<input name="deadline" type="date" value={editing()?.deadline?.slice(0, 10) ?? ""} /></label>
            <label class="field">Linked wallet<select name="wallet" value={editing()?.wallet ?? ""}><option value="">None</option><For each={data()?.wallets ?? []}>{(item) => <option value={item.id}>{item.name} · {(item.currency || "GBP").toUpperCase()}</option>}</For></select></label>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={() => setDialog(false)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save objective"}</button></footer>
          </form>
        </Modal>
      </Show>
      <Show when={contributionDialog()}>
        <Modal title={`Add savings · ${contributing()?.name ?? ""}`} onClose={() => setContributionDialog(false)}>
          <form class="form-grid" onSubmit={(event) => void addContribution(event)}>
            <label class="field field-wide">Contribution amount<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" /></label>
            <p class="field-wide muted">This updates the objective total only. Add a matching transaction separately to update wallet activity.</p>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={() => setContributionDialog(false)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Add savings"}</button></footer>
          </form>
        </Modal>
      </Show>
      <button class="floating-add-transaction floating-page-action" type="button" onClick={() => openEditor()} aria-label="Add objective" title="Add objective">
        <Target size={21} strokeWidth={2.2} aria-hidden="true" />
        <span>New objective</span>
      </button>
    </section>
  );
}
