import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/active-session";
import { getCurrentAcademicSession } from "@/lib/db/store";
import TeacherShell from "@/components/layout/TeacherShell";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login");
  }

  const currentSession = await getCurrentAcademicSession();

  return (
    <TeacherShell
      user={{
        fullName: session.fullName,
        email: session.email,
        role: session.role,
      }}
      currentSessionName={currentSession.name}
    >
      {children}
    </TeacherShell>
  );
}
