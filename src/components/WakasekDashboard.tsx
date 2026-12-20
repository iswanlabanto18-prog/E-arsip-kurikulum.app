import React, { useMemo, useState } from 'react';
import {
  AttendanceSession,
  ChecklistItem,
  GuruWaliAssignment,
  GuruWaliRecord,
  Student,
  StudentGrade,
  Submission,
  Teacher,
  TeachingAgenda,
  VerificationStatus,
  getTeacherHomeroomClass,
  getTeacherPosition,
  isHomeroomTeacher,
} from '../types';
import {
  DEFAULT_JOURNAL_TARGET_MEETINGS,
  TeacherJournalMetrics,
  computeTeacherJournalMetrics,
} from '../utils/journalMetrics';
import { TeacherJournalDetailModal } from './TeacherJournalDetailModal';
import { TeacherJournalReportModal } from './TeacherJournalReportModal';
import { StudentDataPanel } from './StudentDataPanel';
import { downloadAllTeachersJournalPdf } from '../utils/journalPdfExport';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  NotebookPen,
  Printer,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';

interface WakasekDashboardProps {
  currentUid?: string;
  teachers: Teacher[];
  checklistItems: ChecklistItem[];
  submissions: Submission[];
  students: Student[];
  studentGrades: StudentGrade[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  guruWaliAssignments: GuruWaliAssignment[];
  guruWaliRecords: GuruWaliRecord[];
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
  wakasekRoleTitle: string;
  currentUserEmail?: string;
  schoolName: string;
  onSelectSubmissionForReview: (
    submission: Submission,
    teacher: Teacher,
    subject: { id: string; name: string; classes: string[] }
  ) => void;
  onSaveStudent: (student: Omit<Student, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveStudents: (
    students: Omit<Student, 'createdBy'>[],
    onProgress?: (saved: number, total: number) => void
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
}

const TARGET_MEETINGS_STORAGE_KEY = 'earsip_journal_target_meetings';

function loadSavedTargetMeetings(): number {
  if (typeof window === 'undefined') return DEFAULT_JOURNAL_TARGET_MEETINGS;
  const raw = Number(window.localStorage.getItem(TARGET_MEETINGS_STORAGE_KEY));
  if ([8, 12, 16, 20, 24].includes(raw)) return raw;
  return DEFAULT_JOURNAL_TARGET_MEETINGS;
}

function getPercentBarColor(pct: number): string {
  if (pct >= 80) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-sky-500';
  return 'bg-amber-500';
}

function getPercentBadgeClass(pct: number): string {
  if (pct >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (pct >= 50) return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

export const WakasekDashboard: React.FC<WakasekDashboardProps> = ({
  currentUid,
  teachers,
  checklistItems,
  submissions,
  students,
  studentGrades,
  attendanceSessions,
  teachingAgendas,
  guruWaliAssignments,
  guruWaliRecords,
  academicYear,
  semester,
  wakasekName,
  wakasekNip,
  wakasekRoleTitle,
  currentUserEmail,
  schoolName,
  onSelectSubmissionForReview,
  onSaveStudent,
  onBulkSaveStudents,
  onDeleteStudent,
}) => {
  const [activeView, setActiveView] = useState<'administrasi' | 'jurnal' | 'siswa'>('administrasi');

  // Checklist / Administrasi filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('all');

  // Jurnal Guru monitoring filters
  const [journalSearch, setJournalSearch] = useState('');
  const [journalStatusFilter, setJournalStatusFilter] = useState<'all' | 'optimal' | 'progress' | 'low'>('all');
  const [targetMeetings, setTargetMeetings] = useState<number>(loadSavedTargetMeetings);
  const [selectedJournalTeacherId, setSelectedJournalTeacherId] = useState<string | null>(null);
  const [reportJournalTeacherId, setReportJournalTeacherId] = useState<string | null>(null);

  const handleChangeTargetMeetings = (nextTarget: number) => {
    setTargetMeetings(nextTarget);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TARGET_MEETINGS_STORAGE_KEY, String(nextTarget));
    }
  };

  // Filter submissions for current academic year & semester
  const currentSubmissions = submissions.filter(
    (s) => s.academicYear === academicYear && s.semester === semester
  );

  // Compute checklist metrics
  const totalTeachers = teachers.length;
  const teacherSubjects: {
    teacher: Teacher;
    subject: { id: string; name: string; classes: string[] };
  }[] = [];
  teachers.forEach((t) => {
    t.subjects.forEach((sub) => {
      teacherSubjects.push({ teacher: t, subject: sub });
    });
  });

  const totalPossibleItems = teacherSubjects.length * checklistItems.length;
  let totalApproved = 0;
  let totalPending = 0;
  let totalRevision = 0;

  teacherSubjects.forEach((ts) => {
    checklistItems.forEach((item) => {
      const sub = currentSubmissions.find(
        (s) =>
          s.teacherId === ts.teacher.id &&
          s.subjectId === ts.subject.id &&
          s.checklistItemId === item.id
      );
      if (sub) {
        if (sub.status === 'Disetujui') totalApproved++;
        if (sub.status === 'Menunggu Verifikasi') totalPending++;
        if (sub.status === 'Perlu Revisi') totalRevision++;
      }
    });
  });

  const overallPercentage =
    totalPossibleItems > 0 ? Math.round((totalApproved / totalPossibleItems) * 100) : 0;

  // Filter teacher subjects based on search & filter
  const filteredTeacherSubjects = teacherSubjects.filter((ts) => {
    const matchesSearch =
      ts.teacher.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ts.subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ts.teacher.nip.includes(searchTerm);

    const matchesTeacher = selectedTeacherId === 'all' || ts.teacher.id === selectedTeacherId;
    if (!matchesSearch || !matchesTeacher) return false;

    if (statusFilter !== 'all') {
      const hasMatchingStatus = checklistItems.some((item) => {
        const sub = currentSubmissions.find(
          (s) =>
            s.teacherId === ts.teacher.id &&
            s.subjectId === ts.subject.id &&
            s.checklistItemId === item.id
        );
        const status = sub ? sub.status : 'Belum Upload';
        return status === statusFilter;
      });
      return hasMatchingStatus;
    }
    return true;
  });

  // Compute Jurnal Guru metrics for EVERY teacher
  const allTeacherJournalMetrics: TeacherJournalMetrics[] = useMemo(() => {
    return teachers.map((t) =>
      computeTeacherJournalMetrics({
        teacher: t,
        academicYear,
        semester,
        students,
        studentGrades,
        attendanceSessions,
        teachingAgendas,
        guruWaliAssignments,
        guruWaliRecords,
        targetMeetingsPerClass: targetMeetings,
      })
    );
  }, [
    teachers,
    academicYear,
    semester,
    students,
    studentGrades,
    attendanceSessions,
    teachingAgendas,
    guruWaliAssignments,
    guruWaliRecords,
    targetMeetings,
  ]);

  const journalSummary = useMemo(() => {
    const activeTeachers = allTeacherJournalMetrics.filter((m) => m.slotCount > 0);
    if (activeTeachers.length === 0) {
      return { avgOverall: 0, avgGrades: 0, avgAttendance: 0, avgAgenda: 0, optimalCount: 0 };
    }
    const sumOverall = activeTeachers.reduce((acc, m) => acc + m.overallPercent, 0);
    const sumGrades = activeTeachers.reduce((acc, m) => acc + m.gradesPercent, 0);
    const sumAtt = activeTeachers.reduce((acc, m) => acc + m.attendancePercent, 0);
    const sumAgenda = activeTeachers.reduce((acc, m) => acc + m.agendaPercent, 0);
    const optimalCount = activeTeachers.filter((m) => m.overallPercent >= 80).length;

    return {
      avgOverall: Math.round(sumOverall / activeTeachers.length),
      avgGrades: Math.round(sumGrades / activeTeachers.length),
      avgAttendance: Math.round(sumAtt / activeTeachers.length),
      avgAgenda: Math.round(sumAgenda / activeTeachers.length),
      optimalCount,
    };
  }, [allTeacherJournalMetrics]);

  const filteredJournalMetrics = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return allTeacherJournalMetrics
      .filter((m) => {
        if (q) {
          const subjectText = m.teacher.subjects
            .map((s) => `${s.name} ${s.classes.join(' ')}`)
            .join(' ')
            .toLowerCase();
          const hay = `${m.teacher.name} ${m.teacher.nip} ${getTeacherPosition(
            m.teacher
          )} ${subjectText}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (journalStatusFilter === 'optimal' && m.overallPercent < 80) return false;
        if (
          journalStatusFilter === 'progress' &&
          (m.overallPercent < 50 || m.overallPercent >= 80)
        ) {
          return false;
        }
        if (journalStatusFilter === 'low' && m.overallPercent >= 50) return false;
        return true;
      })
      .sort((a, b) => b.overallPercent - a.overallPercent || a.teacher.name.localeCompare(b.teacher.name));
  }, [allTeacherJournalMetrics, journalSearch, journalStatusFilter]);

  const selectedJournalMetrics = useMemo(
    () =>
      selectedJournalTeacherId
        ? allTeacherJournalMetrics.find((m) => m.teacher.id === selectedJournalTeacherId) || null
        : null,
    [allTeacherJournalMetrics, selectedJournalTeacherId]
  );

  const reportJournalMetrics = useMemo(
    () =>
      reportJournalTeacherId
        ? allTeacherJournalMetrics.find((m) => m.teacher.id === reportJournalTeacherId) || null
        : null,
    [allTeacherJournalMetrics, reportJournalTeacherId]
  );

  const handleExportAllTeachersJournalPdf = () => {
    downloadAllTeachersJournalPdf({
      schoolName,
      academicYear,
      semester,
      wakasekName,
      wakasekNip,
      teacherMetrics: filteredJournalMetrics,
      targetMeetings,
    });
  };

  const handleExportJournalCsv = () => {
    const headers = [
      'No',
      'Nama Guru',
      'NIP',
      'Jabatan',
      'Jumlah Kelas Mapel',
      'Persentase Nilai (Tugas, UH, PTS) %',
      'Tugas Terisi',
      'UH Terisi',
      'PTS Terisi',
      'Persentase Absensi Siswa %',
      'Sesi Absensi',
      'Target Sesi',
      'Rata-rata Hadir Siswa %',
      'Persentase Agenda Mengajar %',
      'Agenda Terlaksana',
      'Target Agenda',
      'Siswa Dampingan Guru Wali',
      'Catatan Guru Wali',
      'Persentase Guru Wali %',
      'Total Jurnal Guru %',
    ];
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredJournalMetrics.map((m, idx) => [
      idx + 1,
      m.teacher.name,
      m.teacher.nip,
      getTeacherPosition(m.teacher),
      m.slotCount,
      m.gradesPercent,
      m.tugasFilled,
      m.uhFilled,
      m.ptsFilled,
      m.attendancePercent,
      m.attendanceSessionsCount,
      m.targetSessions,
      m.avgStudentAttendanceRate !== null ? m.avgStudentAttendanceRate : '-',
      m.agendaPercent,
      m.completedAgendasCount,
      m.targetAgendas,
      m.guruWaliMenteesCount,
      m.guruWaliLogsCount,
      m.guruWaliPercent,
      m.overallPercent,
    ]);
    const csv =
      '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Pemantauan_Jurnal_Guru_${semester}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 md:p-8 text-white shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <img
              src="/assets/aistudio/logo_sekolah_transparan.png"
              alt={`Logo ${schoolName}`}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-lg shrink-0"
            />
            <div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                Pemantauan Kurikulum &amp; Jurnal Guru ({semester} {academicYear})
              </h2>
              <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                Pantau kelengkapan perangkat ajar serta persentase Jurnal Guru (Nilai Tugas, UH, PTS, Absensi Siswa, dan Agenda Mengajar) setiap guru.
              </p>
            </div>
          </div>
          <div className="bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700/80 text-xs shrink-0 max-w-xs">
            <span className="text-slate-400 block mb-0.5">{wakasekRoleTitle}:</span>
            <span className="font-bold text-white block text-sm truncate">{wakasekName}</span>
            <span className="text-emerald-300 font-mono text-[11px] block">NIP. {wakasekNip}</span>
            {currentUserEmail && (
              <span className="text-slate-400 text-[11px] block mt-0.5 truncate">
                {currentUserEmail}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dashboard View Switcher */}
      <div className="bg-white/92 backdrop-blur-md p-2 rounded-2xl shadow-sm border border-white/80 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveView('administrasi')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeView === 'administrasi'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Administrasi &amp; Checklist ({overallPercentage}%)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('jurnal')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeView === 'jurnal'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <NotebookPen className="w-4 h-4" />
          <span>Pemantauan Jurnal Guru ({journalSummary.avgOverall}%)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('siswa')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeView === 'siswa'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Data Siswa ({students.length})</span>
        </button>
      </div>

      {activeView === 'siswa' ? (
        <StudentDataPanel
          isAdmin={true}
          currentUid={currentUid}
          teachers={teachers}
          students={students}
          academicYear={academicYear}
          semester={semester}
          onSaveStudent={onSaveStudent}
          onBulkSaveStudents={onBulkSaveStudents}
          onDeleteStudent={onDeleteStudent}
        />
      ) : activeView === 'jurnal' ? (
        <div className="space-y-6">
          {/* Jurnal Guru Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Rata-rata Jurnal Guru
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {journalSummary.avgOverall}%
                </h3>
                <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
                  {journalSummary.optimalCount} dari {totalTeachers} guru optimal (&ge;80%)
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100 shrink-0">
                <NotebookPen className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Nilai (Tugas, UH, PTS)
                </p>
                <h3 className="text-2xl font-bold text-teal-700 mt-1 tabular-nums">
                  {journalSummary.avgGrades}%
                </h3>
                <p className="text-xs text-slate-500 mt-1">Rata-rata input komponen nilai</p>
              </div>
              <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600 border border-teal-100 shrink-0">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Absensi Siswa
                </p>
                <h3 className="text-2xl font-bold text-sky-700 mt-1 tabular-nums">
                  {journalSummary.avgAttendance}%
                </h3>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Target {targetMeetings} pertemuan/kelas
                </p>
              </div>
              <div className="w-12 h-12 bg-sky-50 rounded-xl flex items-center justify-center text-sky-600 border border-sky-100 shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Agenda Mengajar
                </p>
                <h3 className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                  {journalSummary.avgAgenda}%
                </h3>
                <p className="text-xs text-slate-500 mt-1">Keterlaksanaan KBM tercatat</p>
              </div>
              <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100 shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Filter & Action Bar */}
          <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-white/80 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama guru, NIP, jabatan, atau mapel..."
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 text-slate-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="whitespace-nowrap">Capaian:</span>
                <select
                  value={journalStatusFilter}
                  onChange={(e) =>
                    setJournalStatusFilter(e.target.value as 'all' | 'optimal' | 'progress' | 'low')
                  }
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="all">Semua Guru ({allTeacherJournalMetrics.length})</option>
                  <option value="optimal">Optimal (&ge; 80%)</option>
                  <option value="progress">Berjalan (50% – 79%)</option>
                  <option value="low">Perlu Perhatian (&lt; 50%)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="whitespace-nowrap">Target Pertemuan:</span>
                <select
                  value={targetMeetings}
                  onChange={(e) => handleChangeTargetMeetings(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value={8}>8 / kelas</option>
                  <option value={12}>12 / kelas</option>
                  <option value={16}>16 / kelas</option>
                  <option value={20}>20 / kelas</option>
                  <option value={24}>24 / kelas</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleExportAllTeachersJournalPdf}
                disabled={filteredJournalMetrics.length === 0}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Ekspor Rekap PDF</span>
              </button>

              <button
                type="button"
                onClick={handleExportJournalCsv}
                disabled={filteredJournalMetrics.length === 0}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Rekap CSV</span>
              </button>
            </div>
          </div>

          {/* Per-Teacher Jurnal Guru Table */}
          <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Persentase Jurnal Guru per Pengampu
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gabungan capaian Nilai (Tugas, UH, PTS), Absensi Siswa, dan Agenda Mengajar semester{' '}
                  {semester}.
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Menampilkan {filteredJournalMetrics.length} dari {teachers.length} guru
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] border-b border-slate-200">
                    <th className="py-3.5 px-5 font-bold">Guru Pengampu</th>
                    <th className="py-3.5 px-4 font-bold">Mapel &amp; Kelas</th>
                    <th className="py-3.5 px-4 font-bold">Nilai (Tugas · UH · PTS)</th>
                    <th className="py-3.5 px-4 font-bold">Absensi Siswa</th>
                    <th className="py-3.5 px-4 font-bold">Agenda Mengajar</th>
                    <th className="py-3.5 px-4 font-bold">Guru Wali</th>
                    <th className="py-3.5 px-4 font-bold text-center">Total Jurnal</th>
                    <th className="py-3.5 px-5 font-bold text-right">Rincian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredJournalMetrics.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        Tidak ada data guru yang sesuai dengan filter pemantauan jurnal.
                      </td>
                    </tr>
                  ) : (
                    filteredJournalMetrics.map((m) => {
                      const pos = getTeacherPosition(m.teacher);
                      const homeroom = isHomeroomTeacher(m.teacher)
                        ? getTeacherHomeroomClass(m.teacher)
                        : '';
                      return (
                        <tr key={m.teacher.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-5 min-w-[200px]">
                            <div className="font-bold text-slate-900 text-sm">{m.teacher.name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              NIP: {m.teacher.nip} • {pos}
                              {homeroom ? ` (${homeroom})` : ''}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 min-w-[180px]">
                            <div className="flex flex-wrap gap-1">
                              {m.teacher.subjects.map((sub) => (
                                <span
                                  key={sub.id}
                                  className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold border border-slate-200 text-[11px]"
                                >
                                  {sub.name} ({sub.classes.join(', ')})
                                </span>
                              ))}
                              {m.teacher.subjects.length === 0 && (
                                <span className="text-slate-400 italic">Belum ada mapel</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 min-w-[170px]">
                            <div className="flex items-center justify-between mb-1 tabular-nums">
                              <span className="font-bold text-slate-900">{m.gradesPercent}%</span>
                              <span className="text-[11px] text-slate-500">
                                T:{m.tugasFilled} · UH:{m.uhFilled} · PTS:{m.ptsFilled}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${getPercentBarColor(
                                  m.gradesPercent
                                )}`}
                                style={{ width: `${m.gradesPercent}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="flex items-center justify-between mb-1 tabular-nums">
                              <span className="font-bold text-slate-900">
                                {m.attendancePercent}%
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {m.attendanceSessionsCount}/{m.targetSessions} sesi
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${getPercentBarColor(
                                  m.attendancePercent
                                )}`}
                                style={{ width: `${m.attendancePercent}%` }}
                              />
                            </div>
                            {m.avgStudentAttendanceRate !== null && (
                              <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                                Kehadiran siswa: {m.avgStudentAttendanceRate}%
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="flex items-center justify-between mb-1 tabular-nums">
                              <span className="font-bold text-slate-900">{m.agendaPercent}%</span>
                              <span className="text-[11px] text-slate-500">
                                {m.completedAgendasCount}/{m.targetAgendas} agenda
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${getPercentBarColor(
                                  m.agendaPercent
                                )}`}
                                style={{ width: `${m.agendaPercent}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3.5 px-4 min-w-[155px]">
                            <div className="flex items-center justify-between mb-1 tabular-nums">
                              <span className="font-bold text-slate-900">
                                {m.guruWaliPercent}%
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {m.guruWaliMenteesCount} siswa · {m.guruWaliLogsCount} log
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${getPercentBarColor(
                                  m.guruWaliPercent
                                )}`}
                                style={{ width: `${m.guruWaliPercent}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg text-xs font-extrabold border tabular-nums ${getPercentBadgeClass(
                                m.overallPercent
                              )}`}
                            >
                              {m.overallPercent}%
                            </span>
                          </td>

                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedJournalTeacherId(m.teacher.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-teal-600 text-white text-xs font-semibold rounded-xl shadow-sm transition whitespace-nowrap shrink-0"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Detail</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setReportJournalTeacherId(m.teacher.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm transition whitespace-nowrap shrink-0"
                                title="Lihat Rekap Laporan & Cetak PDF"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Laporan PDF</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Checklist Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Rata-rata Kelengkapan
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {overallPercentage}%
                </h3>
                <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {totalApproved} dari {totalPossibleItems}{' '}
                  dokumen disetujui
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100">
                <BarChart3 className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Menunggu Verifikasi
                </p>
                <h3 className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                  {totalPending}
                </h3>
                <p className="text-xs text-slate-500 mt-1">Perlu ditinjau segera</p>
              </div>
              <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Perlu Revisi
                </p>
                <h3 className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
                  {totalRevision}
                </h3>
                <p className="text-xs text-slate-500 mt-1">Catatan perbaikan dikirim</p>
              </div>
              <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 border border-rose-100">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Total Guru &amp; Mapel
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {teacherSubjects.length}
                </h3>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Dari {totalTeachers} guru pengampu
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100">
                <Users className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-white/80 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama guru, NIP, atau mapel..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="flex items-center space-x-2 text-xs text-slate-600">
                <span>Guru:</span>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="all">Semua Guru ({teachers.length})</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-2 text-xs text-slate-600">
                <span>Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="all">Semua Status</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Perlu Revisi">Perlu Revisi</option>
                  <option value="Belum Upload">Belum Upload</option>
                </select>
              </div>
            </div>
          </div>

          {/* Teacher Subjects Table */}
          <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                Daftar Pengampu &amp; Kelengkapan Administrasi
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                Menampilkan {filteredTeacherSubjects.length} dari {teacherSubjects.length} pengampu
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3.5 px-6">Guru Pengampu</th>
                    <th className="py-3.5 px-6">Mata Pelajaran &amp; Kelas</th>
                    <th className="py-3.5 px-6">Status Dokumen</th>
                    <th className="py-3.5 px-6">Progress</th>
                    <th className="py-3.5 px-6 text-right">Aksi Peninjauan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTeacherSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        Tidak ada data guru atau mapel yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTeacherSubjects.map((ts) => {
                      let approvedCount = 0;
                      let pendingCount = 0;
                      let revisionCount = 0;

                      checklistItems.forEach((item) => {
                        const sub = currentSubmissions.find(
                          (s) =>
                            s.teacherId === ts.teacher.id &&
                            s.subjectId === ts.subject.id &&
                            s.checklistItemId === item.id
                        );
                        if (sub) {
                          if (sub.status === 'Disetujui') approvedCount++;
                          if (sub.status === 'Menunggu Verifikasi') pendingCount++;
                          if (sub.status === 'Perlu Revisi') revisionCount++;
                        }
                      });

                      const percent =
                        checklistItems.length > 0
                          ? Math.round((approvedCount / checklistItems.length) * 100)
                          : 0;

                      return (
                        <tr
                          key={`${ts.teacher.id}-${ts.subject.id}`}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-4 px-6">
                            <div className="font-semibold text-slate-900">{ts.teacher.name}</div>
                            <div className="text-xs text-slate-500">NIP: {ts.teacher.nip}</div>
                          </td>

                          <td className="py-4 px-6">
                            <div className="font-medium text-slate-800">{ts.subject.name}</div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {ts.subject.classes.map((cls) => (
                                <span
                                  key={cls}
                                  className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium border border-slate-200"
                                >
                                  {cls}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="py-4 px-6">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                                title="Disetujui"
                              >
                                <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />{' '}
                                {approvedCount} Disetujui
                              </span>
                              {pendingCount > 0 && (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200"
                                  title="Menunggu Verifikasi"
                                >
                                  <Clock className="w-3 h-3 mr-1 text-amber-600" /> {pendingCount}{' '}
                                  Menunggu
                                </span>
                              )}
                              {revisionCount > 0 && (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
                                  title="Perlu Revisi"
                                >
                                  <AlertTriangle className="w-3 h-3 mr-1 text-rose-600" />{' '}
                                  {revisionCount} Revisi
                                </span>
                              )}
                              {approvedCount === 0 && pendingCount === 0 && revisionCount === 0 && (
                                <span className="text-xs text-slate-400 italic">
                                  Belum ada unggahan
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-6 min-w-[160px]">
                            <div className="flex items-center justify-between text-xs font-semibold mb-1 tabular-nums">
                              <span
                                className={
                                  percent === 100 ? 'text-emerald-600' : 'text-slate-700'
                                }
                              >
                                {percent}%
                              </span>
                              <span className="text-slate-400">
                                {approvedCount}/{checklistItems.length}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-500 rounded-full ${
                                  percent === 100
                                    ? 'bg-emerald-500'
                                    : percent > 50
                                    ? 'bg-teal-500'
                                    : 'bg-amber-500'
                                }`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const firstSub =
                                  currentSubmissions.find(
                                    (s) =>
                                      s.teacherId === ts.teacher.id &&
                                      s.subjectId === ts.subject.id
                                  ) || {
                                    id: `dummy-${ts.teacher.id}-${ts.subject.id}`,
                                    teacherId: ts.teacher.id,
                                    teacherName: ts.teacher.name,
                                    subjectId: ts.subject.id,
                                    subjectName: `${ts.subject.name} (${ts.subject.classes[0]})`,
                                    className: ts.subject.classes[0],
                                    academicYear,
                                    semester,
                                    checklistItemId: checklistItems[0].id,
                                    status: 'Belum Upload' as VerificationStatus,
                                  };
                                onSelectSubmissionForReview(firstSub, ts.teacher, ts.subject);
                              }}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-emerald-600 text-white text-xs font-medium rounded-xl shadow-sm transition whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Tinjau Checklist</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selectedJournalMetrics && (
        <TeacherJournalDetailModal
          metrics={selectedJournalMetrics}
          academicYear={academicYear}
          semester={semester}
          studentGrades={studentGrades}
          attendanceSessions={attendanceSessions}
          teachingAgendas={teachingAgendas}
          guruWaliAssignments={guruWaliAssignments}
          guruWaliRecords={guruWaliRecords}
          onOpenReport={() => {
            const targetId = selectedJournalMetrics.teacher.id;
            setSelectedJournalTeacherId(null);
            setReportJournalTeacherId(targetId);
          }}
          onClose={() => setSelectedJournalTeacherId(null)}
        />
      )}

      {reportJournalMetrics && (
        <TeacherJournalReportModal
          metrics={reportJournalMetrics}
          schoolName={schoolName}
          academicYear={academicYear}
          semester={semester}
          wakasekName={wakasekName}
          wakasekNip={wakasekNip}
          studentGrades={studentGrades}
          attendanceSessions={attendanceSessions}
          teachingAgendas={teachingAgendas}
          guruWaliAssignments={guruWaliAssignments}
          guruWaliRecords={guruWaliRecords}
          onClose={() => setReportJournalTeacherId(null)}
        />
      )}
    </div>
  );
};
