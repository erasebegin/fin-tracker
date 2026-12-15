import { createResource, createSignal, For, Show } from "solid-js";
import { Tags } from "lucide-solid";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import Spinner from "../components/Spinner";
import CategoryIcon from "../components/CategoryIcon";
import { categoryIconKey, categoryIconOptions } from "../lib/category-icons";
import { createRecord, deleteRecord, errorMessage, listAllRecords, newSourceId, updateRecord } from "../lib/pocketbase";
import type { Category } from "../lib/types";

export default function Categories() {
  const [revision, setRevision] = createSignal(0);
  const [categories] = createResource(revision, () => listAllRecords<Category>("categories", "name"));
  const [query, setQuery] = createSignal("");
  const [kind, setKind] = createSignal("all");
  const [iconSearch, setIconSearch] = createSignal("");
  const [selectedIcon, setSelectedIcon] = createSignal("shopping-basket");
  const [dialog, setDialog] = createSignal(false);
  const [editing, setEditing] = createSignal<Category>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const rows = () => (categories() ?? []).filter((category) => {
    const matchesQuery = category.name.toLowerCase().includes(query().toLowerCase());
    return matchesQuery && (kind() === "all" || category.type === kind());
  });
  const parents = () => (categories() ?? []).filter((category) => category.id !== editing()?.id);
  const parentName = (id?: string) => (categories() ?? []).find((category) => category.id === id)?.name;
  const visibleIcons = () => categoryIconOptions.filter((option) =>
    `${option.label} ${option.search}`.toLowerCase().includes(iconSearch().trim().toLowerCase()),
  );
  const selectedIconOption = () => categoryIconOptions.find((option) => option.key === selectedIcon());

  function openEditor(category?: Category) {
    setError("");
    setEditing(category);
    setSelectedIcon(categoryIconKey(category?.icon, category?.name));
    setIconSearch("");
    setDialog(true);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const current = editing();
    const parent = String(form.get("parent") ?? "");
    const data: Record<string, unknown> = {
      name: String(form.get("name") ?? "").trim(),
      type: String(form.get("type") ?? "expense"),
      icon: selectedIcon(),
      colour: String(form.get("colour") ?? "#e6f1e9"),
      parent,
    };
    if (!current) data.sourceId = newSourceId();
    setBusy(true);
    setError("");
    try {
      if (current) await updateRecord("categories", current.id, data);
      else await createRecord("categories", data);
      setDialog(false);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function remove(category: Category) {
    if (!window.confirm(`Delete “${category.name}”? Linked records may prevent deletion.`)) return;
    try {
      await deleteRecord("categories", category.id);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <section class="page">
      <Show when={error()}><Notice tone="error" title="Category action failed" message={error()} /></Show>
      <div class="balance-grid wallet-summary">
        <article class="balance-card"><div class="eyebrow">EXPENSE CATEGORIES</div><div class="balance-value">{(categories() ?? []).filter((item) => item.type === "expense").length}</div><div class="card-detail">Organise spending</div></article>
        <article class="balance-card"><div class="eyebrow">INCOME CATEGORIES</div><div class="balance-value">{(categories() ?? []).filter((item) => item.type === "income").length}</div><div class="card-detail">Track money coming in</div></article>
      </div>
      <section class="panel page-panel">
        <div class="toolbar">
          <label class="search-field"><span aria-hidden="true">⌕</span><input type="search" value={query()} placeholder="Search categories" onInput={(event) => setQuery(event.currentTarget.value)} /></label>
          <label class="select-filter"><span class="sr-only">Category type</span><select value={kind()} onChange={(event) => setKind(event.currentTarget.value)}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select></label>
        </div>
        <Show when={!categories.loading} fallback={<Spinner label="Loading categories" />}>
          <Show when={rows().length > 0} fallback={<div class="empty-state"><Show when={categories.error} fallback={<><span class="empty-mark">◉</span><strong>No categories found</strong><p>Add or import categories to organise your activity.</p></>}><strong>Could not load categories</strong><p>{errorMessage(categories.error)}</p></Show></div>}>
            <div class="table-scroll category-table-scroll"><table class="data-table category-table"><thead><tr><th>Category</th><th>Type</th><th>Parent</th><th><span class="sr-only">Actions</span></th></tr></thead>
              <tbody><For each={rows()}>{(category) => <tr>
                <td><span class="table-identity"><CategoryIcon label={category.name} icon={category.icon} colour={category.colour} /><strong>{category.name}</strong></span></td>
                <td><span class={`type-pill ${category.type === "income" ? "type-income" : "type-expense"}`}>{category.type}</span></td>
                <td>{parentName(category.parent) || <span class="table-muted">Top level</span>}</td>
                <td class="row-actions"><div class="category-row-actions"><button class="button button-quiet button-small" type="button" onClick={() => openEditor(category)}>Edit</button><button class="button button-danger button-small" type="button" onClick={() => void remove(category)}>Delete</button></div></td>
              </tr>}</For></tbody>
            </table></div>
          </Show>
        </Show>
      </section>
      <Show when={dialog()}>
        <Modal title={editing() ? "Edit category" : "Add category"} onClose={() => setDialog(false)}>
          <form class="form-grid" onSubmit={(event) => void save(event)}>
            <label class="field field-wide">Category name<input name="name" required maxlength="255" value={editing()?.name ?? ""} placeholder="e.g. Groceries" /></label>
            <label class="field">Type<select name="type" value={editing()?.type ?? "expense"}><option value="expense">Expense</option><option value="income">Income</option></select></label>
            <label class="field">Parent category<select name="parent" value={editing()?.parent ?? ""}><option value="">None — top level</option><For each={parents()}>{(parent) => <option value={parent.id}>{parent.name}</option>}</For></select></label>
            <div class="field field-wide icon-picker-field">
              <span>Category icon</span>
              <div class="selected-icon-preview"><CategoryIcon label={selectedIconOption()?.label ?? "Selected icon"} icon={selectedIcon()} colour={editing()?.colour || "#e6f1e9"} /><span><strong>{selectedIconOption()?.label ?? "Choose an icon"}</strong><small>Lucide icon · Cashew icons mapped where possible</small></span></div>
              <label class="search-field icon-search"><span aria-hidden="true">⌕</span><input type="search" value={iconSearch()} onInput={(event) => setIconSearch(event.currentTarget.value)} placeholder="Search icons" aria-label="Search icons" /></label>
              <div class="icon-picker-grid" role="group" aria-label="Choose category icon">
                <For each={visibleIcons()}>{(option) => <button class={`icon-option ${selectedIcon() === option.key ? "selected" : ""}`} type="button" aria-pressed={selectedIcon() === option.key} title={option.label} onClick={() => setSelectedIcon(option.key)}>
                  <CategoryIcon label={option.label} icon={option.key} size={18} />
                  <span>{option.label}</span>
                </button>}</For>
                <Show when={visibleIcons().length === 0}><span class="icon-search-empty">No matching icons.</span></Show>
              </div>
            </div>
            <label class="field">Colour<input name="colour" type="color" value={editing()?.colour || "#e6f1e9"} /></label>
            <Show when={error()}><div class="field-wide"><Notice tone="error" message={error()} /></div></Show>
            <footer class="modal-actions field-wide"><button class="button button-quiet" type="button" onClick={() => setDialog(false)}>Cancel</button><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save category"}</button></footer>
          </form>
        </Modal>
      </Show>
      <button class="floating-add-transaction floating-page-action" type="button" onClick={() => openEditor()} aria-label="Add category" title="Add category">
        <Tags size={21} strokeWidth={2.2} aria-hidden="true" />
        <span>Add category</span>
      </button>
    </section>
  );
}
