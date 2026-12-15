import Amount from "./Amount";

export default function BalanceCard(props: {
  label: string;
  amount: number;
  currency?: string;
  detail?: string;
  accent?: string;
}) {
  return (
    <article class="balance-card">
      <div class="card-label-row">
        <span class="eyebrow">{props.label}</span>
        <span class={`card-dot ${props.accent ?? ""}`} aria-hidden="true" />
      </div>
      <div class="balance-value"><Amount value={props.amount} currency={props.currency} /></div>
      <div class="card-detail">{props.detail ?? "Across all active wallets"}</div>
    </article>
  );
}
