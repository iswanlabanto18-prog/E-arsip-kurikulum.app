import React, { useMemo, useState } from 'react';
import {
  AttendanceSession,
  GuruWaliAssignment,
  GuruWaliRecord,
  StudentGrade,
  TeachingAgenda,
  getTeacherHomeroomClass,
  getTeacherPosition,
  isHomeroomTeacher,
} from '../types';
import { TeacherJournalMetrics } from '../utils/journalMetrics';
import {
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  HeartHandshake,
  NotebookPen,
  Printer,
  UserCheck,
  X,
} from 'lucide-react';

interface TeacherJournalDetailModalProps {
  metrics: TeacherJournalMetrics;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  studentGrades: StudentGrade[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  guruWaliAssignments?: GuruWaliAssignment[];
  guruWaliRecords?: GuruWaliRecord[];
  onOpenReport?: () => void;
  onClose: () => void;
}

type DetailModalTab = 'slots' | 'grades' | 'attendance' | 'agenda' | 'guru-wali';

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

export const TeacherJournalDetailModal: React.FC<TeacherJournalDetailModalProps> = ({
  metrics,
  academicYear,
  semester,
  studentGrades,
  attendanceSessions,
  teachingAgendas,
  guruWaliAssignments = [],
  guruWaliRecords = [],
  onOpenReport,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<DetailModalTab>('slots');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');

  const { teacher } = metrics;
  const teacherEmailLower = teacher.email.toLowerCase();
  const position = getTeacherPosition(teacher);
  const homeroomClass = isHomeroomTeacher(teacher) ? getTeacherHomeroomClass(teacher) : '';

  const teacherGrades = useMemo(
    () =>
      studentGrades.filter(
        (g) =>
          (g.teacherId === teacher.id || g.teacherEmail.toLowerCase() === teacherEmailLower) &&
          g.academicYear === academicYear &&
          g.semester === semester &&
          (subjectFilter === 'ALL' || g.subjectId === subjectFilter)
      ),
    [studentGrades, teacher.id, teacherEmailLower, academicYear, semester, subjectFilter]
  );

  const teacherSessions = useMemo(
    () =>
      attendanceSessions.filter(
        (s) =>
          (s.teacherId === teacher.id || s.teacherEmail.toLowerCase() === teacherEmailLower) &&
          s.academicYear === academicYear &&
          s.semester === semester &&
          (subjectFilter === 'ALL' || s.subjectId === subjectFilter)
      ),
    [attendanceSessions, teacher.id, teacherEmailLower, academicYear, semester, subjectFilter]
  );

  const teacherAgendas = useMemo(
    () =>
      teachingAgendas.filter(
        (a) =>
          (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
          a.academicYear === academicYear &&
          a.semester === semester &&
          (subjectFilter === 'ALL' || a.subjectId === subjectFilter)
      ),
    [teachingAgendas, teacher.id, teacherEmailLower, academicYear, semester, subjectFilter]
  );

  const teacherGuruWaliAssignment = useMemo(
    () =>
      guruWaliAssignments.find(
        (a) =>
          (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
          a.academicYear === academicYear &&
          a.semester === semester
      ) || null,
    [guruWaliAssignments, teacher.id, teacherEmailLower, academicYear, semester]
  );

  const teacherGuruWaliRecords = useMemo(
    () =>
      guruWaliRecords.filter(
        (r) =>
          (r.teacherId === teacher.id || r.teacherEmail.toLowerCase() === teacherEmailLower) &&
          r.academicYear === academicYear &&
          r.semester === semester
      ),
    [guruWaliRecords, teacher.id, teacherEmailLower, academicYear, semester]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-start sm:items-center justify-between gap-4 shrink-0">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <NotebookPen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">{teacher.name}</h3>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-md text-[11px] font-bold tabular-nums">
                  Total Jurnal {metrics.overallPercent}%
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                NIP: {teacher.nip} • {position}
                {homeroomClass ? ` (${homeroomClass})` : ''} • Semester {semester} {academicYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenReport && (
              <button
                type="button"
                onClick={onOpenReport}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Rekap &amp; Cetak PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition"
              title="Tutup detail jurnal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Strip & Tab Controls */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="text-slate-500 font-semibold">Total Jurnal</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {metrics.overallPercent}%
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="text-slate-500 font-semibold">Nilai (Tugas · UH · PTS)</div>
              <div className="text-lg font-extrabold text-teal-700 tabular-nums mt-0.5">
                {metrics.gradesPercent}%
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                T:{metrics.tugasFilled} · UH:{metrics.uhFilled} · PTS:{metrics.ptsFilled}
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="text-slate-500 font-semibold">Absensi Siswa</div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {metrics.attendancePercent}%
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {metrics.attendanceSessionsCount}/{metrics.targetSessions} sesi
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="text-slate-500 font-semibold">Agenda Mengajar</div>
              <div className="text-lg font-extrabold text-amber-700 tabular-nums mt-0.5">
                {metrics.agendaPercent}%
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {metrics.completedAgendasCount}/{metrics.targetAgendas} pertemuan
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('slots')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  activeTab === 'slots'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Ringkasan per Kelas ({metrics.slots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  activeTab === 'grades'
                    ? 'bg-teal-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Data Nilai ({teacherGrades.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  activeTab === 'attendance'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Absensi Siswa ({teacherSessions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('agenda')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  activeTab === 'agenda'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Agenda Mengajar ({teacherAgendas.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('guru-wali')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  activeTab === 'guru-wali'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Guru Wali ({teacherGuruWaliRecords.length})</span>
              </button>
            </div>

            {activeTab !== 'slots' && activeTab !== 'guru-wali' && teacher.subjects.length > 0 && (
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">Semua Mapel ({teacher.subjects.length})</option>
                {teacher.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'slots' ? (
            metrics.slots.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-8">
                Guru ini belum memiliki penugasan mata pelajaran &amp; kelas.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4 font-bold">Mata Pelajaran</th>
                      <th className="py-3 px-3 font-bold">Kelas</th>
                      <th className="py-3 px-4 font-bold">Nilai (Tugas · UH · PTS)</th>
                      <th className="py-3 px-4 font-bold">Absensi Siswa</th>
                      <th className="py-3 px-4 font-bold">Agenda Mengajar</th>
                      <th className="py-3 px-4 font-bold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.slots.map((slot) => (
                      <tr key={slot.key} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-bold text-slate-900">{slot.subjectName}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                            {slot.className}
                          </span>
                        </td>
                        <td className="py-3 px-4 min-w-[160px]">
                          <div className="flex justify-between mb-1 tabular-nums">
                            <span className="font-bold text-slate-800">{slot.gradesPercent}%</span>
                            <span className="text-[11px] text-slate-500">
                              T:{slot.tugasFilled} · UH:{slot.uhFilled} · PTS:{slot.ptsFilled}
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
                        <td className="py-3 px-4 min-w-[140px]">
                          <div className="flex justify-between mb-1 tabular-nums">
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
                        <td className="py-3 px-4 min-w-[140px]">
                          <div className="flex justify-between mb-1 tabular-nums">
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
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-lg font-extrabold border tabular-nums ${getPercentBadgeClass(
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
            )
          ) : activeTab === 'grades' ? (
            teacherGrades.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-8">
                Belum ada data nilai siswa yang diinput untuk periode ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 font-bold">No</th>
                      <th className="py-3 px-3 font-bold">Siswa</th>
                      <th className="py-3 px-3 font-bold">Mapel</th>
                      <th className="py-3 px-3 font-bold">Kelas</th>
                      <th className="py-3 px-2 font-bold text-center">Tugas</th>
                      <th className="py-3 px-2 font-bold text-center">UH / Formatif</th>
                      <th className="py-3 px-2 font-bold text-center">PTS</th>
                      <th className="py-3 px-2 font-bold text-center">PAS</th>
                      <th className="py-3 px-3 font-bold text-center">Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teacherGrades.map((g, idx) => (
                      <tr key={g.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{g.studentName}</div>
                          <div className="text-[11px] text-slate-400">NIS: {g.nis || '-'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">{g.subjectName}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-semibold">
                            {g.className}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold tabular-nums">
                          {g.dailyScore}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold tabular-nums">
                          {g.formativeScore}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold tabular-nums">
                          {g.midtermScore}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold tabular-nums">
                          {g.finalScore}
                        </td>
                        <td className="py-2.5 px-3 text-center font-extrabold text-slate-900 tabular-nums">
                          {g.finalGrade}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'attendance' ? (
            teacherSessions.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-8">
                Belum ada catatan absensi siswa untuk periode ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 font-bold">Tanggal</th>
                      <th className="py-3 px-3 font-bold">Pertemuan</th>
                      <th className="py-3 px-3 font-bold">Mapel &amp; Kelas</th>
                      <th className="py-3 px-3 font-bold">Materi</th>
                      <th className="py-3 px-2 font-bold text-center">H</th>
                      <th className="py-3 px-2 font-bold text-center">S</th>
                      <th className="py-3 px-2 font-bold text-center">I</th>
                      <th className="py-3 px-2 font-bold text-center">A</th>
                      <th className="py-3 px-2 font-bold text-center">T</th>
                      <th className="py-3 px-3 font-bold text-right">Hadir %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teacherSessions.map((sess) => {
                      const pct =
                        sess.totalStudents > 0
                          ? Math.round(
                              ((sess.presentCount + sess.lateCount) / sess.totalStudents) * 100
                            )
                          : 0;
                      return (
                        <tr key={sess.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                            {sess.date}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                            Ke-{sess.meetingNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{sess.subjectName}</div>
                            <div className="text-[11px] text-slate-500">Kelas {sess.className}</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">
                            {sess.topic || '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-emerald-700 tabular-nums">
                            {sess.presentCount}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-amber-700 tabular-nums">
                            {sess.sickCount}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-sky-700 tabular-nums">
                            {sess.permitCount}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-rose-700 tabular-nums">
                            {sess.alphaCount}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-slate-700 tabular-nums">
                            {sess.lateCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'agenda' ? (
            teacherAgendas.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">
              Belum ada catatan agenda mengajar untuk periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 font-bold">Tanggal</th>
                    <th className="py-3 px-3 font-bold">Pertemuan</th>
                    <th className="py-3 px-3 font-bold">Mapel &amp; Kelas</th>
                    <th className="py-3 px-3 font-bold">Materi Pokok &amp; Tujuan</th>
                    <th className="py-3 px-3 font-bold">Metode</th>
                    <th className="py-3 px-3 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherAgendas.map((ag) => (
                    <tr key={ag.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                        {ag.date}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                        Ke-{ag.meetingNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{ag.subjectName}</div>
                        <div className="text-[11px] text-slate-500">Kelas {ag.className}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-sm">
                        <div className="font-semibold text-slate-900">{ag.topic}</div>
                        {ag.learningObjective && (
                          <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                            {ag.learningObjective}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{ag.learningMethod || '—'}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                            ag.status === 'Terlaksana'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : ag.status === 'Tugas Mandiri'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {ag.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
          ) : (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-900 block">
                    Ringkasan Pendampingan Guru Wali
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    {metrics.guruWaliMenteesCount} siswa dampingan · {metrics.guruWaliMentoredCount}{' '}
                    terdampingi ({metrics.guruWaliPercent}%) · {metrics.guruWaliLogsCount} catatan
                  </span>
                  {teacherGuruWaliAssignment?.notes && (
                    <p className="text-slate-600 mt-1">
                      Fokus semester: {teacherGuruWaliAssignment.notes}
                    </p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg font-extrabold border tabular-nums ${getPercentBadgeClass(
                    metrics.guruWaliPercent
                  )}`}
                >
                  {metrics.guruWaliPercent}%
                </span>
              </div>

              {teacherGuruWaliRecords.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">
                  Belum ada catatan pendampingan Guru Wali untuk periode ini.
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                        <th className="py-3 px-3 font-bold">Tanggal</th>
                        <th className="py-3 px-3 font-bold">Siswa &amp; Kelas</th>
                        <th className="py-3 px-3 font-bold">Aspek</th>
                        <th className="py-3 px-3 font-bold">Catatan &amp; Tindak Lanjut</th>
                        <th className="py-3 px-3 font-bold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teacherGuruWaliRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                            {rec.date}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{rec.studentName}</div>
                            <div className="text-[11px] text-slate-500">
                              Kelas {rec.className} {rec.nis ? `· NIS ${rec.nis}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-indigo-700 font-semibold">
                            {rec.aspect}
                          </td>
                          <td className="py-2.5 px-3 max-w-sm">
                            <div className="font-semibold text-slate-900">{rec.topic}</div>
                            {rec.followUp && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Tindak lanjut: {rec.followUp}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                                rec.progressStatus === 'Baik / Berkembang'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : rec.progressStatus === 'Perlu Pendampingan'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {rec.progressStatus}
                            </span>
                            {rec.parentContacted && (
                              <div className="text-[10px] text-sky-700 font-semibold mt-0.5">
                                Ortu terkoordinasi
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
          {onOpenReport && (
            <button
              type="button"
              onClick={onOpenReport}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Rekap Laporan &amp; PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
