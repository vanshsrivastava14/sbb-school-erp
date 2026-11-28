import { getSession, SessionPayload } from "@/lib/auth/session";
import { getUserById } from "@/lib/db/store";
import { UserRole } from "@/lib/db/types";

/**
 * Validates the signed JWT cookie against the live database user record.
 * Rejects deleted, suspended, or role-mismatched sessions immediately.
 */
export async function getVerifiedSession(requiredRole?: UserRole): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session) return null;

  const user = await getUserById(session.userId);
  if (!user || !user.isActive) {
    return null;
  }

  if (requiredRole && user.role !== requiredRole) {
    return null;
  }

  return {
    ...session,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}
