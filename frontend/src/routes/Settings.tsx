import { createEffect, createResource, createSignal, For, Show } from "solid-js";
import { useNavigate } from "@solidjs/router";
import Notice from "../components/Notice";
import { createRecord, currentSession, errorMessage, listAllRecords, login, newSourceId, updateRecord, clearSession } from "../lib/pocketbase";
import type { AppSetting } from "../lib/types";

const currencies = ["GBP", "EUR", "USD", "CAD", "AUD", "NZD", "JPY", "CHF"];

export default function Settings() {
  const navigate = useNavigate();
  const [settings, { refetch }] = createResource(
    () => currentSession()?.token ?? "",
    (token) => token ? listAllRecords<AppSetting>("app_settings", "key") : Promise.resolve([]),
  );
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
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

  async function submitLogin(event: SubmitEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await login(email().trim(), password());
      setPassword("");
      navigate("/", { replace: true });
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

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
    setMessage("Signed out. Records remain protected.");
    setError("");
  }

  return (
    <section class="page">
      <header class="page-header">
        <div><div class="eyebrow">PREFERENCES</div><h1>Settings</h1><p class="muted">Manage access and display preferences.</p></div>
      </header>
      <Show when={message()}><Notice tone="success" message={message()} /></Show>
      <Show when={error()}><Notice tone="error" title="Settings update failed" message={error()} /></Show>
      <Show when={!session()} fallback={
        <div class="settings-stack">
          <section class="panel settings-panel">
            <div class="settings-section-heading"><div><div class="eyebrow">ACCESS</div><h2>Signed in</h2></div><span class="status-pill">PocketBase session</span></div>
            <div class="settings-row"><div><strong>Account</strong><p>Stay signed in across browser restarts; session refreshes while app is active.</p></div><span class="settings-value">{session()?.email}</span></div>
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
      }>
        <section class="panel settings-panel auth-panel">
          <div class="settings-section-heading"><div><div class="eyebrow">PRIVATE WORKSPACE</div><h2>Sign in</h2><p class="muted">Use your PocketBase app account to access its private financial records.</p></div><span class="status-pill status-muted">Protected API</span></div>
          <form class="form-grid login-form" onSubmit={(event) => void submitLogin(event)}>
            <label class="field field-wide">Email or username<input type="text" autocomplete="username" required value={email()} onInput={(event) => setEmail(event.currentTarget.value)} placeholder="you@example.com" /></label>
            <label class="field field-wide">Password<input type="password" autocomplete="current-password" required value={password()} onInput={(event) => setPassword(event.currentTarget.value)} /></label>
            <p class="field-wide muted">User accounts are created by the PocketBase administrator. No account? Open <code>/_/</code> on the PocketBase host and create an auth user first.</p>
            <footer class="modal-actions field-wide"><button class="button button-primary" type="submit" disabled={busy()}>{busy() ? "Signing in…" : "Sign in"}</button></footer>
          </form>
        </section>
        <section class="panel settings-panel settings-stack-item">
          <div class="settings-section-heading"><div><div class="eyebrow">CONNECTION</div><h2>Data source</h2></div><span class="status-pill">PocketBase</span></div>
          <div class="settings-row"><div><strong>API endpoint</strong><p>Same-origin requests keep API access behind PocketBase rules.</p></div><span class="settings-value"><code>{source}</code></span></div>
        </section>
      </Show>
    </section>
  );
}
