export const MEMBER_RANKS = [
  { name: "Pebble", minimum: 0, color: "#62646b" },
  { name: "Slate", minimum: 50, color: "#475569" },
  { name: "Quartz", minimum: 150, color: "#956035" },
  { name: "Amethyst", minimum: 350, color: "#7c3aed" },
  { name: "Sapphire", minimum: 700, color: "#0033ff" },
  { name: "Diamond", minimum: 1000, color: "#087b88" },
] as const;

export function memberRank(entries: number, ratings: number, matchups: number) {
  const score = entries * 30 + Math.min(ratings, 100) + Math.min(matchups, 100) * 2;
  const index = MEMBER_RANKS.findLastIndex(rank => score >= rank.minimum);
  return { score, tier: MEMBER_RANKS[index], next: MEMBER_RANKS[index + 1] };
}
