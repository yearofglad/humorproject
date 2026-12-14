import { MineralBadge } from "@/app/components/mineral-badge";
import { MemberProgress } from "@/app/components/member-progress";
import { MEMBER_RANKS } from "@/lib/member-rank";
import { memberProgress } from "@/lib/member-progress";
import { MemberCaptions } from "@/app/components/member-captions";
import Image from "next/image";
import { isComplete, requireProfile } from "@/lib/profile";
import { createAuthClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: requestedPage } = await searchParams;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(requestedPage) || 1)));
  const { user, profile } = await requireProfile();
  const rank = await memberProgress(user.id);
  let avatarUrl: string | undefined;
  if (profile.avatar_path?.startsWith(`${user.id}/`)) {
    const { data } = await (await createAuthClient()).storage.from("avatars").createSignedUrl(profile.avatar_path, 300);
    avatarUrl = data?.signedUrl;
  }
  return <main className="page-shell narrow profile-shell">
    <section className="intro">
      <h1>Your profile</h1>
      {!isComplete(profile) && <p className="intro-copy">Add your first and last name to continue.</p>}
    </section>
    <MemberProgress userId={user.id} detailed />
    <section className="notice">
      <div className="profile-heading">
        {avatarUrl ? <Image className="avatar" src={avatarUrl} alt="Your profile photo" width={80} height={80} unoptimized /> : <div className="avatar avatar-placeholder" aria-label="No profile photo">{profile.first_name?.[0] ?? "?"}</div>}
        <div><h2 style={{ color: rank?.tier.color }}>{[profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Personal details"}</h2><p className="muted">{user.email}</p></div>
      </div>
      <ProfileForm firstName={profile.first_name} lastName={profile.last_name} bio={profile.bio} />
    </section>
    <MemberCaptions id={user.id} page={page} />
    <section className="badge-guide" aria-labelledby="badge-guide-heading">
      <h2 id="badge-guide-heading">Badges &amp; name colors</h2>
      <p>Your points determine your badge and the color of your name on your profile, challenge entries, recent ratings, and Taste Twins.</p>
      <p>Each weekly challenge entry earns 30 points. Your first 100 caption ratings earn 1 point each. Your first 100 matchup picks earn 2 points each. Changing a vote adds no points. Your earlier activity counts too.</p>
      <ol className="mineral-tiers">{MEMBER_RANKS.map(tier => <li key={tier.name} aria-current={rank?.tier.name === tier.name ? "step" : undefined}><MineralBadge name={tier.name} color={tier.color} /><strong style={{ color: tier.color }}>{tier.name}</strong><span>{tier.minimum} points</span></li>)}</ol>
    </section>
  </main>;
}
