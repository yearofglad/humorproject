import Link from "next/link";
export function SocialNav({ active }: { active?: string }) {
  return <nav className="social-nav" aria-label="Discover captions">
    <Link href="/weekly" aria-current={active === "weekly" ? "page" : undefined}>Caption of the week</Link>
    <Link href="/matchups" aria-current={active === "matchups" ? "page" : undefined}>Same photo, different captions</Link>
    <Link href="/twins" aria-current={active === "twins" ? "page" : undefined}>Taste twins</Link>
  </nav>;
}
