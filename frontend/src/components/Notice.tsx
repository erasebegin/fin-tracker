export default function Notice(props: {
  title?: string;
  message: string;
  tone?: "warning" | "error" | "success";
}) {
  return (
    <div class={`notice notice-${props.tone ?? "warning"}`} role="status">
      <span class="notice-icon" aria-hidden="true">{props.tone === "success" ? "✓" : "i"}</span>
      <div>
        {props.title && <strong>{props.title}</strong>}
        <p>{props.message}</p>
      </div>
    </div>
  );
}
