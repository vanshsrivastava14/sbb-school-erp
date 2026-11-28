import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { getVerifiedSession } from "@/lib/auth/active-session";
import {
  getDb,
  getStudentById,
  getClasses,
  getClassSubjects,
  getMarksForStudent,
  getReportCard,
  getCurrentAcademicSession,
  getTeacherAssignments,
  invalidateDbCache,
} from "@/lib/db/store";
import { ReportCard, AcademicSession } from "@/lib/db/types";
import OfficialReportCard from "@/components/report-card/OfficialReportCard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TeacherStudentReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ sessionId?: string }>;
}) {
  noStore();
  invalidateDbCache();
  const session = await getVerifiedSession();
  if (!session) {
    notFound();
  }

  const { studentId } = await params;
  const { sessionId } = await searchParams;
  const student = await getStudentById(studentId);
  if (!student) {
    notFound();
  }

  if (session.role !== "admin") {
    const assignments = await getTeacherAssignments(session.userId);
    if (!assignments.some((a) => a.classId === student.classId)) {
      notFound();
    }
  }

  const db = await getDb();
  const classes = await getClasses();
  const currentSession = await getCurrentAcademicSession();

  let targetSessionId = sessionId;
  if (!targetSessionId) {
    const existingRc = db.reportCards.find((rc: ReportCard) => rc.studentId === student.id);
    targetSessionId = existingRc ? existingRc.academicSessionId : currentSession.id;
  }
  const activeSession = db.academicSessions.find((s: AcademicSession) => s.id === targetSessionId) || currentSession;

  const schoolClass = classes.find((c) => c.id === student.classId) || classes[0];

  const classSubjs = await getClassSubjects(student.classId);
  const scholasticSubjects = classSubjs.filter((cs) => cs.subject.type === "scholastic");
  const coScholasticSubjects = classSubjs.filter((cs) => cs.subject.type === "co_scholastic");

  const marks = await getMarksForStudent(student.id, activeSession.id);
  const reportCard = await getReportCard(student.id, activeSession.id);

  return (
    <OfficialReportCard
      student={student}
      schoolClass={schoolClass}
      scholasticSubjects={scholasticSubjects}
      coScholasticSubjects={coScholasticSubjects}
      marks={marks}
      reportCard={reportCard}
      teacherName={session.fullName || "Class Teacher"}
      backHref="/teacher/reports"
    />
  );
}
