import { ReportButton } from "@/app/components/report-button";
import Image from "next/image";
import Link from "next/link";
import { currentUser } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { weekWindow } from "@/lib/social-utils";
import { currentChallenge, type WeeklyChallenge } from "@/lib/weekly-challenge";
import { socialProfiles } from "@/lib/social-profiles";
import { PHOTO_CREDITS } from "@/lib/photo-credits";
import { RatingAvatar } from "@/app/components/rating-avatar";
import { VoteButtons } from "@/app/components/vote-buttons";

type ChallengeRank={caption_id:string;user_id:string;likes:number;place:number;total:number};
export default async function WeeklyPage({searchParams}:{searchParams:Promise<{week?:string;page?:string;entered?:string}>}){
 const params=await searchParams;const window=weekWindow(params.week);const user=await currentUser();const db=createAdminClient();
 const current=await currentChallenge();
 let challenge:WeeklyChallenge|undefined=current;
 if(window.key!==current.week_start){
  const archived=await db.from("weekly_challenges").select("week_start,image_id,starts_at,ends_at,closed_at").eq("week_start",window.key).maybeSingle();
  if(archived.error)throw new Error("Challenge unavailable");
  if(archived.data){const photo=await db.from("images").select("url,description").eq("id",archived.data.image_id).eq("is_published",true).maybeSingle();challenge=photo.data?{...archived.data,image:photo.data}:undefined;}else challenge=undefined;
 }
 const page=Math.min(1000,Math.max(1,Math.floor(Number(params.page)||1)));
 const [topResult,mineResult,listResult,earliest]=await Promise.all([
  challenge?db.rpc("weekly_challenge_rankings",{p_week:challenge.week_start}).order("place").limit(3):Promise.resolve({data:[],error:null}),
  challenge&&user?db.rpc("weekly_challenge_rankings",{p_week:challenge.week_start}).eq("user_id",user.id).maybeSingle():Promise.resolve({data:null,error:null}),
  challenge?db.rpc("weekly_challenge_rankings",{p_week:challenge.week_start}).order("place").range(3+(page-1)*12,3+page*12):Promise.resolve({data:[],error:null}),
  db.from("weekly_challenges").select("week_start").order("week_start").limit(1).maybeSingle()
 ]);
 const top=(topResult.data??[]) as ChallengeRank[];const mine=mineResult.data as ChallengeRank|null;
 const rest=(listResult.data??[]) as ChallengeRank[];const hasMore=rest.length>12;const visible=rest.slice(0,12);
 const rankings=[...top,...visible,...(mine?[mine]:[])];const ids=[...new Set(rankings.map(r=>r.caption_id))];
 const [contents,votes,profiles]=await Promise.all([
  ids.length?db.from("captions").select("id,content").in("id",ids).eq("is_listed",true):Promise.resolve({data:[],error:null}),
  user&&ids.length?db.from("weekly_challenge_votes").select("caption_id,value").eq("user_id",user.id).in("caption_id",ids):Promise.resolve({data:[],error:null}),
  socialProfiles(rankings.map(r=>r.user_id))
 ]);
 const content=new Map(contents.data?.map(c=>[c.id,c.content]));const voteMap=new Map(votes.data?.map(v=>[v.caption_id,v.value]));
 const open=Boolean(challenge&&challenge.week_start===current.week_start&&current.is_open);
 const error=topResult.error||mineResult.error||listResult.error||contents.error||votes.error;
 const credit=challenge?PHOTO_CREDITS[challenge.image.url]:undefined;const total=Number(top[0]?.total??0);
 const dateFormat=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric"});
 const closes=challenge?new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(challenge.closed_at||challenge.ends_at)):"";
 const renderEntry=(entry:ChallengeRank)=>{
  const profile=profiles.get(entry.user_id);const isMine=entry.user_id===user?.id;const likes=Number(entry.likes);
  return <article className={`challenge-entry${isMine?" challenge-entry-mine":""}`} key={entry.caption_id}>
   <div className="challenge-entry-head"><strong className="challenge-place">#{entry.place}</strong><Link href={isMine ? "/profile" : `/users/${entry.user_id}`} className="rating-identity public-person"><RatingAvatar src={profile?.avatar}/><span className="rating-name" style={{color:profile?.color}} title={profile?.tier}>{profile?.name||"Member"}</span></Link>{isMine&&<span className="private-badge">Your entry</span>}</div>
   <Link className="challenge-caption" href={`/captions/${entry.caption_id}`}>{content.get(entry.caption_id)}</Link>
   {open&&!isMine&&!error?<VoteButtons key={`${entry.caption_id}-${voteMap.get(entry.caption_id)??0}-${likes}`} captionId={entry.caption_id} initialVote={voteMap.get(entry.caption_id)} signedIn={Boolean(user)} likes={likes}/>:<p className="muted">{likes} {likes===1?"like":"likes"}</p>}
   <ReportButton captionId={entry.caption_id} content={content.get(entry.caption_id)||"Caption"} signedIn={Boolean(user)} />
  </article>;
 };
 return <main className="page-shell">
  <header className="page-heading"><p className="eyebrow">WEEK OF {dateFormat.format(new Date(window.start))}</p><h1>Weekly photo challenge</h1><p className="page-description">One photo. One entry each. Your likes decide the top three.</p></header>
  <nav className="week-switcher" aria-label="Challenge weeks">{earliest.data&&window.key>earliest.data.week_start&&<Link className="inline-link" href={`/weekly?week=${window.previous}`}>← Previous week</Link>}{window.key!==current.week_start&&<><Link className="inline-link" href={`/weekly?week=${window.next}`}>Next week →</Link><Link className="inline-link" href="/weekly">This week</Link></>}</nav>
  {!challenge?<p className="notice">No challenge ran this week. <Link className="inline-link" href="/weekly">Open this week →</Link></p>:<>
   <section className="challenge-brief" aria-label="This week’s shared photo"><div><Image src={challenge.image.url} alt={challenge.image.description} width={900} height={600} sizes="(max-width: 640px) calc(100vw - 64px), 600px" className="challenge-photo"/>{credit&&<p className="matchup-credit"><a href={credit.source} target="_blank" rel="noreferrer">Photo: {credit.author}</a> · {credit.license}</p>}</div>
    <div className="challenge-invite"><p className="eyebrow">{open?"OPEN NOW":"CHALLENGE CLOSED"}</p><h2>{open?"Make this photo yours":"This week’s results"}</h2><p className="muted">{open?"Generate a caption, edit it, and publish your entry.":"Entries and voting have closed."}</p><p className="challenge-deadline">{open?"Closes":"Closed"} {closes}</p>{open&&!mine&&<Link className="button create-caption-button" href={`/create?challenge=${challenge.week_start}`}>Create a caption</Link>}{mine&&<Link className="inline-link" href={`/captions/${mine.caption_id}`}>View your entry →</Link>}<p className="field-help">New photo every Monday. Ties go to the earlier entry.</p></div>
   </section>
   {params.entered==="1"&&mine&&<p className="form-success challenge-entered" role="status">Your entry is live. Your rank updates as people vote.</p>}
   {error?<p className="notice" role="alert">Rankings unavailable. <Link className="inline-link" href={`/weekly?week=${window.key}`}>Retry</Link></p>:<>
    <section className="your-challenge-rank" aria-label="Your challenge rank">{!user?<Link className="inline-link" href={`/login?next=${encodeURIComponent(`/weekly?week=${window.key}`)}`}>Sign in to see your rank →</Link>:mine?<><div><p className="eyebrow">YOUR {open?"LIVE":"FINAL"} RANK</p><strong>#{mine.place}<span> of {mine.total}</span></strong></div><Link className="challenge-caption" href={`/captions/${mine.caption_id}`}>{content.get(mine.caption_id)}</Link></>:<p className="muted">{open?"Publish your entry to see your rank here.":"You didn’t enter this challenge."}</p>}</section>
    <section className="challenge-leaderboard" aria-labelledby="challenge-top-heading"><div className="challenge-section-heading"><h2 id="challenge-top-heading">Top 3</h2><span className="muted">{open?"Live":"Final"} · {total} {total===1?"entry":"entries"}</span></div><div className="challenge-top-three">{[0,1,2].map(i=>top[i]?renderEntry(top[i]):<div className="challenge-entry challenge-empty" key={i}><strong className="challenge-place">#{i+1}</strong><p className="muted">{open?"Waiting for an entry":"No entry"}</p></div>)}</div></section>
    {!!visible.length&&<section className="challenge-rest" aria-labelledby="challenge-rest-heading"><h2 id="challenge-rest-heading">More entries</h2><div className="challenge-more-entries">{visible.map(renderEntry)}</div></section>}
    {(page>1||hasMore)&&<nav className="pagination" aria-label="Challenge entry pages">{page>1&&<Link href={`/weekly?week=${window.key}&page=${page-1}`}>← Previous</Link>}{hasMore&&<Link href={`/weekly?week=${window.key}&page=${page+1}`}>More entries →</Link>}</nav>}
   </>}
  </>}
  <Link className="inline-link social-back" href="/">← Browse captions</Link>
 </main>;
}
