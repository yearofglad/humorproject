import Link from "next/link";
import { memberProgress } from "@/lib/member-progress";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/profile";
import { CAPTION_FIELDS, captionLikes, imageUrls, type FeedCaption } from "@/lib/feed";
import { CaptionCard } from "./caption-card";
import { createAuthClient } from "@/lib/supabase/server";

export async function MemberCaptions({ id, page = 1 }: { id: string; page?: number }) {
  const db = createAdminClient();
  const user = await currentUser();
  const profilePath = user?.id === id ? "/profile" : `/users/${id}`;
  const [published, progress] = await Promise.all([
    db.from("captions").select(`${CAPTION_FIELDS}, generations!inner(user_id)`)
      .eq("generations.user_id", id).eq("is_listed", true).eq("images.is_published", true)
      .order("created_at", { ascending: false }).order("id")
      .range((page - 1) * 12, page * 12),
    memberProgress(id),
  ]);
  const captions = (published.data ?? []).slice(0, 12) as unknown as FeedCaption[];
  const captionIds = captions.map(caption => caption.id);
  let likes = new Map<string, number>();
  let countsUnavailable = false;
  try { likes = await captionLikes(captionIds); } catch { countsUnavailable = true; }
  const photos = await imageUrls(captions.map(caption => caption.images));
  const auth = await createAuthClient();
  const votes = user && captionIds.length
    ? await auth.from("caption_votes").select("caption_id,value").eq("user_id", user.id).in("caption_id", captionIds)
    : { data: [], error: null };
  const voteMap = new Map(votes.data?.map(vote => [vote.caption_id, vote.value]));
  return <>
    <dl className="public-profile-stats">
      <div><dt>Funny likes received</dt><dd>{progress ? progress.likes.toLocaleString() : "Unavailable"}</dd></div>
      <div><dt>Captions published</dt><dd>{progress ? progress.captions.toLocaleString() : "Unavailable"}</dd></div>
    </dl>
    <section aria-labelledby="member-captions-heading">
      <h2 id="member-captions-heading" className="member-captions-heading">Captions</h2>
      {published.error ? <p className="notice" role="alert">Captions unavailable. <Link className="inline-link" href={profilePath}>Retry</Link></p>
        : !captions.length ? <p className="notice">{page === 1 ? "No published captions yet." : "No more captions."}</p>
        : <><div className="gallery member-gallery">{captions.map(caption => <CaptionCard key={`${caption.id}-${voteMap.get(caption.id) ?? 0}`} caption={caption} photoUrl={photos.get(caption.images.storage_path || caption.images.url) ?? null}
          signedIn={Boolean(user) && !votes.error} vote={voteMap.get(caption.id)} likes={countsUnavailable ? undefined : likes.get(caption.id)} />)}</div></>}
      {votes.error && <p className="form-error">Your ratings couldn’t be loaded. Refresh to rate these captions.</p>}
      <nav className="pagination" aria-label="User caption pages">
        {page > 1 && <Link href={`${profilePath}?page=${page - 1}`}>← Previous</Link>}
        {(published.data?.length ?? 0) > 12 && <Link href={`${profilePath}?page=${page + 1}`}>More captions →</Link>}
      </nav>
    </section>
  </>;
}
