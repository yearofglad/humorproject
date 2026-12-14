import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
export type WeeklyChallenge = { week_start:string;image_id:string;starts_at:string;ends_at:string;closed_at?:string|null;is_open?:boolean;image:{url:string;description:string} };
export async function currentChallenge():Promise<WeeklyChallenge> {
 const db=createAdminClient();
 const {data,error}=await db.rpc("ensure_weekly_challenge").single();
 if(error||!data)throw new Error("CHALLENGE_UNAVAILABLE");
 const challenge=data as unknown as Omit<WeeklyChallenge,"image">;
 const photo=await db.from("images").select("url,description").eq("id",challenge.image_id).eq("is_published",true).single();
 if(photo.error||!photo.data)throw new Error("CHALLENGE_PHOTO_UNAVAILABLE");
 return {...challenge,ends_at:challenge.closed_at || challenge.ends_at,is_open:!challenge.closed_at,image:photo.data} as WeeklyChallenge;
}
export function challengeTopic(url:string){return url.includes("dorm")?"dorm":url.includes("butler")?"campus":"city";}
