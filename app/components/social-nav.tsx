"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";

const sections = [
  { href: "/", label: "Gallery" },
  { href: "/weekly", label: "Caption of the week" },
  { href: "/matchups", label: "Caption matchups" },
  { href: "/twins", label: "Taste twins" },
];

export function SocialNav() {
  const pathname = usePathname();
  const selected = sections.findIndex(section => section.href === pathname);
  if (selected < 0) return null;
  return <div className="section-switcher-shell page-shell">
    <nav className="section-switcher" aria-label="Main sections" style={{ "--selected-section": selected } as CSSProperties}>
      <span className="section-switcher-thumb" aria-hidden="true" />
      {sections.map((section, index) => <Link key={section.href} href={section.href} aria-current={index === selected ? "page" : undefined}>{section.label}</Link>)}
    </nav>
  </div>;
}
