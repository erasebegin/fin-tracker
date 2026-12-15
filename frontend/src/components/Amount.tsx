import { formatCurrency } from "../lib/format";

export default function Amount(props: {
  value: number;
  currency?: string;
  signed?: boolean;
  class?: string;
}) {
  const positive = props.value >= 0;
  const value = props.signed && positive ? `+${formatCurrency(props.value, props.currency)}` : formatCurrency(props.value, props.currency);
  return <span class={`${props.class ?? ""} ${props.signed ? (positive ? "amount-positive" : "amount-negative") : ""}`}>{value}</span>;
}
