export const MEMBER_RANKS = [
  { name: "Silver", minimum: 0, color: "#adb9cc" },
  { name: "Gold", minimum: 50, color: "#a36c08" },
  { name: "Ruby", minimum: 150, color: "#c52d49" },
  { name: "Sapphire", minimum: 350, color: "#0033ff" },
  { name: "Pearl", minimum: 700, color: "#f6a6cf" },
  { name: "Diamond", minimum: 1000, color: "#27dcf2" },
] as const;

export function memberRank(entries: number, ratings: number, matchups: number) {
  const score = entries * 30 + Math.min(ratings, 100) + Math.min(matchups, 100) * 2;
  const index = MEMBER_RANKS.findLastIndex(rank => score >= rank.minimum);
  return { score, tier: MEMBER_RANKS[index], next: MEMBER_RANKS[index + 1] };
}
