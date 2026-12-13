import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/profile";
import { memberProgress } from "@/lib/member-progress";
import { socialProfiles } from "@/lib/social-profiles";
import { CAPTION_FIELDS, captionLikes, type FeedCaption } from "@/lib/feed";
import { CaptionCard } from "@/app/components/caption-card";
import { MineralBadge } from "@/app/components/mineral-badge";
import { RatingAvatar } from "@/app/components/rating-avatar";
import { createAuthClient } from "@/lib/supabase/server";

export default async function PublicProfile({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { page: requestedPage } = await searchParams;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(requestedPage) || 1)));
  const db = createAdminClient();
  const profiles = await socialProfiles([id]);
  const profile = profiles.get(id);
  if (!profile) notFound();
  const user = await currentUser();
  const [rank, published, received] = await Promise.all([
    memberProgress(id),
    db.from("captions").select(`${CAPTION_FIELDS}, generations!inner(user_id)`, { count: "exact" })
      .eq("generations.user_id", id).eq("is_listed", true).eq("images.is_published", true)
      .order("created_at", { ascending: false }).order("id")
      .range((page - 1) * 12, page * 12 - 1),
    db.from("caption_votes").select("caption_id, captions!inner(is_listed, generations!inner(user_id), images!inner(is_published))", { count: "exact", head: true })
      .eq("value", 1).neq("user_id", id).eq("captions.generations.user_id", id)
      .eq("captions.is_listed", true).eq("captions.images.is_published", true),
  ]);
  const captions = (published.data ?? []) as unknown as FeedCaption[];
  const captionIds = captions.map(caption => caption.id);
  let likes = new Map<string, number>();
  let countsUnavailable = false;
  try { likes = await captionLikes(captionIds); } catch { countsUnavailable = true; }
  const auth = await createAuthClient();
  const votes = user && captionIds.length
    ? await auth.from("caption_votes").select("caption_id,value").eq("user_id", user.id).in("caption_id", captionIds)
    : { data: [], error: null };
  const voteMap = new Map(votes.data?.map(vote => [vote.caption_id, vote.value]));
  return <main className="page-shell">
    <Link className="inline-link" href="/">← Gallery</Link>
    <header className="public-profile-heading">
      <div className="public-profile-person"><RatingAvatar src={profile.avatar} /><h1 style={{ color: profile.color }}>{profile.name}</h1></div>
      {rank ? <div className="public-profile-rank"><MineralBadge name={rank.tier.name} color={rank.tier.color} /><strong style={{ color: rank.tier.color }}>{rank.tier.name}</strong><span className="muted">{rank.score} points</span></div> : <p className="muted">Rank unavailable. Refresh to retry.</p>}
      {user?.id === id && <Link className="inline-link" href="/profile">Edit your profile →</Link>}
    </header>
    <dl className="public-profile-stats">
      <div><dt>Funny likes received</dt><dd>{received.error ? "Unavailable" : (received.count ?? 0).toLocaleString()}</dd></div>
      <div><dt>Captions published</dt><dd>{published.error ? "Unavailable" : (published.count ?? 0).toLocaleString()}</dd></div>
    </dl>
    <section aria-labelledby="member-captions-heading">
      <h2 id="member-captions-heading" className="member-captions-heading">Captions</h2>
      {published.error ? <p className="notice" role="alert">Captions unavailable. <Link className="inline-link" href={`/users/${id}`}>Retry</Link></p>
        : !captions.length ? <p className="notice">{page === 1 ? "No published captions yet." : "No more captions."}</p>
        : <><div className="gallery">{captions.map(caption => <CaptionCard key={`${caption.id}-${voteMap.get(caption.id) ?? 0}`} caption={caption}
          signedIn={Boolean(user) && !votes.error} vote={voteMap.get(caption.id)} likes={countsUnavailable ? undefined : likes.get(caption.id)} />)}</div></>}
      {votes.error && <p className="form-error">Your ratings couldn’t be loaded. Refresh to rate these captions.</p>}
      <nav className="pagination" aria-label="User caption pages">
        {page > 1 && <Link href={`/users/${id}?page=${page - 1}`}>← Previous</Link>}
        {page * 12 < (published.count ?? 0) && <Link href={`/users/${id}?page=${page + 1}`}>More captions →</Link>}
      </nav>
    </section>
  </main>;
}
