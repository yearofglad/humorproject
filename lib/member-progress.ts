import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberRank } from "@/lib/member-rank";

export type MemberActivity = {
  user_id: string; is_banned: boolean; entries_count: number; ratings_count: number; picks_count: number;
  weekly_entries: number; weekly_ratings: number; weekly_picks: number; published_captions: number; received_likes: number;
};
function progressFromActivity(row: MemberActivity) {
  return {
    ...memberRank(Number(row.entries_count), Number(row.ratings_count), Number(row.picks_count), row.is_banned),
    entries: Number(row.entries_count), captions: Number(row.published_captions), likes: Number(row.received_likes),
    goals: [
      { label: "Enter the weekly photo challenge", count: Math.min(Number(row.weekly_entries), 1), target: 1, href: "/weekly" },
      { label: "Rate five captions", count: Math.min(Number(row.weekly_ratings), 5), target: 5, href: "/" },
      { label: "Pick three matchup winners", count: Math.min(Number(row.weekly_picks), 3), target: 3, href: "/matchups" },
    ],
  };
}
type Progress = ReturnType<typeof progressFromActivity>;
// React's cache is scoped to the current server request, including ban status.
const requestProgress = cache(() => new Map<string, Promise<Progress | null>>());

export async function memberProgressMany(userIds: string[]) {
  const ids = [...new Set(userIds)];
  const pending = requestProgress();
  const missing = ids.filter(id => !pending.has(id));
  for (let offset = 0; offset < missing.length; offset += 100) {
    const batchIds = missing.slice(offset, offset + 100);
    const batch = (async () => {
      const { data, error } = await createAdminClient().rpc("member_activity_stats", { p_users: batchIds });
      if (error) return new Map<string, Progress>();
      return new Map((data as MemberActivity[]).map(row => [row.user_id, progressFromActivity(row)]));
    })();
    for (const id of batchIds) pending.set(id, batch.then(rows => rows.get(id) ?? null));
  }
  const result = new Map<string, Progress>();
  const rows = await Promise.all(ids.map(async id => [id, await pending.get(id)] as const));
  for (const [id, progress] of rows) if (progress) result.set(id, progress);
  return result;
}
export const memberProgress = cache(async (userId: string) => (await memberProgressMany([userId])).get(userId) ?? null);
