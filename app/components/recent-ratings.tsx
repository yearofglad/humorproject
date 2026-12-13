import { socialProfiles } from "@/lib/social-profiles";
import Link from "next/link";
import { RatingAvatar } from "./rating-avatar";
import { createAdminClient } from "@/lib/supabase/admin";

type Rating = { user_id: string; caption_id: string; value: number; captions: { content: string } };

export async function RecentRatings({ viewerId }: { viewerId?: string }) {
  // Keep account identifiers server-side; publish profile names and short-lived photo links on public caption activity.
  const db = createAdminClient();
  let query = db.from("caption_votes")
    .select("user_id, caption_id, value, captions!inner(content, is_listed, images!inner(is_published))")
    .eq("captions.is_listed", true).eq("captions.images.is_published", true);
  if (viewerId) query = query.neq("user_id", viewerId);
  const { data, error } = await query.order("created_at", { ascending: false }).order("caption_id").limit(8);
  const ratings = (data ?? []) as unknown as Rating[];
  const voterIds = [...new Set(ratings.map(rating => rating.user_id))];
  const profiles = await socialProfiles(voterIds);
  return <aside className="recent-ratings" aria-labelledby="recent-ratings-heading">
    <h2 id="recent-ratings-heading">Recent ratings</h2>
    {error ? <p className="muted">Ratings unavailable. <Link className="inline-link" href="/">Retry</Link></p> : ratings.length ?
      <ul>{ratings.map((rating, index) => <li key={`${rating.caption_id}-${index}`}>
        <div className="rating-identity"><Link href={`/users/${rating.user_id}`} aria-label={`View ${profiles.get(rating.user_id)?.name || "member"} profile`}><RatingAvatar src={profiles.get(rating.user_id)?.avatar} /></Link><div className="rating-attribution"><Link href={`/users/${rating.user_id}`} className="rating-name" style={{color:profiles.get(rating.user_id)?.color}} title={profiles.get(rating.user_id)?.tier}>{profiles.get(rating.user_id)?.name || "Member"}</Link><span className={`rating-reaction ${rating.value === 1 ? "rating-liked" : ""}`}>{rating.value === 1 ? "Liked this caption" : "Disliked this caption"}</span></div></div>
        <Link href={`/captions/${rating.caption_id}`}>{rating.captions.content}</Link>
      </li>)}</ul> : <p className="muted">No ratings yet.</p>}
  </aside>;
}
