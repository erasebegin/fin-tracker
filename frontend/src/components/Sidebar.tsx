import { A, useLocation } from "@solidjs/router";
import { For, Show } from "solid-js";
import { ArrowLeftRight, ChartPie, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Settings2, Tags, Target, Wallet } from "lucide-solid";
import { currentSession } from "../lib/pocketbase";

const links = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/wallets", label: "Wallets", icon: Wallet },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/budgets", label: "Budgets", icon: ChartPie },
  { href: "/objectives", label: "Goals", icon: Target },
];

export default function Sidebar(props: { collapsed: boolean; onToggle: () => void }) {
  const location = useLocation();
  const email = () => currentSession()?.email || "Your account";
  return (
    <aside class="sidebar" classList={{ "is-collapsed": props.collapsed }}>
      <A class="brand" href="/" aria-label="Fin Tracker home">
        <span class="brand-mark">f</span>
        <span class="brand-wordmark">fin<span class="brand-light">tracker</span></span>
      </A>
      <div class="sidebar-label">Workspace</div>
      <nav class="primary-nav" aria-label="Main navigation">
        <For each={links}>
          {(link) => {
            const Icon = link.icon;
            return <A
              href={link.href}
              class="nav-link"
              activeClass="active"
              end={link.href === "/"}
              aria-current={location.pathname === link.href ? "page" : undefined}
              aria-label={props.collapsed ? link.label : undefined}
              title={props.collapsed ? link.label : undefined}
            >
              <span class="nav-icon" aria-hidden="true"><Icon size={19} strokeWidth={1.8} /></span>
              <span class="nav-label">{link.label}</span>
            </A>;
          }}
        </For>
      </nav>
      <div class="sidebar-spacer" />
      <A href="/settings" class="nav-link" activeClass="active" aria-label={props.collapsed ? "Settings" : undefined} title={props.collapsed ? "Settings" : undefined}>
        <span class="nav-icon" aria-hidden="true"><Settings2 size={19} strokeWidth={1.8} /></span>
        <span class="nav-label">Settings</span>
      </A>
      <button class="sidebar-collapse" type="button" onClick={props.onToggle} aria-label={props.collapsed ? "Expand sidebar" : "Collapse sidebar"} title={props.collapsed ? "Expand sidebar" : "Collapse sidebar"}>
        <Show when={props.collapsed} fallback={<PanelLeftClose size={18} aria-hidden="true" />}><PanelLeftOpen size={18} aria-hidden="true" /></Show>
        <span class="nav-label">Collapse sidebar</span>
      </button>
      <div class="sidebar-footer">
        <span class="avatar">{email().charAt(0).toUpperCase()}</span>
        <span class="profile-copy"><strong>Personal space</strong><small title={email()}>{email()}</small></span>
        <A class="profile-more" href="/settings" aria-label="Account settings" title="Account settings">···</A>
      </div>
    </aside>
  );
}
