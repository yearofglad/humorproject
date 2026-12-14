export const MEMBER_RANKS = [
  { name: "Silver", minimum: 0, color: "#687588" },
  { name: "Gold", minimum: 50, color: "#a36c08" },
  { name: "Ruby", minimum: 150, color: "#c52d49" },
  { name: "Sapphire", minimum: 350, color: "#0033ff" },
  { name: "Pearl", minimum: 700, color: "#cf4b91" },
  { name: "Diamond", minimum: 1000, color: "#008da8" },
] as const;

export const BANNED_RANK = { name: "Banned", minimum: 0, color: "#ff1838" } as const;

export function memberRank(entries: number, ratings: number, matchups: number, banned = false) {
  const score = entries * 30 + Math.min(ratings, 100) + Math.min(matchups, 100) * 2;
  const index = MEMBER_RANKS.findLastIndex(rank => score >= rank.minimum);
  return { score, tier: banned ? BANNED_RANK : MEMBER_RANKS[index], next: banned ? undefined : MEMBER_RANKS[index + 1] };
}
