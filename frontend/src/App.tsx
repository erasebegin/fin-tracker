import { A, Navigate, Route, Router, useLocation, useNavigate } from "@solidjs/router";
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { Plus } from "lucide-solid";
import Sidebar from "./components/Sidebar";
import Auth from "./routes/Auth";
import Dashboard from "./routes/Dashboard";
import Transactions from "./routes/Transactions";
import Wallets from "./routes/Wallets";
import Categories from "./routes/Categories";
import Budgets from "./routes/Budgets";
import Objectives from "./routes/Objectives";
import Settings from "./routes/Settings";
import { authToken, startSessionKeepAlive } from "./lib/pocketbase";
import "./styles/global.css";
import "./styles/dashboard.css";
import "./styles/auth.css";

const swipeTabPaths = ["/", "/transactions", "/wallets", "/categories", "/budgets", "/objectives"];
const authPaths = ["/login", "/signup"];

function Layout(props: { children?: import("solid-js").JSX.Element }) {
  const location = useLocation();
  const navigate = useNavigate();
  let touchStart: { x: number; y: number } | undefined;
  const authRoute = () => authPaths.includes(location.pathname);
  const loginHref = () => {
    const returnTo = `${location.pathname}${location.search}`;
    return `/login?returnTo=${encodeURIComponent(returnTo)}`;
  };
  const hasPageAction = () => ["/categories", "/budgets", "/objectives"].includes(location.pathname);
  const [sidebarCollapsed, setSidebarCollapsed] = createSignal(window.localStorage.getItem("fin-sidebar-collapsed") === "true");

  function toggleSidebar() {
    const collapsed = !sidebarCollapsed();
    setSidebarCollapsed(collapsed);
    window.localStorage.setItem("fin-sidebar-collapsed", String(collapsed));
  }

  function startTabSwipe(event: TouchEvent) {
    touchStart = undefined;
    if (window.innerWidth > 760 || !authToken()) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || !touch || touch.clientX < 48 || touch.clientX > window.innerWidth - 48) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input, textarea, select, a, [role='dialog'], [contenteditable='true'], button:not(.mobile-transaction-card):not(.wallet-row-button)")) return;
    const scrollRegion = target instanceof Element ? target.closest<HTMLElement>(".table-scroll") : null;
    if (scrollRegion && scrollRegion.scrollWidth > scrollRegion.clientWidth + 1) return;
    touchStart = { x: touch.clientX, y: touch.clientY };
  }

  function finishTabSwipe(event: TouchEvent) {
    const start = touchStart;
    touchStart = undefined;
    if (!start || window.innerWidth > 760 || !authToken()) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 70 || Math.abs(deltaX) < Math.abs(deltaY) * 1.3) return;
    const currentIndex = swipeTabPaths.indexOf(location.pathname);
    if (currentIndex < 0) return;
    const nextIndex = currentIndex + (deltaX < 0 ? 1 : -1);
    const nextPath = swipeTabPaths[nextIndex];
    if (nextPath) navigate(nextPath);
  }

  return (
    <Show when={!authRoute()} fallback={props.children}>
      <Show when={authToken()} fallback={<Navigate href={loginHref()} />}>
        <div class="app-shell" classList={{ "sidebar-is-collapsed": sidebarCollapsed() }}>
          <Sidebar collapsed={sidebarCollapsed()} onToggle={toggleSidebar} />
          <main class="main-content" onTouchStart={startTabSwipe} onTouchEnd={finishTabSwipe} onTouchCancel={() => { touchStart = undefined; }}>
            {props.children}
          </main>
          <Show when={!hasPageAction()}>
            <button class="floating-add-transaction" classList={{ "dashboard-floating-action": location.pathname === "/" }} type="button" onClick={() => navigate("/transactions?add=1", { state: { returnAfterTransaction: true } })} aria-label="Add transaction" title="Add transaction">
              <Plus size={21} strokeWidth={2.5} aria-hidden="true" />
              <span>Add transaction</span>
            </button>
          </Show>
        </div>
      </Show>
    </Show>
  );
}

export default function App() {
  onMount(() => {
    const stopSessionKeepAlive = startSessionKeepAlive();
    const applyTheme = () => {
      const hour = new Date().getHours();
      document.documentElement.dataset.theme = hour >= 19 || hour < 7 ? "dark" : "light";
    };
    const updateOnVisibility = () => {
      if (!document.hidden) applyTheme();
    };

    applyTheme();
    const interval = window.setInterval(applyTheme, 60_000);
    window.addEventListener("focus", applyTheme);
    document.addEventListener("visibilitychange", updateOnVisibility);
    onCleanup(() => {
      stopSessionKeepAlive();
      window.clearInterval(interval);
      window.removeEventListener("focus", applyTheme);
      document.removeEventListener("visibilitychange", updateOnVisibility);
    });
  });

  return (
    <Router root={Layout}>
      <Route path="/login" component={() => <Auth mode="signin" />} />
      <Route path="/signup" component={() => <Auth mode="signup" />} />
      <Route path="/" component={Dashboard} />
      <Route path="/transactions" component={Transactions} />
      <Route path="/wallets" component={Wallets} />
      <Route path="/categories" component={Categories} />
      <Route path="/budgets" component={Budgets} />
      <Route path="/objectives" component={Objectives} />
      <Route path="/settings" component={Settings} />
      <Route path="*404" component={() => <section class="page"><h1>Page not found</h1><A class="text-link" href="/">Return to overview</A></section>} />
    </Router>
  );
}
