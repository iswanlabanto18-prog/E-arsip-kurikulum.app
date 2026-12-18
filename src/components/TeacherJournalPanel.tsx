import React, { useEffect, useMemo, useState } from 'react';
import {
  AttendanceSession,
  GuruWaliAssignment,
  GuruWaliRecord,
  Student,
  StudentGrade,
  Teacher,
  TeachingAgenda,
} from '../types';
import {
  DEFAULT_JOURNAL_TARGET_MEETINGS,
  computeTeacherJournalMetrics,
} from '../utils/journalMetrics';
import { TeacherGradesPanel } from './TeacherGradesPanel';
import { TeacherAttendancePanel } from './TeacherAttendancePanel';
import { TeacherAttendanceRecapPanel } from './TeacherAttendanceRecapPanel';
import { TeacherAgendaPanel } from './TeacherAgendaPanel';
import { TeacherGuruWaliPanel } from './TeacherGuruWaliPanel';
import { TeacherJournalReportSheet } from './TeacherJournalReportModal';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  HeartHandshake,
  NotebookPen,
  Printer,
  UserCheck,
} from 'lucide-react';

export type JournalSubTab =
  | 'overview'
  | 'grades'
  | 'attendance'
  | 'attendance-recap'
  | 'agenda'
  | 'guru-wali'
  | 'report';

