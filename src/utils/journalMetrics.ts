import {
  AttendanceSession,
  GuruWaliAssignment,
  GuruWaliRecord,
  Student,
  StudentGrade,
  Teacher,
  TeachingAgenda,
} from '../types';

export const DEFAULT_JOURNAL_TARGET_MEETINGS = 16;

export interface TeacherJournalSlotMetric {
  key: string;
  subjectId: string;
  subjectName: string;
  className: string;
  expectedStudents: number;
  gradeRowsCount: number;
  tugasFilled: number;
  uhFilled: number;
  ptsFilled: number;
  gradesPercent: number;
  attendanceSessionsCount: number;
  attendancePercent: number;
  avgPresencePercent: number | null;
  totalAgendasCount: number;
  completedAgendasCount: number;
  agendaPercent: number;
  overallPercent: number;
}

export interface TeacherJournalMetrics {
  teacher: Teacher;
  slotCount: number;
  targetMeetingsPerClass: number;
  expectedStudents: number;
  gradeRowsCount: number;
  tugasFilled: number;
  uhFilled: number;
  ptsFilled: number;
  pasFilled: number;
  gradesPercent: number;
  attendanceSessionsCount: number;
  targetSessions: number;
  attendancePercent: number;
  avgStudentAttendanceRate: number | null;
  totalAgendasCount: number;
  completedAgendasCount: number;
  targetAgendas: number;
  agendaPercent: number;
  guruWaliMenteesCount: number;
  guruWaliMentoredCount: number;
  guruWaliLogsCount: number;
  guruWaliPriorityCount: number;
  guruWaliPercent: number;
  overallPercent: number;
  slots: TeacherJournalSlotMetric[];
}

