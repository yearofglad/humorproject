import { MemberProgress } from "@/app/components/member-progress";
import { memberProgress } from "@/lib/member-progress";
import Image from "next/image";
import { isComplete, requireProfile } from "@/lib/profile";
import { createAuthClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const { user, profile } = await requireProfile();
  const rank = await memberProgress(user.id);
  let avatarUrl: string | undefined;
  if (profile.avatar_path?.startsWith(`${user.id}/`)) {
    const { data } = await (await createAuthClient()).storage.from("avatars").createSignedUrl(profile.avatar_path, 300);
    avatarUrl = data?.signedUrl;
  }
  return <main className="page-shell narrow">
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
      <ProfileForm firstName={profile.first_name} lastName={profile.last_name} />
    </section>
  </main>;
}
