import { A, useLocation } from "@solidjs/router";
import { For } from "solid-js";

const links = [
  { href: "/", label: "Overview", icon: "◫" },
  { href: "/transactions", label: "Transactions", icon: "↕" },
  { href: "/wallets", label: "Wallets", icon: "▣" },
  { href: "/categories", label: "Categories", icon: "◉" },
  { href: "/budgets", label: "Budgets", icon: "▤" },
  { href: "/objectives", label: "Objectives", icon: "◎" },
];

export default function Sidebar() {
  const location = useLocation();
  return (
    <aside class="sidebar">
      <A class="brand" href="/" aria-label="Fin Tracker home">
        <span class="brand-mark">f</span>
        <span>fin<span class="brand-light">tracker</span></span>
      </A>
      <div class="sidebar-label">Workspace</div>
      <nav class="primary-nav" aria-label="Main navigation">
        <For each={links}>
          {(link) => (
            <A
              href={link.href}
              class="nav-link"
              activeClass="active"
              end={link.href === "/"}
              aria-current={location.pathname === link.href ? "page" : undefined}
            >
              <span class="nav-icon" aria-hidden="true">{link.icon}</span>
              {link.label}
            </A>
          )}
        </For>
      </nav>
      <div class="sidebar-spacer" />
      <A href="/settings" class="nav-link" activeClass="active">
        <span class="nav-icon" aria-hidden="true">⚙</span>
        Settings
      </A>
      <div class="sidebar-footer">
        <span class="avatar">C</span>
        <span class="profile-copy"><strong>Personal space</strong><small>Private finances</small></span>
        <span class="profile-more" aria-hidden="true">···</span>
      </div>
    </aside>
  );
}
