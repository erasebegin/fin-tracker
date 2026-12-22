import { Show } from "solid-js";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-solid";
import Amount from "./Amount";

export default function BalanceCard(props: {
  label: string;
  amount?: number;
  currency?: string;
  detail?: string;
  accent?: string;
  hero?: boolean;
  trend?: string;
  trendDirection?: "up" | "down" | "flat";
}) {
  return (
    <article class="balance-card" classList={{ "balance-card-hero": props.hero }}>
      <div class="card-label-row">
        <span class="summary-card-label">{props.label}</span>
        <span class={`card-dot ${props.accent ?? ""}`} aria-hidden="true" />
      </div>
      <div class="balance-value">
        <Show when={props.amount !== undefined} fallback={<span class="balance-unavailable">—</span>}>
          <Amount value={props.amount!} currency={props.currency} />
        </Show>
      </div>
      <Show when={props.trend} fallback={<div class="card-detail">{props.detail ?? "Across all active wallets"}</div>}>
        <div class={`card-trend is-${props.trendDirection ?? "flat"}`}>
          <Show when={props.trendDirection === "up"}><ArrowUpRight size={14} aria-hidden="true" /></Show>
          <Show when={props.trendDirection === "down"}><ArrowDownRight size={14} aria-hidden="true" /></Show>
          <Show when={!props.trendDirection || props.trendDirection === "flat"}><Minus size={14} aria-hidden="true" /></Show>
          <span>{props.trend}</span>
        </div>
      </Show>
    </article>
  );
}
