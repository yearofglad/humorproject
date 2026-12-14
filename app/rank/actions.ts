"use server";

import { currentUser, isUserBanned } from "@/lib/profile";
import { memberProgress } from "@/lib/member-progress";

export async function readOwnRank() {
  const user = await currentUser();
  if (!user || await isUserBanned(user.id)) return null;
  const progress = await memberProgress(user.id);
  return progress ? { userId: user.id, tier: progress.tier.name, color: progress.tier.color } : null;
}
