export default function SearchBar(props: { value: string; onInput: (value: string) => void; placeholder?: string }) {
  return (
    <label class="search-field">
      <span aria-hidden="true">⌕</span>
      <input
        type="search"
        value={props.value}
        placeholder={props.placeholder ?? "Search"}
        onInput={(event) => props.onInput(event.currentTarget.value)}
      />
    </label>
  );
}
