"use server";
import { memberProgress } from "@/lib/member-progress";
import type { RankUpdate } from "@/lib/rank-events";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/profile";
import { createAuthClient } from "@/lib/supabase/server";

export async function rateCaption(captionId: string, value: number): Promise<{ error?: string; value?: number; rank?: RankUpdate }> {
  const user = await requireUser();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(captionId) || ![1, -1].includes(value)) return { error: "Choose Funny or Not for me." };
  const admin=createAdminClient();
  const entry=await admin.from("weekly_challenge_entries").select("caption_id").eq("caption_id",captionId).maybeSingle();
  if(entry.error)return {error:"Ratings are temporarily unavailable. Please try again."};
  if(entry.data){
    const result=await admin.rpc("rate_weekly_entry",{p_actor:user.id,p_caption:captionId,p_value:value});
    if(result.error)return {error:result.error.message.includes("CHALLENGE_CLOSED")?"Voting for this challenge has closed.":result.error.message.includes("OWN_CHALLENGE_ENTRY")?"You can’t vote for your own challenge entry.":"Your rating wasn’t saved. Please try again."};
    revalidatePath("/profile"); revalidatePath("/");revalidatePath("/weekly");revalidatePath("/twins");revalidatePath(`/captions/${captionId}`);return {value,rank:await savedRank(user.id)};
  }
  const supabase = await createAuthClient();
  // First rating inserts a row. A repeat or concurrent click never duplicates it.
  const { data, error } = await supabase.from("caption_votes").insert({ caption_id: captionId, user_id: user.id, value }).select("value").single();
  if (error?.code === "23505") {
    const { data: updated, error: updateError } = await supabase.from("caption_votes").update({ value })
      .eq("caption_id", captionId).eq("user_id", user.id).select("value").single();
    if (updateError || !updated) return { error: "Your rating wasn’t saved. Please try again." };
  } else if (error || !data) return { error: "Your rating wasn’t saved. Please try again." };
  revalidatePath("/"); revalidatePath("/weekly"); revalidatePath("/twins"); revalidatePath(`/captions/${captionId}`);
  return { value, rank: await savedRank(user.id) };
}


async function savedRank(userId: string): Promise<RankUpdate | undefined> {
  const rank = await memberProgress(userId).catch(() => null);
  return rank ? { userId, tier: rank.tier.name, color: rank.tier.color } : undefined;
}
