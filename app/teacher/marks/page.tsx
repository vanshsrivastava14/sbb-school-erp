import { unstable_noStore as noStore } from "next/cache";
import { getVerifiedSession } from "@/lib/auth/active-session";
import {
  getDb,
  getTeacherAssignments,
  getClassSubjects,
  getCurrentAcademicSession,
  invalidateDbCache,
} from "@/lib/db/store";
import TeacherMarksEntryClient from "@/components/marks/TeacherMarksEntryClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TeacherMarksPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; studentId?: string }>;
}) {
  noStore();
  invalidateDbCache();
  const session = await getVerifiedSession();
  const db = await getDb();
  const currentSession = await getCurrentAcademicSession();

  const params = await searchParams;
  const assignments = await getTeacherAssignments(session?.userId);

  // If admin is viewing, allow all classes; if teacher, show only assigned classes
  const accessibleClassIds = new Set<string>();
  if (session?.role === "admin") {
    db.classes.forEach((c) => accessibleClassIds.add(c.id));
  } else {
    assignments.forEach((a) => accessibleClassIds.add(a.classId));
  }

  const assignedClasses = db.classes.filter((c) => accessibleClassIds.has(c.id));
  if (assignedClasses.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-xs">
        <h1 className="text-base font-bold text-[#0f2537] font-serif">No Classes Assigned</h1>
        <p className="text-xs text-slate-500 mt-1">
          You have not been assigned to any class yet. Please contact the School Administrator to assign your class.
        </p>
      </div>
    );
  }

  const allStudents = db.students.filter((s) => accessibleClassIds.has(s.classId) && s.isActive);
  const accessibleStudentIds = new Set(allStudents.map((s) => s.id));

  // Load class subjects for all accessible classes
  const classSubjectsWithDetails = [];
  for (const cls of assignedClasses) {
    const cs = await getClassSubjects(cls.id);
    classSubjectsWithDetails.push(...cs);
  }

  const existingMarks = db.marks.filter(
    (m) => m.academicSessionId === currentSession.id && accessibleStudentIds.has(m.studentId)
  );

  return (
    <TeacherMarksEntryClient
      assignedClasses={assignedClasses}
      allStudents={allStudents}
      classSubjects={classSubjectsWithDetails}
      existingMarks={existingMarks}
      currentSession={currentSession}
      initialClassId={params.classId}
      initialStudentId={params.studentId}
    />
  );
}
