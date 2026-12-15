import { LoaderCircle } from "lucide-solid";

export default function Spinner(props: { label?: string }) {
  return (
    <div class="loading-state" role="status" aria-live="polite" aria-label={props.label ?? "Loading"}>
      <span class="loading-spinner-wrap" aria-hidden="true">
        <LoaderCircle class="loading-spinner-icon" size={27} strokeWidth={2.2} />
        <span class="loading-spinner-orbit" />
      </span>
      <span class="sr-only">{props.label ?? "Loading"}</span>
    </div>
  );
}
