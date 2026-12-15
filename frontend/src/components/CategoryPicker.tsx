import { createEffect, createSignal, For, Show } from "solid-js";
import { Search } from "lucide-solid";
import type { Category } from "../lib/types";
import { normalizeColour } from "../lib/format";
import CategoryIcon from "./CategoryIcon";

export default function CategoryPicker(props: {
  categories: Category[];
  value: string;
  type: Category["type"];
  suggestedCategoryIds?: string[];
  onChange: (id: string) => void;
}) {
  const [query, setQuery] = createSignal("");
  const [parentId, setParentId] = createSignal<string | null>(null);
  let lastType = props.type;
  let searchInput!: HTMLInputElement;

  const selected = () => props.categories.find((category) => category.id === props.value);
  const parentName = (id?: string) => props.categories.find((category) => category.id === id)?.name;
  const parents = () => props.categories
    .filter((category) => category.type === props.type && !category.parent)
    .sort((a, b) => a.name.localeCompare(b.name));
  const childrenOf = (id: string) => props.categories
    .filter((category) => category.type === props.type && category.parent === id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const activeParentId = () => {
    const explicitParentId = parentId();
    if (explicitParentId !== null) return explicitParentId;
    const current = selected();
    return current?.parent ?? (current && childrenOf(current.id).length > 0 ? current.id : "");
  };
  const activeParent = () => props.categories.find((category) => category.id === activeParentId() && category.type === props.type);
  const recommendedCategories = () => [...new Set(props.suggestedCategoryIds ?? [])]
    .map((id) => props.categories.find((category) => category.id === id && category.type === props.type))
    .filter((category): category is Category => Boolean(category));
  const matching = () => {
    const needle = query().trim().toLocaleLowerCase();
    if (!needle) return [];
    return props.categories
      .filter((category) => category.type === props.type)
      .filter((category) => `${category.name} ${category.type} ${parentName(category.parent) ?? ""}`.toLocaleLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name));
  };
  const visibleCategories = () => {
    const search = query().trim();
    const available = search ? matching() : activeParent() ? childrenOf(activeParent()!.id) : parents();
    const recommended = recommendedCategories().filter((category) => !search || available.some((item) => item.id === category.id));
    const ordered = [...recommended, ...available];
    return ordered.filter((category, index) => ordered.findIndex((item) => item.id === category.id) === index);
  };

  createEffect(() => {
    if (props.type !== lastType) {
      lastType = props.type;
      setParentId(null);
      setQuery("");
    }
  });

  function choose(id: string) {
    const category = props.categories.find((item) => item.id === id);
    props.onChange(id);
    setQuery("");
    setParentId(category?.parent ?? (category && childrenOf(category.id).length > 0 ? category.id : ""));
  }

  function chooseParent(category: Category) {
    if (childrenOf(category.id).length > 0) setParentId(category.id);
    else choose(category.id);
  }

  function chooseVisibleCategory(category: Category) {
    const recommended = props.suggestedCategoryIds?.includes(category.id) ?? false;
    if (recommended || query().trim() || activeParent()) choose(category.id);
    else chooseParent(category);
  }

  return (
    <div class="category-picker">
      <input type="hidden" name="category" value={props.value} />
      <div class="category-picker-menu">
        <label class="search-field category-picker-search">
          <Search size={14} aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            value={query()}
            onInput={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setQuery("");
                searchInput.blur();
              } else if (event.key === "Enter") {
                event.preventDefault();
              }
            }}
            placeholder={`Search ${props.type} categories`}
            aria-label="Search categories"
            autocomplete="off"
          />
        </label>
        <Show when={!query().trim() && activeParent()}>
          {(parent) => <header class="category-children-heading">
            <button class="category-picker-back" type="button" onClick={() => setParentId("")}>‹ All {props.type} categories</button>
            <div class="category-children-parent">
              <CategoryIcon label={parent().name} icon={parent().icon} colour={normalizeColour(parent().colour, "#e6f1e9")} size={19} />
              <strong>{parent().name}</strong>
            </div>
            <button class="category-use-parent" type="button" aria-pressed={props.value === parent().id} onClick={() => choose(parent().id)}>
              {props.value === parent().id ? "Selected" : `Use ${parent().name}`}
            </button>
          </header>}
        </Show>
        <div class="category-option-grid" role="listbox" aria-label={`${props.type} categories`}>
          <For each={visibleCategories()}>{(category) => {
            const subcategoryCount = () => childrenOf(category.id).length;
            const detail = () => category.parent
              ? parentName(category.parent) ?? category.type
              : subcategoryCount() > 0 ? `${subcategoryCount()} subcategories` : category.type;
            return (
              <button
                class={`category-grid-option ${props.value === category.id ? "selected" : ""}`}
                type="button"
                role="option"
                aria-selected={props.value === category.id}
                aria-label={`${category.name}${category.parent ? `, under ${parentName(category.parent)}` : ""}`}
                onClick={() => chooseVisibleCategory(category)}
              >
                <CategoryIcon label={category.name} icon={category.icon} colour={normalizeColour(category.colour, "#e6f1e9")} size={20} />
                <span class="category-grid-name">{category.name}</span>
                <small>{detail()}</small>
              </button>
            );
          }}</For>
          <button class={`category-grid-option category-grid-uncategorised ${!props.value ? "selected" : ""}`} type="button" role="option" aria-selected={!props.value} onClick={() => choose("")}>
            <CategoryIcon label="Uncategorised" icon="circle-help" colour="#d8e9df" size={20} />
            <span class="category-grid-name">Uncategorised</span>
            <small>No category</small>
          </button>
          <Show when={visibleCategories().length === 0}><span class="category-picker-empty">No matching {props.type} categories.</span></Show>
        </div>
      </div>
    </div>
  );
}
