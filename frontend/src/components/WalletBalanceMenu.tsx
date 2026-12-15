import { createEffect, createSignal, onCleanup, onMount, Show } from "solid-js";
import WalletBadge from "./WalletBadge";
import Notice from "./Notice";
import { formatCurrency, normalizeColour } from "../lib/format";
import { createRecord, deleteRecord, errorMessage, newSourceId, updateRecord } from "../lib/pocketbase";
import type { AppSetting, Wallet } from "../lib/types";

type MenuMode = "actions" | "balance";

export default function WalletBalanceMenu(props: {
  wallet: Wallet;
  anchor: HTMLElement;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [mode, setMode] = createSignal<MenuMode>("actions");
  const [position, setPosition] = createSignal({ top: 0, left: 0 });
  const [balance, setBalance] = createSignal(String(Number(props.wallet.balance) || 0));
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  let popover!: HTMLDivElement;
  let updateButton!: HTMLButtonElement;
  let balanceInput!: HTMLInputElement;
  const currency = () => (props.wallet.currency || "GBP").toUpperCase();

  function close() {
    props.onClose();
    queueMicrotask(() => {
      if (props.anchor.isConnected) props.anchor.focus();
    });
  }

  function positionPopover() {
    if (!popover) return;
    const anchor = props.anchor.getBoundingClientRect();
    const menu = popover.getBoundingClientRect();
    const margin = 12;
    const gap = 8;
    if (anchor.bottom < 0 || anchor.top > window.innerHeight) {
      close();
      return;
    }

    let top = anchor.bottom + gap;
    if (top + menu.height > window.innerHeight - margin) top = anchor.top - menu.height - gap;
    top = Math.max(margin, Math.min(top, window.innerHeight - menu.height - margin));
    const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - menu.width - margin));
    setPosition({ top, left });
  }

  onMount(() => {
    const update = () => positionPopover();
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    onCleanup(() => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    });
  });

  createEffect(() => {
    const currentMode = mode();
    requestAnimationFrame(() => {
      positionPopover();
      if (currentMode === "balance") balanceInput?.focus({ preventScroll: true });
      else updateButton?.focus({ preventScroll: true });
    });
  });

  async function saveBalance(event: SubmitEvent) {
    event.preventDefault();
    const nextBalance = Number(balance().trim().replace(",", "."));
    if (!Number.isFinite(nextBalance)) {
      setError("Enter a valid balance.");
      return;
    }

    const currentBalance = Number(props.wallet.balance) || 0;
    const delta = nextBalance - currentBalance;
    setBusy(true);
    setError("");
    try {
      if (Math.abs(delta) > 0.000001) {
        const adjustment = await createRecord<AppSetting>("app_settings", {
          sourceId: newSourceId(),
          key: "balanceAdjustment",
          value: { wallet: props.wallet.id, delta, date: new Date().toISOString() },
        });
        try {
          await updateRecord("wallets", props.wallet.id, { balance: nextBalance });
        } catch (reason) {
          await deleteRecord("app_settings", adjustment.id).catch(() => undefined);
          throw reason;
        }
      }
      props.onUpdated();
      close();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div class="wallet-popover-dismiss" aria-hidden="true" onClick={close} />
      <div
        ref={popover}
        class="wallet-action-popover"
        role="dialog"
        aria-label={`${props.wallet.name} account actions`}
        tabindex="-1"
        style={{ top: `${position().top}px`, left: `${position().left}px` }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            if (mode() === "balance") setMode("actions");
            else close();
          }
        }}
      >
        <header class="wallet-popover-header">
          <Show when={mode() === "balance"}>
            <button class="wallet-popover-back" type="button" aria-label="Back to account actions" onClick={() => { setError(""); setMode("actions"); }}>‹</button>
          </Show>
          <strong>{mode() === "actions" ? props.wallet.name : "Update balance"}</strong>
          <button class="wallet-popover-close" type="button" aria-label="Close account menu" onClick={close}>×</button>
        </header>

        <Show when={mode() === "actions"} fallback={
          <form class="wallet-balance-form" onSubmit={(event) => void saveBalance(event)}>
            <div class="wallet-balance-summary">
              <WalletBadge name={props.wallet.name} colour={props.wallet.colour} compact />
              <span>Current: <strong>{formatCurrency(props.wallet.balance || 0, currency())}</strong></span>
            </div>
            <label class="field">New balance ({currency()})<input ref={balanceInput} type="text" inputmode="decimal" required value={balance()} onInput={(event) => setBalance(event.currentTarget.value)} /></label>
            <p class="wallet-balance-help">Sets current balance directly without adding a transaction.</p>
            <Show when={error()}><Notice tone="error" message={error()} /></Show>
            <button class="button button-primary wallet-balance-save" type="submit" disabled={busy()}>{busy() ? "Saving…" : "Save balance"}</button>
          </form>
        }>
          <div class="wallet-action-menu">
            <div class="wallet-action-account">
              <span class="wallet-mark" style={{ "--wallet-colour": normalizeColour(props.wallet.colour) }}>{props.wallet.icon || props.wallet.name.slice(0, 1)}</span>
              <span><small>{currency()} account</small><strong>{formatCurrency(props.wallet.balance || 0, currency())}</strong></span>
            </div>
            <button ref={updateButton} class="wallet-action-option" type="button" onClick={() => { setError(""); setMode("balance"); }}>
              <span class="wallet-action-option-icon" aria-hidden="true">↻</span>
              <span><strong>Update balance</strong><small>Correct this account’s current balance</small></span>
              <span class="wallet-action-chevron" aria-hidden="true">›</span>
            </button>
          </div>
        </Show>
      </div>
    </>
  );
}
