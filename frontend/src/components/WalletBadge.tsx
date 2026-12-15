import { normalizeColour } from "../lib/format";

export default function WalletBadge(props: { name?: string; colour?: string; compact?: boolean }) {
  const name = () => props.name?.trim() || "No wallet";
  const colour = () => normalizeColour(props.colour, "#9aa39d");
  return (
    <span class={`wallet-badge ${props.compact ? "wallet-badge-compact" : ""}`} style={{ "--wallet-colour": colour() }} title={name()}>
      <span class="wallet-badge-swatch" aria-hidden="true" />
      <span class="wallet-badge-name">{name()}</span>
    </span>
  );
}
