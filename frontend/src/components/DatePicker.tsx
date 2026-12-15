export default function DatePicker(props: { value: string; onChange: (value: string) => void; label?: string }) {
  return (
    <label class="date-field">
      <span class="sr-only">{props.label ?? "Date"}</span>
      <input type="date" value={props.value} onInput={(event) => props.onChange(event.currentTarget.value)} />
    </label>
  );
}
