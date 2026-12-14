import { redirect } from "next/navigation";
import { currentUser, isUserBanned } from "@/lib/profile";
import { MineralBadge } from "@/app/components/mineral-badge";
import { BANNED_RANK } from "@/lib/member-rank";

export default async function BannedPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!await isUserBanned(user.id)) redirect("/profile");
  return <main className="page-shell narrow banned-page">
    <MineralBadge name={BANNED_RANK.name} color={BANNED_RANK.color} />
    <h1 style={{color:BANNED_RANK.color}}>Banned</h1>
    <p>Your account is banned. Contact an admin to appeal.</p>
  </main>;
}
