import Link from "next/link";
import { currentUser } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { socialProfiles } from "@/lib/social-profiles";
import { RatingAvatar } from "@/app/components/rating-avatar";

type Twin = { user_id: string; agreed: number; shared: number };
export default async function TwinsPage() {
  const user=await currentUser();
  const result=user ? await createAdminClient().rpc("social_taste_twins",{p_user:user.id}) : null;
  const twins=(result?.data??[]) as Twin[];
  const profiles=await socialProfiles(twins.map(t=>t.user_id));
  return <main className="page-shell narrow">
    <header className="page-heading"><h1>Taste twins</h1><p className="page-description">People who agree with your likes and dislikes. At least 3 shared ratings and 70% agreement.</p></header>
    {!user ? <div className="notice"><Link className="button" href="/login?next=%2Ftwins">Sign in to find your twins</Link></div> : result?.error ? <p className="notice" role="alert">Taste twins unavailable. <Link className="inline-link" href="/twins">Retry</Link></p> : !twins.length ? <div className="notice"><h2>No taste twins yet</h2><p className="muted">Rate more captions to find a match.</p><Link className="inline-link" href="/">Browse & rate →</Link></div> : <ul className="taste-list">{twins.map(twin=>{
      const profile=profiles.get(twin.user_id);
      return <li key={twin.user_id}><Link href={`/users/${twin.user_id}`} className="taste-person public-person"><RatingAvatar src={profile?.avatar}/><strong style={{color:profile?.color}} title={profile?.tier}>{profile?.name||"Member"}</strong></Link><div className="taste-score"><strong>{Math.round(Number(twin.agreed)/Number(twin.shared)*100)}%</strong><span>{twin.agreed} of {twin.shared} shared ratings</span></div></li>;
    })}</ul>}
    <Link className="inline-link social-back" href="/">← Browse captions</Link>
  </main>;
}
