import { createEffect, createResource, createSignal, For, Show } from "solid-js";
import Notice from "../components/Notice";
import { createRecord, currentSession, errorMessage, listAllRecords, newSourceId, updateRecord, clearSession } from "../lib/pocketbase";
import type { AppSetting } from "../lib/types";

const currencies = ["GBP", "EUR", "USD", "CAD", "AUD", "NZD", "JPY", "CHF"];

export default function Settings() {
  const [settings, { refetch }] = createResource(
    () => currentSession()?.token ?? "",
    (token) => token ? listAllRecords<AppSetting>("app_settings", "key") : Promise.resolve([]),
  );
  const [currency, setCurrency] = createSignal("GBP");
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal("");
  const [error, setError] = createSignal("");
  const session = currentSession;
  const source = import.meta.env.VITE_POCKETBASE_URL || "Same-origin PocketBase API";

  createEffect(() => {
    const saved = settings()?.find((item) => item.key === "baseCurrency");
    const value = typeof saved?.value === "string" ? saved.value : "GBP";
    if (currencies.includes(value.toUpperCase())) setCurrency(value.toUpperCase());
  });

  async function saveCurrency() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const existing = (settings() ?? []).find((item) => item.key === "baseCurrency");
      if (existing) {
        await updateRecord("app_settings", existing.id, { value: currency() });
      } else {
        await createRecord("app_settings", { sourceId: newSourceId(), key: "baseCurrency", value: currency() });
      }
      await refetch();
      setMessage("Display currency saved.");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    clearSession();
  }

  return (
    <section class="page">
      <header class="page-header">
        <div><div class="eyebrow">PREFERENCES</div><h1>Settings</h1><p class="muted">Manage your account and display preferences.</p></div>
      </header>
      <Show when={message()}><Notice tone="success" message={message()} /></Show>
      <Show when={error()}><Notice tone="error" title="Settings update failed" message={error()} /></Show>
      <div class="settings-stack">
        <section class="panel settings-panel">
          <div class="settings-section-heading"><div><div class="eyebrow">ACCESS</div><h2>Signed in</h2></div><span class="status-pill">PocketBase session</span></div>
          <div class="settings-row"><div><strong>Account</strong><p>Stay signed in across browser restarts; your session refreshes while the app is active.</p></div><span class="settings-value">{session()?.email}</span></div>
          <div class="settings-actions"><button class="button button-quiet" type="button" onClick={signOut}>Sign out</button></div>
        </section>
        <section class="panel settings-panel">
          <div class="settings-section-heading"><div><div class="eyebrow">DISPLAY</div><h2>Preferences</h2></div></div>
          <div class="settings-row"><div><strong>Base currency</strong><p>Used for totals and new records without a linked wallet.</p></div><div class="inline-setting"><select aria-label="Base currency" value={currency()} onChange={(event) => setCurrency(event.currentTarget.value)}><For each={currencies}>{(code) => <option value={code}>{code}</option>}</For></select><button class="button button-primary button-small" type="button" disabled={busy()} onClick={() => void saveCurrency()}>{busy() ? "Saving…" : "Save"}</button></div></div>
        </section>
        <section class="panel settings-panel">
          <div class="settings-section-heading"><div><div class="eyebrow">CONNECTION</div><h2>PocketBase</h2></div><span class="status-pill">Connected session</span></div>
          <div class="settings-row"><div><strong>API endpoint</strong><p>Frontend requests use authenticated same-origin API calls.</p></div><span class="settings-value"><code>{source}</code></span></div>
          <Show when={settings.error}><div class="settings-inline-error">{errorMessage(settings.error)}</div></Show>
        </section>
      </div>
    </section>
  );
}
