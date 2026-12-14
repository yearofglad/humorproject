export type RankUpdate = { userId: string; tier: string; color: string };

export function publishRankUpdate(rank?: RankUpdate | null) {
  if (rank) window.dispatchEvent(new CustomEvent<RankUpdate>("member-rank-changed", { detail: rank }));
}
