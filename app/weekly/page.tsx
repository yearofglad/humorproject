import Link from "next/link";
import { currentUser } from "@/lib/profile";
import { createAuthClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAPTION_FIELDS, type FeedCaption } from "@/lib/feed";
import { weekWindow } from "@/lib/social-utils";
import { socialProfiles } from "@/lib/social-profiles";
import { CaptionCard } from "@/app/components/caption-card";
import { RatingAvatar } from "@/app/components/rating-avatar";
import { SocialNav } from "@/app/components/social-nav";

type WeeklyCaption = FeedCaption & { images: FeedCaption["images"] & { owner_id: string | null } };
export default async function WeeklyPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const week = weekWindow((await searchParams).week);
  const user = await currentUser();
  const db = await createAuthClient();
  const ranks = await createAdminClient().from("caption_rankings").select("id, funny_count")
    .eq("is_listed", true).gte("created_at", week.start).lt("created_at", week.end)
    .order("funny_count", { ascending: false }).order("created_at").order("id").limit(10);
  const ids = ranks.data?.map(r=>r.id) ?? [];
  const rows = ids.length ? await db.from("captions").select(CAPTION_FIELDS.replace("storage_path)", "storage_path, owner_id)")).in("id", ids).eq("is_listed", true) : { data: [], error: null };
  const captions = new Map(((rows.data ?? []) as unknown as WeeklyCaption[]).map(c=>[c.id,c]));
  const profiles = await socialProfiles([...captions.values()].flatMap(c=>c.images.owner_id ? [c.images.owner_id] : []));
  const votes = user && ids.length ? await db.from("caption_votes").select("caption_id,value").eq("user_id", user.id).in("caption_id",ids) : { data: [], error: null };
  const voteMap = new Map(votes.data?.map(v=>[v.caption_id,v.value]));
  const highest = Number(ranks.data?.[0]?.funny_count ?? 0);
  const latest = !ids.length && !ranks.error ? await createAdminClient().from("caption_rankings").select("created_at").eq("is_listed",true).order("created_at",{ascending:false}).limit(1).maybeSingle() : null;
  const latestWeek = latest?.data ? weekWindow(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(latest.data.created_at))) : null;
  const title = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"America/New_York"}).format(new Date(week.start));
  return <main className="page-shell"><SocialNav active="weekly" />
    <header className="page-heading"><p className="eyebrow">WEEK OF {title}</p><h1>Caption of the week</h1><p className="page-description">Captions posted this week, ranked by likes. Resets Monday, New York time.</p></header>
    <nav className="week-switcher" aria-label="Leaderboard weeks"><Link className="inline-link" href={`/weekly?week=${week.previous}`}>← Previous week</Link>{!week.current && <><Link className="inline-link" href={`/weekly?week=${week.next}`}>Next week →</Link><Link className="inline-link" href="/weekly">This week</Link></>}</nav>
    {ranks.error || rows.error ? <p className="notice" role="alert">Leaderboard unavailable. <Link className="inline-link" href={`/weekly?week=${week.key}`}>Retry</Link></p> : !ids.length ? <div className="notice"><h2>No captions this week yet</h2><Link className="inline-link" href="/create">Create a caption →</Link>{latestWeek && latestWeek.key!==week.key && <Link className="inline-link latest-week" href={`/weekly?week=${latestWeek.key}`}>Latest active week →</Link>}</div> : <ol className="weekly-gallery">{ranks.data!.map((row,index)=>{
      const caption = captions.get(row.id); if(!caption) return null;
      const count=Number(row.funny_count); const creator=caption.images.owner_id ? profiles.get(caption.images.owner_id) : undefined;
      const rank=1+ranks.data!.filter(r=>Number(r.funny_count)>count).length;
      const leading=highest>0&&count===highest;
      return <li key={row.id} className={leading ? "weekly-entry weekly-leader" : "weekly-entry"}>
        <div className="weekly-place"><strong>#{rank}</strong><span>{leading ? `${rank===1&&ranks.data!.filter(r=>Number(r.funny_count)===highest).length>1 ? "Tied · " : ""}${week.current ? "Leading this week" : "Caption of the week"}` : count ? "" : week.current ? "Voting open" : "No likes"}</span></div>
        {creator && <div className="caption-creator"><RatingAvatar src={creator.avatar} /><span>Caption by {creator.name}</span></div>}
        <CaptionCard key={`${row.id}-${voteMap.get(row.id)??0}-${count}`} caption={caption} vote={voteMap.get(row.id)} likes={count} signedIn={Boolean(user)&&!votes.error} />
        {index===0&&votes.error&&<p className="form-error">Refresh to load your previous ratings.</p>}
      </li>;
    })}</ol>}
    <Link className="inline-link social-back" href="/">← Browse captions</Link>
  </main>;
}
