import { A, Navigate, useSearchParams } from "@solidjs/router";
import { ArrowRight, Check, CircleAlert, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-solid";
import { createSignal, Show } from "solid-js";
import { authToken, errorMessage, errorStatus, login, signUp } from "../lib/pocketbase";

interface AuthProps {
  mode: "signin" | "signup";
}

function safeReturnTo(value: string | undefined): string {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function Auth(props: AuthProps) {
  const [searchParams] = useSearchParams<{ returnTo?: string }>();
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [passwordConfirm, setPasswordConfirm] = createSignal("");
  const [showPassword, setShowPassword] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");

  const signingUp = () => props.mode === "signup";
  const returnTo = () => safeReturnTo(searchParams.returnTo);
  const alternateHref = () => {
    const path = signingUp() ? "/login" : "/signup";
    const query = new URLSearchParams({ returnTo: returnTo() });
    return `${path}?${query}`;
  };

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setError("");

    if (signingUp() && password() !== passwordConfirm()) {
      setError("Passwords do not match. Please enter the same password twice.");
      return;
    }

    setBusy(true);
    try {
      const identity = email().trim();
      if (signingUp()) {
        await signUp(identity, password(), passwordConfirm());
      } else {
        await login(identity, password());
      }
      // Updating the session renders Navigate above and restores the intended route.
    } catch (reason) {
      if (!signingUp() && (errorStatus(reason) === 400 || errorStatus(reason) === 401)) {
        setError("We couldn’t sign you in. Check your email and password, then try again.");
      } else if (reason instanceof TypeError) {
        setError("We couldn’t connect to Fin Tracker. Check your connection and try again.");
      } else {
        setError(errorMessage(reason));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Show when={!authToken()} fallback={<Navigate href={returnTo()} />}>
      <main class="auth-page">
        <section class="auth-showcase" aria-label="About Fin Tracker">
          <A class="auth-brand" href="/login" aria-label="Fin Tracker sign in">
            <span class="auth-brand-mark">f</span>
            <span>fin<span class="auth-brand-light">tracker</span></span>
          </A>

          <div class="auth-showcase-copy">
            <div class="auth-eyebrow">YOUR MONEY, MADE CLEAR</div>
            <h1>Feel good about<br />your finances.</h1>
            <p>One calm, private place to understand your spending, grow your savings, and stay on track.</p>
            <ul class="auth-benefits">
              <li><span><Check size={15} strokeWidth={2.5} /></span>All your accounts in one view</li>
              <li><span><Check size={15} strokeWidth={2.5} /></span>Budgets and goals that make sense</li>
              <li><span><Check size={15} strokeWidth={2.5} /></span>A workspace private to you</li>
            </ul>
          </div>

          <div class="auth-showcase-foot">
            <ShieldCheck size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Your financial records are protected by your account.</span>
          </div>
        </section>

        <section class="auth-form-panel">
          <div class="auth-form-wrap">
            <A class="auth-mobile-brand" href="/login" aria-label="Fin Tracker sign in">
              <span class="auth-brand-mark">f</span>
              <span>fin<span>tracker</span></span>
            </A>

            <header class="auth-heading">
              <div class="eyebrow">{signingUp() ? "GET STARTED" : "WELCOME BACK"}</div>
              <h2>{signingUp() ? "Create your account" : "Sign in to Fin Tracker"}</h2>
              <p>{signingUp() ? "Start your private financial workspace in less than a minute." : "Enter your details to continue to your workspace."}</p>
            </header>

            <form class="auth-form" onSubmit={(event) => void submit(event)}>
              <label class="auth-field">
                <span>Email address</span>
                <span class="auth-input-wrap">
                  <Mail size={18} strokeWidth={1.8} aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    inputmode="email"
                    autocomplete={signingUp() ? "email" : "username"}
                    autocapitalize="none"
                    spellcheck={false}
                    required
                    autofocus
                    value={email()}
                    onInput={(event) => setEmail(event.currentTarget.value)}
                    placeholder="you@example.com"
                    disabled={busy()}
                  />
                </span>
              </label>

              <div class="auth-field">
                <label for="auth-password">Password</label>
                <span class="auth-input-wrap">
                  <LockKeyhole size={18} strokeWidth={1.8} aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword() ? "text" : "password"}
                    autocomplete={signingUp() ? "new-password" : "current-password"}
                    required
                    minlength={8}
                    value={password()}
                    onInput={(event) => setPassword(event.currentTarget.value)}
                    placeholder={signingUp() ? "At least 8 characters" : "Your password"}
                    disabled={busy()}
                  />
                  <button
                    class="auth-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword() ? "Hide password" : "Show password"}
                    aria-pressed={showPassword()}
                    aria-controls="auth-password"
                    title={showPassword() ? "Hide password" : "Show password"}
                  >
                    <Show when={showPassword()} fallback={<Eye size={18} aria-hidden="true" />}>
                      <EyeOff size={18} aria-hidden="true" />
                    </Show>
                  </button>
                </span>
              </div>

              <Show when={signingUp()}>
                <label class="auth-field">
                  <span>Confirm password</span>
                  <span class="auth-input-wrap">
                    <LockKeyhole size={18} strokeWidth={1.8} aria-hidden="true" />
                    <input
                      id="auth-password-confirm"
                      type={showPassword() ? "text" : "password"}
                      autocomplete="new-password"
                      required
                      minlength={8}
                      value={passwordConfirm()}
                      onInput={(event) => setPasswordConfirm(event.currentTarget.value)}
                      placeholder="Enter your password again"
                      disabled={busy()}
                    />
                  </span>
                </label>
              </Show>

              <Show when={error()}>
                <div class="auth-error" role="alert">
                  <CircleAlert size={18} strokeWidth={1.9} aria-hidden="true" />
                  <p>{error()}</p>
                </div>
              </Show>

              <button class="button button-primary auth-submit" type="submit" disabled={busy()}>
                <span>{busy() ? (signingUp() ? "Creating your account…" : "Signing you in…") : (signingUp() ? "Create account" : "Sign in")}</span>
                <Show when={!busy()}><ArrowRight size={18} strokeWidth={2} aria-hidden="true" /></Show>
              </button>
            </form>

            <p class="auth-switch">
              {signingUp() ? "Already have an account?" : "New to Fin Tracker?"}{" "}
              <A href={alternateHref()}>{signingUp() ? "Sign in" : "Create an account"}</A>
            </p>

            <Show when={signingUp()}>
              <p class="auth-privacy-note">Use a valid email address and a unique password. Your financial data is kept separate from other accounts.</p>
            </Show>
          </div>

          <footer class="auth-footer">Private by design <span aria-hidden="true">·</span> Simple by default</footer>
        </section>
      </main>
    </Show>
  );
}
