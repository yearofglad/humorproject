"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { MEMBER_RANKS } from "@/lib/member-rank";
import { readOwnRank } from "@/app/rank/actions";
import { MineralBadge } from "./mineral-badge";

type EarnedRank = NonNullable<Awaited<ReturnType<typeof readOwnRank>>>;

export function RankCelebration() {
  const pathname = usePathname();
  const [earned, setEarned] = useState<EarnedRank | null>(null);

  useEffect(() => {
    let active = true;
    async function checkRank() {
      try {
        const rank = await readOwnRank();
        if (!rank || !active || rank.tier === "Banned") return;
        const key = `humorproject:rank-seen:${rank.userId}`;
        const index = MEMBER_RANKS.findIndex(tier => tier.name === rank.tier);
        const previous = localStorage.getItem(key);
        const seen = previous === null ? index : Number(previous);
        if (!Number.isInteger(seen) || index > seen) localStorage.setItem(key, String(index));
        if (previous === null) localStorage.setItem(key, String(index));
        if (Number.isInteger(seen) && index > seen) {
          setEarned(rank);
        }
      } catch {
        // Storage and rank checks are optional feedback. The underlying action has already saved.
      }
    }
    void checkRank();
    window.addEventListener("member-rank-changed", checkRank);
    return () => {
      active = false;
      window.removeEventListener("member-rank-changed", checkRank);
    };
  }, [pathname]);

  return earned ? <RankShower key={earned.tier} name={earned.tier} color={earned.color} onComplete={() => setEarned(null)} /> : null;
}

export function RankShower({ name, color, onComplete }: { name: string; color: string; onComplete: () => void }) {
  const [sprite, setSprite] = useState<string>();
  const captureBadge = useCallback((image: string) => setSprite(image), []);
  useEffect(() => {
    const timeout = window.setTimeout(onComplete, 6000);
    return () => window.clearTimeout(timeout);
  }, [onComplete]);
  return <div className="rank-celebration" key={name}>
    {sprite && <div className="rank-shower" aria-hidden="true">{Array.from({ length: 28 }, (_, i) =>
      <span className="rank-shower-piece" key={i} style={{
        left: `${(i * 37) % 100}%`,
        "--fall-delay": `${(i % 7) * 0.14}s`,
        "--fall-duration": `${2.7 + (i % 5) * 0.25}s`,
        "--drift": `${(i % 2 ? 1 : -1) * (30 + i % 6 * 16)}px`,
        "--spin": `${i % 2 ? 230 : -250}deg`,
        backgroundImage: `url("${sprite}")`,
      } as CSSProperties} />
    )}</div>}
    <div className="rank-earned" role="status">
      <MineralBadge name={name} color={color} onSnapshot={captureBadge} />
      <p className="eyebrow">NEW RANK</p>
      <strong style={{ color }}>{name}</strong>
    </div>
  </div>;
}
