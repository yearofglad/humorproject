import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { weekWindow } from "@/lib/social-utils";
import { memberRank } from "@/lib/member-rank";

export const memberProgress = cache(async (userId: string) => {
  const db = createAdminClient();
  const week = weekWindow();
  const results = await Promise.all([
    db.from("weekly_challenge_entries").select("*", { count: "exact", head: true }).eq("user_id", userId),
    db.from("caption_votes").select("*", { count: "exact", head: true }).eq("user_id", userId),
    db.from("caption_matchup_votes").select("*", { count: "exact", head: true }).eq("user_id", userId),
    db.from("weekly_challenge_entries").select("*", { count: "exact", head: true }).eq("user_id", userId).eq("week_start", week.key),
    db.from("caption_votes").select("*", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", week.start).lt("created_at", week.end),
    db.from("caption_matchup_votes").select("*", { count: "exact", head: true }).eq("user_id", userId).gte("updated_at", week.start).lt("updated_at", week.end),
  ]);
  if (results.some(result => result.error)) return null;
  const profile = await db.from("profiles").select("is_banned").eq("id", userId).single();
  if (profile.error) return null;
  const counts = results.map(result => result.count ?? 0);
  return { ...memberRank(counts[0], counts[1], counts[2], profile.data.is_banned), entries: counts[0],
    goals: [
      { label: "Enter the weekly photo challenge", count: Math.min(counts[3], 1), target: 1, href: "/weekly" },
      { label: "Rate five captions", count: Math.min(counts[4], 5), target: 5, href: "/" },
      { label: "Pick three matchup winners", count: Math.min(counts[5], 3), target: 3, href: "/matchups" },
    ] };
});
