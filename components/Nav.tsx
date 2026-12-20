"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/today", label: "Today", short: "Today", icon: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 8 8" /></> },
  { href: "/build", label: "Meal builder", short: "Builder", icon: <path d="M5 20h14M7 16V9a5 5 0 0 1 10 0v7z" /> },
  { href: "/plan", label: "Prep plan", short: "Plan", icon: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></> },
  { href: "/recipes", label: "Recipes", short: "Recipes", icon: <><path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z" /><path d="M6 18a2 2 0 0 1 2-2h10" /></> },
];

const active = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function TopTabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Sections">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(path, i.href) ? "page" : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bottomnav" aria-label="Sections">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(path, i.href) ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{i.icon}</svg>
          {i.short}
        </Link>
      ))}
    </nav>
  );
}