export function computeTeacherJournalMetrics(params: {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  students: Student[];
  studentGrades: StudentGrade[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  guruWaliAssignments?: GuruWaliAssignment[];
  guruWaliRecords?: GuruWaliRecord[];
  targetMeetingsPerClass?: number;
}): TeacherJournalMetrics {
  const {
    teacher,
    academicYear,
    semester,
    students,
    studentGrades,
    attendanceSessions,
    teachingAgendas,
    guruWaliAssignments = [],
    guruWaliRecords = [],
    targetMeetingsPerClass = DEFAULT_JOURNAL_TARGET_MEETINGS,
  } = params;

  const teacherEmailLower = teacher.email.toLowerCase();
  const safeTarget = Math.max(1, Math.round(targetMeetingsPerClass));

  const teacherGrades = studentGrades.filter(
    (g) =>
      (g.teacherId === teacher.id || g.teacherEmail.toLowerCase() === teacherEmailLower) &&
      g.academicYear === academicYear &&
      g.semester === semester
  );

  const teacherSessions = attendanceSessions.filter(
    (s) =>
      (s.teacherId === teacher.id || s.teacherEmail.toLowerCase() === teacherEmailLower) &&
      s.academicYear === academicYear &&
      s.semester === semester
  );

  const teacherAgendas = teachingAgendas.filter(
    (a) =>
      (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
      a.academicYear === academicYear &&
      a.semester === semester
  );

  // Build unique (subjectId, className) slots assigned to this teacher
  const slotPairs: { subjectId: string; subjectName: string; className: string }[] = [];
  const seenKeys = new Set<string>();

  teacher.subjects.forEach((sub) => {
    const classes = sub.classes.length > 0 ? sub.classes : ['-'];
    classes.forEach((cls) => {
      const key = `${sub.id}__${cls}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        slotPairs.push({
          subjectId: sub.id,
          subjectName: sub.name,
          className: cls,
        });
      }
    });
  });

  let totalExpectedStudents = 0;
  let totalExpectedGradeChecks = 0;
  let totalFilledGradeChecks = 0;
  let totalGradeRows = 0;
  let totalTugasFilled = 0;
  let totalUhFilled = 0;
  let totalPtsFilled = 0;
  let totalPasFilled = 0;
  let cappedAttendanceSum = 0;
  let cappedAgendaSum = 0;

  const slots: TeacherJournalSlotMetric[] = slotPairs.map((slot) => {
    const key = `${slot.subjectId}__${slot.className}`;
    const rosterInClass = students.filter(
      (st) => st.status === 'Aktif' && st.className === slot.className
    );
    const slotGrades = teacherGrades.filter(
      (g) => g.subjectId === slot.subjectId && g.className === slot.className
    );
    const slotSessions = teacherSessions.filter(
      (s) => s.subjectId === slot.subjectId && s.className === slot.className
    );
    const slotAgendas = teacherAgendas.filter(
      (a) => a.subjectId === slot.subjectId && a.className === slot.className
    );

    const expectedStudents = Math.max(rosterInClass.length, slotGrades.length);
    const tugasFilled = slotGrades.filter((g) => g.dailyScore > 0).length;
    const uhFilled = slotGrades.filter((g) => g.formativeScore > 0).length;
    const ptsFilled = slotGrades.filter((g) => g.midtermScore > 0).length;
    const pasFilled = slotGrades.filter((g) => g.finalScore > 0).length;

    const slotFilledChecks = tugasFilled + uhFilled + ptsFilled;
    const slotExpectedChecks = expectedStudents > 0 ? expectedStudents * 3 : 3;
    const gradesPercent = Math.min(
      100,
      Math.round((slotFilledChecks / slotExpectedChecks) * 100)
    );

    totalExpectedStudents += expectedStudents;
    totalGradeRows += slotGrades.length;
    totalTugasFilled += tugasFilled;
    totalUhFilled += uhFilled;
    totalPtsFilled += ptsFilled;
    totalPasFilled += pasFilled;
    totalExpectedGradeChecks += slotExpectedChecks;
    totalFilledGradeChecks += Math.min(slotFilledChecks, slotExpectedChecks);

    const attendancePercent = Math.min(
      100,
      Math.round((slotSessions.length / safeTarget) * 100)
    );
    cappedAttendanceSum += Math.min(slotSessions.length, safeTarget);

    let slotPresenceSum = 0;
    let slotStudentTotal = 0;
    slotSessions.forEach((sess) => {
      slotPresenceSum += sess.presentCount + sess.lateCount;
      slotStudentTotal += sess.totalStudents;
    });
    const avgPresencePercent =
      slotStudentTotal > 0 ? Math.round((slotPresenceSum / slotStudentTotal) * 100) : null;

    const completedAgendas = slotAgendas.filter((a) => a.status !== 'Tertunda');
    const agendaPercent = Math.min(
      100,
      Math.round((completedAgendas.length / safeTarget) * 100)
    );
    cappedAgendaSum += Math.min(completedAgendas.length, safeTarget);

    const overallPercent = Math.round((gradesPercent + attendancePercent + agendaPercent) / 3);

    return {
      key,
      subjectId: slot.subjectId,
      subjectName: slot.subjectName,
      className: slot.className,
      expectedStudents,
      gradeRowsCount: slotGrades.length,
      tugasFilled,
      uhFilled,
      ptsFilled,
      gradesPercent,
      attendanceSessionsCount: slotSessions.length,
      attendancePercent,
      avgPresencePercent,
      totalAgendasCount: slotAgendas.length,
      completedAgendasCount: completedAgendas.length,
      agendaPercent,
      overallPercent,
    };
  });

  const slotCount = slots.length;
  const targetSessions = slotCount * safeTarget;
  const targetAgendas = slotCount * safeTarget;

  const gradesPercent =
    slotCount > 0 && totalExpectedGradeChecks > 0
      ? Math.min(100, Math.round((totalFilledGradeChecks / totalExpectedGradeChecks) * 100))
      : 0;

  const attendancePercent =
    targetSessions > 0
      ? Math.min(100, Math.round((cappedAttendanceSum / targetSessions) * 100))
      : 0;

  const completedAgendasTotal = teacherAgendas.filter((a) => a.status !== 'Tertunda').length;
  const agendaPercent =
    targetAgendas > 0
      ? Math.min(100, Math.round((cappedAgendaSum / targetAgendas) * 100))
      : 0;

  const overallPercent =
    slotCount > 0
      ? Math.round((gradesPercent + attendancePercent + agendaPercent) / 3)
      : 0;

  let totalPresentAll = 0;
  let totalStudentAll = 0;
  teacherSessions.forEach((sess) => {
    totalPresentAll += sess.presentCount + sess.lateCount;
    totalStudentAll += sess.totalStudents;
  });
  const avgStudentAttendanceRate =
    totalStudentAll > 0 ? Math.round((totalPresentAll / totalStudentAll) * 100) : null;

  const teacherAssignment = guruWaliAssignments.find(
    (a) =>
      (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
      a.academicYear === academicYear &&
      a.semester === semester
  );

  const teacherGuruWaliRecords = guruWaliRecords.filter(
    (r) =>
      (r.teacherId === teacher.id || r.teacherEmail.toLowerCase() === teacherEmailLower) &&
      r.academicYear === academicYear &&
      r.semester === semester
  );

  const assignedStudentIds = teacherAssignment?.studentIds || [];
  const guruWaliMenteesCount = assignedStudentIds.length;
  const mentoredKeys = new Set<string>();
  const latestStatusByStudent = new Map<string, string>();
  teacherGuruWaliRecords.forEach((rec) => {
    const key =
      rec.studentId && rec.studentId !== 'manual'
        ? rec.studentId
        : `${rec.className}__${rec.studentName.trim().toLowerCase()}`;
    mentoredKeys.add(key);
    if (!latestStatusByStudent.has(key)) {
      latestStatusByStudent.set(key, rec.progressStatus);
    }
  });

  const guruWaliMentoredCount =
    guruWaliMenteesCount > 0
      ? assignedStudentIds.filter((id) => mentoredKeys.has(id)).length
      : mentoredKeys.size;

  let guruWaliPriorityCount = 0;
  latestStatusByStudent.forEach((status) => {
    if (status === 'Prioritas Tindak Lanjut' || status === 'Perlu Pendampingan') {
      guruWaliPriorityCount++;
    }
  });

  const guruWaliLogsCount = teacherGuruWaliRecords.length;
  const guruWaliPercent =
    guruWaliMenteesCount > 0
      ? Math.min(100, Math.round((guruWaliMentoredCount / guruWaliMenteesCount) * 100))
      : guruWaliLogsCount > 0
      ? 100
      : 0;

  return {
    teacher,
    slotCount,
    targetMeetingsPerClass: safeTarget,
    expectedStudents: totalExpectedStudents,
    gradeRowsCount: totalGradeRows,
    tugasFilled: totalTugasFilled,
    uhFilled: totalUhFilled,
    ptsFilled: totalPtsFilled,
    pasFilled: totalPasFilled,
    gradesPercent,
    attendanceSessionsCount: teacherSessions.length,
    targetSessions,
    attendancePercent,
    avgStudentAttendanceRate,
    totalAgendasCount: teacherAgendas.length,
    completedAgendasCount: completedAgendasTotal,
    targetAgendas,
    agendaPercent,
    guruWaliMenteesCount,
    guruWaliMentoredCount,
    guruWaliLogsCount,
    guruWaliPriorityCount,
    guruWaliPercent,
    overallPercent,
    slots,
  };
}
