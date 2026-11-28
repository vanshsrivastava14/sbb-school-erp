import { unstable_noStore as noStore } from "next/cache";
import { getAllUsers, getClasses, getSections, getTeacherAssignments, invalidateDbCache } from "@/lib/db/store";
import { getSession } from "@/lib/auth/session";
import TeacherManagementClient from "@/components/teachers/TeacherManagementClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminTeachersPage() {
  noStore();
  invalidateDbCache();
  const session = await getSession();
  const allUsers = await getAllUsers();
  const currentAdmin =
    (session ? allUsers.find((u) => u.id === session.userId) : undefined) ||
    allUsers.find((u) => u.role === "admin") ||
    null;
  const classes = await getClasses();
  const sections = await getSections();
  const assignments = await getTeacherAssignments();

  return (
    <TeacherManagementClient
      teachers={allUsers}
      classes={classes}
      sections={sections}
      assignments={assignments}
      currentAdmin={currentAdmin}
    />
  );
}
