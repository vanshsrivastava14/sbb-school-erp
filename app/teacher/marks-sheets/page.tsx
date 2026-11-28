import { unstable_noStore as noStore } from "next/cache";
import { getVerifiedSession } from "@/lib/auth/active-session";
import {
  getClasses,
  getDb,
  getCurrentAcademicSession,
  getTeacherAssignments,
  getClassSubjects,
  invalidateDbCache,
} from "@/lib/db/store";
import MarksFillingSheetClient from "@/components/marks/MarksFillingSheetClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TeacherMarksFillingSheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  noStore();
  invalidateDbCache();
  const session = await getVerifiedSession();
  const db = await getDb();
  const allClasses = await getClasses();
  const currentSession = await getCurrentAcademicSession();
  const params = await searchParams;

  const assignments = await getTeacherAssignments(session?.userId);
  const assignedClassIds = new Set(assignments.map((a) => a.classId));
  if (session?.role === "admin") {
    allClasses.forEach((c) => assignedClassIds.add(c.id));
  }

  const classesToShow = allClasses.filter((c) => assignedClassIds.has(c.id));
  if (classesToShow.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-xs">
        <h1 className="text-base font-bold text-[#0f2537] font-serif">No Marks Sheets Available</h1>
        <p className="text-xs text-slate-500 mt-1">
          You have not been assigned to any class yet. Contact the School Administrator for access.
        </p>
      </div>
    );
  }

  const allClassSubjects = [];
  for (const cls of classesToShow) {
    const cs = await getClassSubjects(cls.id);
    allClassSubjects.push(...cs);
  }

  const requestedClassId = params.classId && assignedClassIds.has(params.classId) ? params.classId : undefined;

  return (
    <MarksFillingSheetClient
      classes={classesToShow}
      students={db.students.filter((s) => s.isActive && assignedClassIds.has(s.classId))}
      classSubjects={allClassSubjects}
      sessionLabel={currentSession.name}
      isAdmin={false}
      initialClassId={requestedClassId || classesToShow[0]?.id}
    />
  );
}
