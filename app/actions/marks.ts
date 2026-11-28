"use server";

import { revalidatePath } from "next/cache";
import { getVerifiedSession } from "@/lib/auth/active-session";
import {
  getDb,
  getTeacherAssignments,
  saveMarksEntries,
  submitClassMarks,
  approveClassMarks,
  publishClassReportCards,
  logAudit,
  getCurrentAcademicSession,
} from "@/lib/db/store";

export interface MarksActionResult {
  success?: boolean;
  message?: string;
  error?: string;
}

/**
 * Save marks as draft or submitted for a list of entries
 */
export async function saveMarksAction(
  entries: {
    studentId: string;
    subjectId: string;
    academicSessionId: string;
    ut1Marks?: number | null;
    halfYearlyMarks?: number | null;
    ut2Marks?: number | null;
    annualMarks?: number | null;
    coScholasticGrade?: string | null;
    status: "draft" | "submitted" | "approved";
  }[]
): Promise<MarksActionResult> {
  const session = await getVerifiedSession();
  if (!session) {
    return { error: "Please log in." };
  }

  if (!Array.isArray(entries) || entries.length === 0) {
    return { error: "No marks entries provided." };
  }

  const db = await getDb();

  // Enforce class/subject authorization for teachers and lock approved/published marks from teacher edits
  if (session.role !== "admin") {
    const assignments = await getTeacherAssignments(session.userId);
    for (const entry of entries) {
      const student = db.students.find((s) => s.id === entry.studentId && s.isActive);
      if (!student) {
        return { error: "Target student record not found." };
      }

      const classAssignments = assignments.filter((a) => a.classId === student.classId);
      const hasClassAccess = classAssignments.some(
        (a) => a.isClassTeacher || !a.subjectId || a.subjectId === entry.subjectId
      );
      if (!hasClassAccess) {
        return { error: "Unauthorized: You are not assigned to enter marks for this class or subject." };
      }

      const existing = db.marks.find(
        (m) =>
          m.studentId === entry.studentId &&
          m.subjectId === entry.subjectId &&
          m.academicSessionId === entry.academicSessionId
      );
      if (existing && (existing.status === "approved" || existing.status === "published")) {
        return { error: "Marks are already approved/published and locked. Contact an administrator to modify." };
      }
    }
  }

  // Validate mark bounds against class subject maximums
  for (const entry of entries) {
    const student = db.students.find((s) => s.id === entry.studentId);
    if (!student) continue;
    const cs = db.classSubjects.find(
      (c) => c.classId === student.classId && c.subjectId === entry.subjectId
    );
    if (cs) {
      const checks: [number | null | undefined, number, string][] = [
        [entry.ut1Marks, cs.maxUt1, "UT1"],
        [entry.halfYearlyMarks, cs.maxHalfYearly, "Half-Yearly"],
        [entry.ut2Marks, cs.maxUt2, "UT2"],
        [entry.annualMarks, cs.maxAnnual, "Annual"],
      ];
      for (const [val, max, label] of checks) {
        if (val !== undefined && val !== null) {
          if (Number.isNaN(val) || val < 0 || val > max) {
            return { error: `Invalid ${label} marks (${val}). Must be between 0 and ${max}.` };
          }
        }
      }
    }
  }

  const sanitizedEntries = entries.map((e) => ({
    ...e,
    status: e.status === "approved" && session.role !== "admin" ? ("submitted" as const) : e.status,
  }));

  try {
    await saveMarksEntries(sanitizedEntries, session.userId);

    await logAudit(
      session.userId,
      session.fullName,
      "SAVE_MARKS",
      "marks",
      "batch",
      `Saved ${sanitizedEntries.length} mark entries with status: ${sanitizedEntries[0]?.status || "draft"}`
    );

    revalidatePath("/teacher/marks");
    revalidatePath("/admin/marks");
    revalidatePath("/admin/reports");
    revalidatePath("/teacher/reports");
    revalidatePath("/teacher/submissions");
    return { success: true, message: "Marks saved successfully." };
  } catch (err: any) {
    return { error: err.message || "Failed to save marks." };
  }
}

/**
 * Teacher submits class marks for administrator approval
 */
export async function submitClassMarksAction(
  classId: string,
  sectionId: string
): Promise<MarksActionResult> {
  const session = await getVerifiedSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  if (session.role !== "admin") {
    const assignments = await getTeacherAssignments(session.userId);
    if (!assignments.some((a) => a.classId === classId)) {
      return { error: "Unauthorized: You are not assigned to this class." };
    }
  }

  const currentSession = await getCurrentAcademicSession();

  try {
    await submitClassMarks(classId, sectionId, currentSession.id, session.userId);

    await logAudit(
      session.userId,
      session.fullName,
      "SUBMIT_MARKS_FOR_REVIEW",
      "classes",
      classId,
      `Teacher ${session.fullName} submitted marks for class ${classId} for admin approval`
    );

    revalidatePath("/teacher/marks");
    revalidatePath("/teacher/submissions");
    revalidatePath("/admin/marks");
    return { success: true, message: "Marks submitted for administrative review." };
  } catch (err: any) {
    return { error: err.message || "Failed to submit marks." };
  }
}

/**
 * Admin approves submitted class marks
 */
export async function approveClassMarksAction(
  classId: string,
  sectionId: string
): Promise<MarksActionResult> {
  const session = await getVerifiedSession("admin");
  if (!session) {
    return { error: "Only administrators can approve marks." };
  }

  const currentSession = await getCurrentAcademicSession();

  try {
    await approveClassMarks(classId, sectionId, currentSession.id, session.userId);

    await logAudit(
      session.userId,
      session.fullName,
      "APPROVE_MARKS",
      "classes",
      classId,
      `Admin approved marks for class ${classId}`
    );

    revalidatePath("/admin/marks");
    return { success: true, message: "Class marks approved." };
  } catch (err: any) {
    return { error: err.message || "Failed to approve marks." };
  }
}

/**
 * Admin publishes official report cards for a class
 */
export async function publishClassReportCardsAction(
  classId: string,
  sectionId: string
): Promise<MarksActionResult> {
  const session = await getVerifiedSession("admin");
  if (!session) {
    return { error: "Only administrators can publish report cards." };
  }

  const currentSession = await getCurrentAcademicSession();

  try {
    const count = await publishClassReportCards(classId, sectionId, currentSession.id, session.userId);

    await logAudit(
      session.userId,
      session.fullName,
      "PUBLISH_REPORT_CARDS",
      "report_cards",
      classId,
      `Published ${count} official report cards for class ${classId}`
    );

    revalidatePath("/admin/marks");
    revalidatePath("/admin/reports");
    revalidatePath("/teacher/reports");
    return { success: true, message: `Successfully published ${count} report cards!` };
  } catch (err: any) {
    return { error: err.message || "Failed to publish report cards." };
  }
}
