"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { StorageNotice } from "./app-provider";
import { Icon, type IconName } from "./icon";

type NavItem = { href: string; label: string; icon: IconName };

const workLinks: NavItem[] = [
  { href: "/", label: "ホーム", icon: "home" },
  { href: "/packages", label: "受領簿", icon: "list" },
  { href: "/people", label: "宛先と担当", icon: "people" },
];

const otherLinks: NavItem[] = [
  { href: "/stats", label: "集計", icon: "chart" },
  { href: "/backup", label: "バックアップ", icon: "archive" },
  { href: "/about", label: "デモについて", icon: "info" },
];

const newLink: NavItem = { href: "/packages/new", label: "新規登録", icon: "plus" };

const mobileLinks = [workLinks[0], workLinks[1], newLink, workLinks[2]];

function isCurrent(href: string, pathname: string) {
  if (href === "/" || href === newLink.href) return pathname === href;
  if (href === "/packages" && pathname === newLink.href) return false;
  return pathname === href || pathname.startsWith(href + "/");
}

function NavigationLink({
  item,
  pathname,
  onClick,
}: {
  item: NavItem;
  pathname: string;
  onClick?: () => void;
}) {
  return (
    <Link
      className="nav-link"
      href={item.href}
      aria-current={isCurrent(item.href, pathname) ? "page" : undefined}
      onClick={onClick}
    >
      <Icon name={item.icon} size={19} />
      <span>{item.label}</span>
    </Link>
  );
}

function MobileNavigation({ pathname }: { pathname: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <nav className="mobile-nav" aria-label="メインメニュー">
      <div className="mobile-tabs">
        {mobileLinks.map((item) => (
          <NavigationLink
            key={item.href}
            item={item}
            pathname={pathname}
            onClick={() => setExpanded(false)}
          />
        ))}
        <button
          type="button"
          className="nav-link"
          aria-controls="mobile-more"
          aria-expanded={expanded}
          data-current={otherLinks.some((item) => isCurrent(item.href, pathname))}
          onClick={() => setExpanded((value) => !value)}
        >
          <Icon name="more" size={19} />
          <span>その他</span>
        </button>
      </div>
      <div id="mobile-more" className="mobile-more" hidden={!expanded}>
        {otherLinks.map((item) => (
          <NavigationLink
            key={item.href}
            item={item}
            pathname={pathname}
            onClick={() => setExpanded(false)}
          />
        ))}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname().replace(/\/$/, "") || "/";

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        本文へ移動
      </a>
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <Icon name="stamp" size={30} />
          </span>
          <span>
            <strong>とどけカウンター</strong>
            <small>郵便・宅配物の受領簿</small>
          </span>
        </Link>
        <Link className="button sidebar-new" href={newLink.href}>
          <Icon name="plus" size={18} />
          新規受領を登録
        </Link>
        <nav className="sidebar-nav" aria-label="メインメニュー">
          <div>
            {workLinks.map((item) => (
              <NavigationLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
          <div>
            {otherLinks.map((item) => (
              <NavigationLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </nav>
        <div className="sidebar-footer">
          <span className="workspace-mark">東</span>
          <span>
            東口企画<small>架空の事業所</small>
          </span>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <Link href="/" className="mobile-brand">
            <Icon name="stamp" size={23} />
            とどけカウンター
          </Link>
          <span className="workspace-label">
            受付・総務 <span aria-hidden="true">/</span> 東口企画
          </span>
          <Link href="/about" className="demo-label">
            <span className="demo-dot" aria-hidden="true" />
            デモ用の架空データです
          </Link>
        </header>
        <main className="main-content" id="main" tabIndex={-1}>
          <StorageNotice />
          {children}
        </main>
      </div>
      <MobileNavigation key={pathname} pathname={pathname} />
    </div>
  );
}
