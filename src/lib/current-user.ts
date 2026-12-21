import { auth } from "@/auth";
import { DEFAULT_PROFILE_ID, ensureCandidateProfile } from "@/lib/db";

export async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Authentication required.");
  return session.user.id;
}

export async function getCurrentProfileId(): Promise<string> {
  return (await ensureCandidateProfile(await getCurrentUserId())).id || DEFAULT_PROFILE_ID;
}
