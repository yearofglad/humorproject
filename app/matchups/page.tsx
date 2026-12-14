import Image from "next/image";
import Link from "next/link";
import {currentUser} from "@/lib/profile";
import {createAuthClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {canOptimizeImage,imageUrl,type FeedCaption} from "@/lib/feed";
import {samePhotoPairs} from "@/lib/social-utils";
import {PHOTO_CREDITS} from "@/lib/photo-credits";
import {MatchupPicker} from "./matchup-picker";
type MatchCaption={id:string;image_id:string;content:string;images:FeedCaption["images"]};
export default async function MatchupsPage({searchParams}:{searchParams:Promise<{pair?:string}>}){
  const user=await currentUser();const client=await createAuthClient();
  const result=await client.from("captions").select("id,image_id,content,images!inner(url,description,storage_path)").eq("is_listed",true).or("generation_id.not.is.null,editorial_generation_id.not.is.null").order("created_at",{ascending:false}).order("id").limit(200);
  const pairs=samePhotoPairs((result.data??[]) as unknown as MatchCaption[]);
  const requested=Math.max(0,Math.floor(Number((await searchParams).pair)||0));
  const index=Number.isFinite(requested)?requested%Math.max(1,pairs.length):0;
  const pair=pairs[index];const photo=pair?await imageUrl(pair[0].images):null;
  const db=createAdminClient();
  const own=user&&pair?await db.from("caption_matchup_votes").select("winner_id").eq("user_id",user.id).eq("caption_a",pair[0].id).eq("caption_b",pair[1].id).maybeSingle():null;
  const winner=own?.data?.winner_id;
  const totals=winner?await Promise.all(pair.map(c=>db.from("caption_matchup_votes").select("winner_id",{count:"exact",head:true}).eq("caption_a",pair[0].id).eq("caption_b",pair[1].id).eq("winner_id",c.id))):null;
  const counts=totals?.every(r=>!r.error)?totals.map(r=>r.count??0):undefined;
  const credit=pair?PHOTO_CREDITS[pair[0].images.url]:undefined;
  return <main className="page-shell studio-shell"><header className="page-heading"><h1>Same photo, different captions</h1><p className="page-description">Which one lands better? Pick a caption to reveal the results.</p></header>
    {result.error||own?.error?<p className="notice" role="alert">Matchups unavailable. <Link href="/matchups" className="inline-link">Retry</Link></p>:!pair?<div className="notice"><h2>No matchups yet</h2><Link className="inline-link" href="/">Browse captions →</Link></div>:<>
      {photo?<Image className="matchup-photo" src={photo} alt={pair[0].images.description} width={900} height={550} sizes="(max-width: 640px) calc(100vw - 32px), 760px" unoptimized={!canOptimizeImage(photo)}/>:<p className="muted">Photo unavailable</p>}
      {credit&&<p className="matchup-credit"><a href={credit.source} target="_blank" rel="noreferrer">Photo: {credit.author}</a> · {credit.license}</p>}
      <MatchupPicker key={`${pair[0].id}-${pair[1].id}`} captions={pair.map(c=>({id:c.id,content:c.content}))} signedIn={Boolean(user)} initialWinner={winner} initialCounts={counts}/>
      {pairs.length>1&&<Link className="button outline" href={`/matchups?pair=${(index+1)%pairs.length}`}>Next matchup →</Link>}
    </>}
    <Link className="inline-link social-back" href="/">← Browse captions</Link>
  </main>;
}
