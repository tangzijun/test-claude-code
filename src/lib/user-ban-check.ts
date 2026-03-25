import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";

export async function isUserBanned(userId: string): Promise<boolean> {
  const [userData] = await db
    .select({ banned: user.banned })
    .from(user)
    .where(eq(user.id, userId));

  return userData?.banned ?? false;
}