interface TeacherJournalPanelProps {
  teacher: Teacher;
  schoolName?: string;
  wakasekName?: string;
  wakasekNip?: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  schoolStudents: Student[];
  studentGrades: StudentGrade[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  requestedSubTab?: JournalSubTab | null;
  onConsumeRequestedSubTab?: () => void;
  onSaveStudentGrade: (grade: Omit<StudentGrade, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveStudentGrades: (grades: Omit<StudentGrade, 'createdBy'>[]) => Promise<void>;
  onDeleteStudentGrade: (id: string) => Promise<void>;
  onSaveAttendanceSession: (
    session: Omit<AttendanceSession, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteAttendanceSession: (id: string) => Promise<void>;
  onSaveTeachingAgenda: (
    agenda: Omit<TeachingAgenda, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteTeachingAgenda: (id: string) => Promise<void>;
  guruWaliAssignments: GuruWaliAssignment[];
  guruWaliRecords: GuruWaliRecord[];
  onSaveGuruWaliAssignment: (
    assignment: Omit<GuruWaliAssignment, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onSaveGuruWaliRecord: (
    record: Omit<GuruWaliRecord, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteGuruWaliRecord: (id: string) => Promise<void>;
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

function getPercentStatusLabel(pct: number): string {
  if (pct >= 80) return 'Optimal';
  if (pct >= 50) return 'Berjalan';
  return 'Perlu Dilengkapi';
}

export const TeacherJournalPanel: React.FC<TeacherJournalPanelProps> = ({
  teacher,
  schoolName = 'E-Arsip Kurikulum',
  wakasekName = 'Wakasek Kurikulum',
  wakasekNip = '-',
  academicYear,
  semester,
  schoolStudents,
  studentGrades,
  attendanceSessions,
  teachingAgendas,
  requestedSubTab,
  onConsumeRequestedSubTab,
  onSaveStudentGrade,
  onBulkSaveStudentGrades,
  onDeleteStudentGrade,
  onSaveAttendanceSession,
  onDeleteAttendanceSession,
  onSaveTeachingAgenda,
  onDeleteTeachingAgenda,
  guruWaliAssignments,
  guruWaliRecords,
  onSaveGuruWaliAssignment,
  onSaveGuruWaliRecord,
  onDeleteGuruWaliRecord,
}) => {
  const [subTab, setSubTab] = useState<JournalSubTab>('overview');

  useEffect(() => {
    if (requestedSubTab) {
      setSubTab(requestedSubTab);
      onConsumeRequestedSubTab?.();
    }
  }, [requestedSubTab, onConsumeRequestedSubTab]);

  const metrics = useMemo(
    () =>
      computeTeacherJournalMetrics({
        teacher,
        academicYear,
        semester,
        students: schoolStudents,
        studentGrades,
        attendanceSessions,
        teachingAgendas,
        guruWaliAssignments,
        guruWaliRecords,
        targetMeetingsPerClass: DEFAULT_JOURNAL_TARGET_MEETINGS,
      }),
    [
      teacher,
      academicYear,
      semester,
      schoolStudents,
      studentGrades,
      attendanceSessions,
      teachingAgendas,
      guruWaliAssignments,
      guruWaliRecords,
    ]
  );

  return (
    <div className="space-y-6">
      {/* Jurnal Guru Header & Sub-Navigation */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
              <NotebookPen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">Jurnal Guru Terpadu</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border tabular-nums ${getPercentBadgeClass(
                    metrics.overallPercent
                  )}`}
                >
                  Capaian {metrics.overallPercent}% • {getPercentStatusLabel(metrics.overallPercent)}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pusat pencatatan Nilai (Tugas, UH, PTS), Absensi Siswa, dan Agenda Mengajar Semester{' '}
                <strong>{semester}</strong> ({academicYear}) yang terpantau oleh Wakasek/Admin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Progres Jurnal</div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums leading-tight">
                  {metrics.overallPercent}%
                </div>
              </div>
              <div className="w-24 bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getPercentBarColor(
                    metrics.overallPercent
                  )}`}
                  style={{ width: `${metrics.overallPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubTab('report')}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition shadow-sm whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Rekap &amp; Cetak PDF</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs inside Jurnal Guru */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSubTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'overview'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Ringkasan &amp; Persentase</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('grades')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'grades'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Data Nilai (Tugas, UH, PTS)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'attendance'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Absensi Siswa</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('attendance-recap')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'attendance-recap'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Rekap Absensi</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('agenda')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'agenda'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Agenda Mengajar</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('guru-wali')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'guru-wali'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Guru Wali ({metrics.guruWaliLogsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('report')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              subTab === 'report'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Rekap Laporan &amp; PDF</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab Content */}
      {subTab === 'overview' ? (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-500">Total Jurnal Guru</span>
                <NotebookPen className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {metrics.overallPercent}%
              </p>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${getPercentBarColor(metrics.overallPercent)}`}
                  style={{ width: `${metrics.overallPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Rata-rata dari {metrics.slotCount} kelas mapel
              </p>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-500">
                  Nilai (Tugas, UH, PTS)
                </span>
                <FileSpreadsheet className="w-4 h-4 text-teal-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {metrics.gradesPercent}%
              </p>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${getPercentBarColor(metrics.gradesPercent)}`}
                  style={{ width: `${metrics.gradesPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                Tugas: {metrics.tugasFilled} · UH: {metrics.uhFilled} · PTS: {metrics.ptsFilled}
              </p>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-500">Absensi Siswa</span>
                <UserCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {metrics.attendancePercent}%
              </p>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${getPercentBarColor(metrics.attendancePercent)}`}
                  style={{ width: `${metrics.attendancePercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                {metrics.attendanceSessionsCount} / {metrics.targetSessions} sesi
                {metrics.avgStudentAttendanceRate !== null
                  ? ` • ${metrics.avgStudentAttendanceRate}% hadir`
                  : ''}
              </p>
            </div>

            <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-500">Agenda Mengajar</span>
                <BookOpen className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {metrics.agendaPercent}%
              </p>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${getPercentBarColor(metrics.agendaPercent)}`}
                  style={{ width: `${metrics.agendaPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                {metrics.completedAgendasCount} / {metrics.targetAgendas} pertemuan terlaksana
              </p>
            </div>
          </div>

          {/* Guru Wali Overview Banner */}
          <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Pendampingan Guru Wali
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {metrics.guruWaliMenteesCount} siswa dampingan ·{' '}
                  {metrics.guruWaliMentoredCount} sudah didampingi ({metrics.guruWaliPercent}%) ·{' '}
                  {metrics.guruWaliLogsCount} catatan pembinaan
                  {metrics.guruWaliPriorityCount > 0
                    ? ` · ${metrics.guruWaliPriorityCount} perlu tindak lanjut`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('guru-wali')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Buka Fitur Guru Wali</span>
            </button>
          </div>

          {/* Per Subject-Class Journal Progress Table */}
          <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Rincian Capaian Jurnal per Mata Pelajaran &amp; Kelas
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Target acuan semester: {metrics.targetMeetingsPerClass} pertemuan per kelas.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('grades')}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0"
                >
                  Input Nilai
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('attendance')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0"
                >
                  Catat Absensi
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('agenda')}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0"
                >
                  Isi Agenda
                </button>
              </div>
            </div>

            {metrics.slots.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada mata pelajaran dan kelas yang ditugaskan pada akun Anda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4 font-bold">Mata Pelajaran</th>
                      <th className="py-3 px-3 font-bold">Kelas</th>
                      <th className="py-3 px-4 font-bold">Nilai (Tugas · UH · PTS)</th>
                      <th className="py-3 px-4 font-bold">Absensi Siswa</th>
                      <th className="py-3 px-4 font-bold">Agenda Mengajar</th>
                      <th className="py-3 px-4 font-bold text-right">Total Jurnal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.slots.map((slot) => (
                      <tr key={slot.key} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4 font-bold text-slate-900">{slot.subjectName}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold border border-slate-200">
                            {slot.className}
                          </span>
                        </td>
                        <td className="py-3 px-4 min-w-[170px]">
                          <div className="flex items-center justify-between mb-1 tabular-nums">
                            <span className="font-bold text-slate-800">{slot.gradesPercent}%</span>
                            <span className="text-[11px] text-slate-500">
                              T:{slot.tugasFilled} · UH:{slot.uhFilled} · PTS:{slot.ptsFilled} /{' '}
                              {slot.expectedStudents} siswa
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getPercentBarColor(
                                slot.gradesPercent
                              )}`}
                              style={{ width: `${slot.gradesPercent}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 min-w-[150px]">
                          <div className="flex items-center justify-between mb-1 tabular-nums">
                            <span className="font-bold text-slate-800">
                              {slot.attendancePercent}%
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {slot.attendanceSessionsCount}/{metrics.targetMeetingsPerClass} sesi
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getPercentBarColor(
                                slot.attendancePercent
                              )}`}
                              style={{ width: `${slot.attendancePercent}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 min-w-[150px]">
                          <div className="flex items-center justify-between mb-1 tabular-nums">
                            <span className="font-bold text-slate-800">{slot.agendaPercent}%</span>
                            <span className="text-[11px] text-slate-500">
                              {slot.completedAgendasCount}/{metrics.targetMeetingsPerClass} agenda
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getPercentBarColor(
                                slot.agendaPercent
                              )}`}
                              style={{ width: `${slot.agendaPercent}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg font-extrabold border tabular-nums ${getPercentBadgeClass(
                              slot.overallPercent
                            )}`}
                          >
                            {slot.overallPercent}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'grades' ? (
        <TeacherGradesPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          grades={studentGrades}
          schoolStudents={schoolStudents}
          onSaveGrade={onSaveStudentGrade}
          onBulkSaveGrades={onBulkSaveStudentGrades}
          onDeleteGrade={onDeleteStudentGrade}
        />
      ) : subTab === 'attendance' ? (
        <TeacherAttendancePanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          schoolStudents={schoolStudents}
          attendanceSessions={attendanceSessions}
          onSaveSession={onSaveAttendanceSession}
          onDeleteSession={onDeleteAttendanceSession}
          onOpenRecapTab={() => setSubTab('attendance-recap')}
        />
      ) : subTab === 'attendance-recap' ? (
        <TeacherAttendanceRecapPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          attendanceSessions={attendanceSessions}
          onOpenAttendanceTab={() => setSubTab('attendance')}
        />
      ) : subTab === 'agenda' ? (
        <TeacherAgendaPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          agendas={teachingAgendas}
          attendanceSessions={attendanceSessions}
          onSaveAgenda={onSaveTeachingAgenda}
          onDeleteAgenda={onDeleteTeachingAgenda}
        />
      ) : subTab === 'guru-wali' ? (
        <TeacherGuruWaliPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          schoolStudents={schoolStudents}
          assignments={guruWaliAssignments}
          records={guruWaliRecords}
          onSaveAssignment={onSaveGuruWaliAssignment}
          onSaveRecord={onSaveGuruWaliRecord}
          onDeleteRecord={onDeleteGuruWaliRecord}
        />
      ) : (
        <TeacherJournalReportSheet
          metrics={metrics}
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
        />
      )}
    </div>
  );
};
