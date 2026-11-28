import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/active-session";
import { getCurrentAcademicSession } from "@/lib/db/store";
import AdminShell from "@/components/layout/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "admin") {
    redirect("/teacher");
  }

  const currentSession = await getCurrentAcademicSession();

  return (
    <AdminShell
      user={{
        fullName: session.fullName,
        email: session.email,
        role: session.role,
      }}
      currentSessionName={currentSession.name}
    >
      {children}
    </AdminShell>
  );
}
