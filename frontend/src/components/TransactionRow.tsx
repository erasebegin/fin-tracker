import { Show } from "solid-js";
import type { Transaction } from "../lib/types";
import { formatCurrency, formatDate } from "../lib/format";
import type { JSX } from "solid-js";
import Amount from "./Amount";
import CategoryIcon from "./CategoryIcon";
import WalletBadge from "./WalletBadge";

export default function TransactionRow(props: {
  transaction: Transaction;
  counterpart?: Transaction;
  categoryName?: string;
  categoryIcon?: string;
  currency?: string;
  counterpartCurrency?: string;
  walletName?: string;
  walletColour?: string;
  counterpartWalletName?: string;
  counterpartWalletColour?: string;
}) {
  const isTransfer = () => Boolean(props.transaction.transferId && props.counterpart);
  const transferAmount = (): JSX.Element => (
    <span class="transaction-amount transaction-transfer-amount">
      −{formatCurrency(Math.abs(props.transaction.amount), props.currency)} → +{formatCurrency(Math.abs(props.counterpart?.amount ?? 0), props.counterpartCurrency || props.currency)}
    </span>
  );

  return (
    <div class="transaction-row">
      <CategoryIcon label={props.categoryName ?? "Other"} icon={props.categoryIcon} />
      <div class="transaction-name">
        <strong>{props.transaction.name || "Untitled transaction"}</strong>
        <span class="transaction-description">{props.categoryName ?? "Uncategorised"} <span class="row-separator">·</span> {formatDate(props.transaction.date)}</span>
        <Show when={isTransfer()} fallback={<div class="transaction-account-line"><WalletBadge name={props.walletName} colour={props.walletColour} compact /></div>}>
          <div class="wallet-pair transaction-account-line">
            <WalletBadge name={props.walletName} colour={props.walletColour} compact />
            <span class="wallet-pair-arrow" aria-hidden="true">→</span>
            <WalletBadge name={props.counterpartWalletName} colour={props.counterpartWalletColour} compact />
          </div>
        </Show>
      </div>
      {isTransfer() ? transferAmount() : <Amount class="transaction-amount" value={props.transaction.amount} currency={props.currency} signed />}
    </div>
  );
}
