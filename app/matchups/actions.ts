"use server";
import { memberProgress } from "@/lib/member-progress";
import type { RankUpdate } from "@/lib/rank-events";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/profile";
import { createAuthClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function pickCaption(a: string,b: string,winner: string): Promise<{error?:string;counts?:number[];winner?:string;rank?:RankUpdate}> {
  const user=await requireUser("/matchups");
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(![a,b,winner].every(id=>uuid.test(id))||a>=b||![a,b].includes(winner))return {error:"Choose one of these captions."};
  const client=await createAuthClient();
  const {data,error}=await client.from("captions").select("id,image_id,generation_id,editorial_generation_id,images!inner(is_published)").in("id",[a,b]).eq("is_listed",true).eq("images.is_published",true);
  if(error||data?.length!==2||data[0].image_id!==data[1].image_id||data.some(c=>!c.generation_id&&!c.editorial_generation_id))return {error:"This matchup is no longer available. Try another."};
  const db=createAdminClient();
  const saved=await db.from("caption_matchup_votes").upsert({user_id:user.id,caption_a:a,caption_b:b,winner_id:winner,updated_at:new Date().toISOString()},{onConflict:"user_id,caption_a,caption_b"});
  if(saved.error)return {error:"Your pick wasn’t saved. Please try again."};
  const results=await Promise.all([a,b].map(id=>db.from("caption_matchup_votes").select("winner_id",{count:"exact",head:true}).eq("caption_a",a).eq("caption_b",b).eq("winner_id",id)));
  revalidatePath("/profile"); revalidatePath("/matchups");
  const rank=await memberProgress(user.id).catch(()=>null);
  return {winner,rank:rank?{userId:user.id,tier:rank.tier.name,color:rank.tier.color}:undefined,counts:results.every(r=>!r.error) ? results.map(r=>r.count??0) : undefined};
}
