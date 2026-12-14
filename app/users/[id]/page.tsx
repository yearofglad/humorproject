import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/profile";
import { memberProgress } from "@/lib/member-progress";
import { socialProfiles } from "@/lib/social-profiles";
import { RankSummary } from "@/app/components/member-progress";
import { MemberCaptions } from "@/app/components/member-captions";

export default async function PublicProfile({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const user = await currentUser();
  if (user?.id.toLowerCase() === id.toLowerCase()) redirect("/profile");
  const profile = (await socialProfiles([id])).get(id);
  if (!profile) notFound();
  const rank = await memberProgress(id);
  const { page: requestedPage } = await searchParams;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(requestedPage) || 1)));
  return <main className="page-shell narrow profile-shell">
    <section className="intro"><h1>Profile</h1></section>
    {rank && <section className="member-progress" aria-label="Rank"><RankSummary progress={rank} /></section>}
    <section className="notice">
      <div className="profile-heading">
        {profile.avatar ? <Image className="avatar" src={profile.avatar} alt={`${profile.name}'s profile photo`} width={80} height={80} unoptimized /> : <div className="avatar avatar-placeholder">{profile.name[0]}</div>}
        <h2 style={{ color: profile.color }}>{profile.name}</h2>
      </div>
      {profile.bio && <p className="profile-bio">{profile.bio}</p>}
    </section>
    <MemberCaptions id={id} page={page} />
  </main>;
}
