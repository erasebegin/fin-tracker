import { createSignal } from "solid-js";
import type { ListResult } from "./types";

const API_BASE = import.meta.env.VITE_POCKETBASE_URL ?? "";
const SESSION_KEY = "fin-tracker-session";
const LAST_REFRESH_KEY = "fin-tracker-session-refreshed-at";
const AUTH_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

interface StoredSession {
  token: string;
  email: string;
}

function parseSession(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    return parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

function readSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  let persistent: string | null = null;
  let temporary: string | null = null;
  try { persistent = localStorage.getItem(SESSION_KEY); } catch { /* use temporary fallback */ }
  try { temporary = sessionStorage.getItem(SESSION_KEY); } catch { /* storage may be disabled */ }
  const parsed = parseSession(persistent ?? temporary);
  if (parsed && !persistent) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
      sessionStorage.removeItem(SESSION_KEY);
    } catch { /* keep legacy session alive for this tab */ }
  }
  return parsed;
}

function readLastRefreshAt(): number {
  if (typeof window === "undefined") return 0;
  try {
    const value = Number(localStorage.getItem(LAST_REFRESH_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

const [session, setSessionSignal] = createSignal<StoredSession | null>(readSession());
export const currentSession = session;
export const authToken = () => session()?.token ?? "";
let lastRefreshAt = readLastRefreshAt();
let authRefreshPromise: Promise<"refreshed" | "invalid" | "unavailable"> | null = null;

export function setSession(token: string, email: string): void {
  const next = { token, email };
  let persisted = false;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    persisted = true;
  } catch { /* fall back to tab storage */ }
  try {
    if (persisted) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch { /* in-memory session still works */ }
  lastRefreshAt = Date.now();
  try { localStorage.setItem(LAST_REFRESH_KEY, String(lastRefreshAt)); } catch { /* storage may be disabled */ }
  setSessionSignal(next);
}

export function clearSession(): void {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore storage errors */ }
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore storage errors */ }
  try { localStorage.removeItem(LAST_REFRESH_KEY); } catch { /* ignore storage errors */ }
  lastRefreshAt = 0;
  setSessionSignal(null);
}

async function refreshAuthToken(): Promise<"refreshed" | "invalid" | "unavailable"> {
  const current = session();
  if (!current?.token) return "invalid";
  try {
    const response = await fetch(`${API_BASE}/api/collections/users/auth-refresh`, {
      method: "POST",
      headers: { Authorization: current.token },
    });
    if (response.status === 401 || response.status === 403) return "invalid";
    if (!response.ok) return "unavailable";
    const body = await response.json() as { token?: string };
    if (!body.token) return "invalid";
    setSession(body.token, current.email);
    return "refreshed";
  } catch {
    return "unavailable";
  }
}

async function refreshSessionIfDue(force = false): Promise<"current" | "refreshed" | "invalid" | "unavailable"> {
  if (!authToken()) return "invalid";
  if (!force && Date.now() - lastRefreshAt < AUTH_REFRESH_INTERVAL_MS) return "current";
  if (!authRefreshPromise) {
    authRefreshPromise = refreshAuthToken().finally(() => { authRefreshPromise = null; });
  }
  const result = await authRefreshPromise;
  if (result === "invalid") clearSession();
  return result;
}

export function startSessionKeepAlive(): () => void {
  if (typeof window === "undefined") return () => {};
  const refresh = () => { void refreshSessionIfDue(); };
  refresh();
  const timer = window.setInterval(refresh, AUTH_REFRESH_INTERVAL_MS);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}

export class PocketBaseError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "PocketBaseError";
  }
}

async function sendRequest(path: string, init: RequestInit, token: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", token);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  await refreshSessionIfDue();
  let token = authToken();
  let response = await sendRequest(path, init, token);
  if (response.status === 401 && token) {
    const refresh = await refreshSessionIfDue(true);
    if (refresh === "refreshed") {
      token = authToken();
      response = await sendRequest(path, init, token);
    }
  }
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { message?: string; data?: Record<string, { message?: string }> };
      const fieldErrors = Object.entries(body.data ?? {})
        .map(([field, value]) => `${field}: ${value.message ?? "invalid"}`)
        .join("; ");
      message = [body.message, fieldErrors].filter(Boolean).join(" — ") || message;
    } catch {
      const text = await response.text().catch(() => "");
      if (text) message = text;
    }
    throw new PocketBaseError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function listRecords<T>(
  collection: string,
  perPage = 30,
  sort?: string,
  filter?: string,
): Promise<ListResult<T>> {
  const params = new URLSearchParams({ perPage: String(perPage) });
  if (sort) params.set("sort", sort);
  if (filter) params.set("filter", filter);
  return request<ListResult<T>>(
    `/api/collections/${encodeURIComponent(collection)}/records?${params}`,
  );
}

export async function listAllRecords<T>(collection: string, sort?: string): Promise<T[]> {
  const result: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const params = new URLSearchParams({ page: String(page), perPage: "500" });
    if (sort) params.set("sort", sort);
    const response = await request<ListResult<T>>(
      `/api/collections/${encodeURIComponent(collection)}/records?${params}`,
    );
    result.push(...response.items);
    totalPages = response.totalPages;
    page += 1;
  } while (page <= totalPages);
  return result;
}

export interface FinanceNewsArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

export interface FinanceNewsResponse {
  articles: FinanceNewsArticle[];
  updatedAt: string;
}

export function getFinanceNews(): Promise<FinanceNewsResponse> {
  let timeoutId: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error("Finance headlines request timed out.")), 20_000);
  });
  return Promise.race([request<FinanceNewsResponse>("/api/finance-news"), timeout])
    .finally(() => { if (timeoutId !== undefined) window.clearTimeout(timeoutId); });
}

export async function createRecord<T>(collection: string, data: Record<string, unknown>): Promise<T> {
  return request<T>(`/api/collections/${encodeURIComponent(collection)}/records`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateRecord<T>(
  collection: string,
  id: string,
  data: Record<string, unknown>,
): Promise<T> {
  return request<T>(
    `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(data) },
  );
}

export async function deleteRecord(collection: string, id: string): Promise<void> {
  await request<void>(
    `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function login(identity: string, password: string): Promise<void> {
  const response = await request<{ token: string; record: { email?: string; username?: string } }>(
    "/api/collections/users/auth-with-password",
    { method: "POST", body: JSON.stringify({ identity, password }) },
  );
  setSession(response.token, response.record.email || response.record.username || identity);
}

export async function signUp(email: string, password: string, passwordConfirm: string): Promise<void> {
  await request("/api/collections/users/records", {
    method: "POST",
    body: JSON.stringify({ email, password, passwordConfirm }),
  });

  try {
    await login(email, password);
  } catch {
    throw new Error("Your account was created, but automatic sign-in didn’t complete. Open Sign in and try again.");
  }
}

export function newSourceId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `fin-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error || "Unknown error");
}

export function errorStatus(error: unknown): number | undefined {
  return error instanceof PocketBaseError ? error.status : undefined;
}
