import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

type Rating = { caption_id: string; value: number; captions: { content: string } };

export async function RecentRatings({ viewerId }: { viewerId?: string }) {
  // Only published, listed captions enter this public activity list. Never return voter identities.
  let query = createAdminClient().from("caption_votes")
    .select("caption_id, value, captions!inner(content, is_listed, images!inner(is_published))")
    .eq("captions.is_listed", true).eq("captions.images.is_published", true);
  if (viewerId) query = query.neq("user_id", viewerId);
  const { data, error } = await query.order("created_at", { ascending: false }).order("caption_id").limit(8);
  const ratings = (data ?? []) as unknown as Rating[];
  return <aside className="recent-ratings" aria-labelledby="recent-ratings-heading">
    <h2 id="recent-ratings-heading">Recent ratings</h2>
    {error ? <p className="muted">Ratings unavailable. <Link className="inline-link" href="/">Retry</Link></p> : ratings.length ?
      <ul>{ratings.map((rating, index) => <li key={`${rating.caption_id}-${index}`}>
        <span className={`rating-label ${rating.value === 1 ? "rating-like" : "rating-dislike"}`}>{rating.value === 1 ? "Like" : "Dislike"}</span>
        <Link href={`/captions/${rating.caption_id}`}>{rating.captions.content}</Link>
      </li>)}</ul> : <p className="muted">No ratings yet.</p>}
  </aside>;
}
