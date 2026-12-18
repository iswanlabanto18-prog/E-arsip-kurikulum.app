import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
  JournalReportSections,
  downloadTeacherJournalPdf,
} from '../utils/journalPdfExport';
import {
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  X,
} from 'lucide-react';

interface TeacherJournalReportSheetProps {
  metrics: TeacherJournalMetrics;
  schoolName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
  studentGrades: StudentGrade[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  guruWaliAssignments?: GuruWaliAssignment[];
  guruWaliRecords?: GuruWaliRecord[];
  onClose?: () => void;
}

function getPercentBadgeClass(pct: number): string {
  if (pct >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (pct >= 50) return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

export const TeacherJournalReportSheet: React.FC<TeacherJournalReportSheetProps> = ({
  metrics,
  schoolName,
  academicYear,
  semester,
  wakasekName,
  wakasekNip,
  studentGrades,
  attendanceSessions,
  teachingAgendas,
  guruWaliAssignments = [],
  guruWaliRecords = [],
}) => {
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [sections, setSections] = useState<JournalReportSections>({
    summary: true,
    grades: true,
    attendance: true,
    agenda: true,
    guruWali: true,
  });

  const { teacher } = metrics;
  const teacherEmailLower = teacher.email.toLowerCase();
  const position = getTeacherPosition(teacher);
  const homeroomClass = isHomeroomTeacher(teacher) ? getTeacherHomeroomClass(teacher) : '';

  const printedDate = useMemo(
    () =>
      new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  // Sync body class so @media print prints only the portal document cleanly
  useEffect(() => {
    document.body.classList.add('has-print-portal');
    return () => {
      // Remove only when no remaining portal container exists after unmount tick
      requestAnimationFrame(() => {
        if (document.querySelectorAll('.print-portal-container').length === 0) {
          document.body.classList.remove('has-print-portal');
        }
      });
    };
  }, []);

  const selectedSubjectName = useMemo(() => {
    if (subjectFilter === 'ALL') return 'Semua Mapel';
    return teacher.subjects.find((s) => s.id === subjectFilter)?.name || 'Semua Mapel';
  }, [subjectFilter, teacher.subjects]);

  const filteredSlots = useMemo(
    () =>
      subjectFilter === 'ALL'
        ? metrics.slots
        : metrics.slots.filter((slot) => slot.subjectId === subjectFilter),
    [metrics.slots, subjectFilter]
  );

  const teacherGrades = useMemo(
    () =>
      studentGrades
        .filter(
          (g) =>
            (g.teacherId === teacher.id || g.teacherEmail.toLowerCase() === teacherEmailLower) &&
            g.academicYear === academicYear &&
            g.semester === semester &&
            (subjectFilter === 'ALL' || g.subjectId === subjectFilter)
        )
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className) ||
            a.subjectName.localeCompare(b.subjectName) ||
            a.studentName.localeCompare(b.studentName)
        ),
    [studentGrades, teacher.id, teacherEmailLower, academicYear, semester, subjectFilter]
  );

  const teacherSessions = useMemo(
    () =>
      attendanceSessions
        .filter(
          (s) =>
            (s.teacherId === teacher.id || s.teacherEmail.toLowerCase() === teacherEmailLower) &&
            s.academicYear === academicYear &&
            s.semester === semester &&
            (subjectFilter === 'ALL' || s.subjectId === subjectFilter)
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.meetingNumber - a.meetingNumber),
    [attendanceSessions, teacher.id, teacherEmailLower, academicYear, semester, subjectFilter]
  );

  const teacherAgendas = useMemo(
    () =>
      teachingAgendas
        .filter(
          (a) =>
            (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
            a.academicYear === academicYear &&
            a.semester === semester &&
            (subjectFilter === 'ALL' || a.subjectId === subjectFilter)
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.meetingNumber - a.meetingNumber),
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
      guruWaliRecords
        .filter(
          (r) =>
            (r.teacherId === teacher.id || r.teacherEmail.toLowerCase() === teacherEmailLower) &&
            r.academicYear === academicYear &&
            r.semester === semester
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [guruWaliRecords, teacher.id, teacherEmailLower, academicYear, semester]
  );

  const attendanceTotals = useMemo(() => {
    return teacherSessions.reduce(
      (acc, sess) => {
        acc.present += sess.presentCount;
        acc.sick += sess.sickCount;
        acc.permit += sess.permitCount;
        acc.alpha += sess.alphaCount;
        acc.late += sess.lateCount;
        acc.total += sess.totalStudents;
        return acc;
      },
      { present: 0, sick: 0, permit: 0, alpha: 0, late: 0, total: 0 }
    );
  }, [teacherSessions]);

  const gradeStats = useMemo(() => {
    if (teacherGrades.length === 0) {
      return { avgFinal: 0, passedCount: 0, remedialCount: 0 };
    }
    const sum = teacherGrades.reduce((acc, g) => acc + g.finalGrade, 0);
    const passedCount = teacherGrades.filter((g) => g.finalGrade >= (g.kkm || 75)).length;
    return {
      avgFinal: Math.round(sum / teacherGrades.length),
      passedCount,
      remedialCount: teacherGrades.length - passedCount,
    };
  }, [teacherGrades]);

  const toggleSection = (key: keyof JournalReportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    downloadTeacherJournalPdf({
      schoolName: schoolName || 'E-Arsip Kurikulum',
      academicYear,
      semester,
      wakasekName,
      wakasekNip,
      metrics: {
        ...metrics,
        slots: filteredSlots,
      },
      grades: teacherGrades,
      sessions: teacherSessions,
      agendas: teacherAgendas,
      guruWaliAssignment: teacherGuruWaliAssignment,
      guruWaliRecords: teacherGuruWaliRecords,
      sections,
      subjectLabel: selectedSubjectName,
    });
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines: string[][] = [
      ['LAPORAN REKAPITULASI JURNAL GURU'],
      ['Sekolah', schoolName || '-'],
      ['Nama Guru', teacher.name],
      ['NIP', teacher.nip || '-'],
      ['Jabatan', `${position}${homeroomClass ? ` (${homeroomClass})` : ''}`],
      ['Semester / Tahun Ajaran', `${semester} / ${academicYear}`],
      ['Total Capaian Jurnal (%)', `${metrics.overallPercent}%`],
      ['Persentase Nilai (%)', `${metrics.gradesPercent}%`],
      ['Persentase Absensi (%)', `${metrics.attendancePercent}%`],
      ['Persentase Agenda (%)', `${metrics.agendaPercent}%`],
      ['Persentase Guru Wali (%)', `${metrics.guruWaliPercent}%`],
      [],
      ['RINCIAN PER MAPEL & KELAS'],
      ['Mata Pelajaran', 'Kelas', 'Nilai %', 'Absensi %', 'Sesi', 'Agenda %', 'Agenda Selesai', 'Total %'],
      ...filteredSlots.map((s) => [
        s.subjectName,
        s.className,
        `${s.gradesPercent}%`,
        `${s.attendancePercent}%`,
        `${s.attendanceSessionsCount}/${metrics.targetMeetingsPerClass}`,
        `${s.agendaPercent}%`,
        `${s.completedAgendasCount}/${metrics.targetMeetingsPerClass}`,
        `${s.overallPercent}%`,
      ]),
    ];

    if (sections.grades && teacherGrades.length > 0) {
      lines.push(
        [],
        ['REKAP DATA NILAI SISWA'],
        ['No', 'NIS', 'Nama Siswa', 'Mapel', 'Kelas', 'Tugas', 'UH', 'PTS', 'PAS', 'Akhir', 'KKM', 'Status'],
        ...teacherGrades.map((g, i) => [
          String(i + 1),
          g.nis || '-',
          g.studentName,
          g.subjectName,
          g.className,
          String(g.dailyScore),
          String(g.formativeScore),
          String(g.midtermScore),
          String(g.finalScore),
          String(g.finalGrade),
          String(g.kkm || 75),
          g.finalGrade >= (g.kkm || 75) ? 'Tuntas' : 'Belum Tuntas',
        ])
      );
    }

    if (sections.attendance && teacherSessions.length > 0) {
      lines.push(
        [],
        ['REKAP ABSENSI SISWA'],
        ['Tanggal', 'Pertemuan', 'Mapel', 'Kelas', 'Materi', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Terlambat'],
        ...teacherSessions.map((s) => [
          s.date,
          String(s.meetingNumber),
          s.subjectName,
          s.className,
          s.topic || '-',
          String(s.presentCount),
          String(s.sickCount),
          String(s.permitCount),
          String(s.alphaCount),
          String(s.lateCount),
        ])
      );
    }

    if (sections.agenda && teacherAgendas.length > 0) {
      lines.push(
        [],
        ['REKAP AGENDA MENGAJAR'],
        ['Tanggal', 'Pertemuan', 'Mapel', 'Kelas', 'Materi Pokok', 'Metode', 'Status'],
        ...teacherAgendas.map((a) => [
          a.date,
          String(a.meetingNumber),
          a.subjectName,
          a.className,
          a.topic,
          a.learningMethod || '-',
          a.status,
        ])
      );
    }

    if (sections.guruWali && teacherGuruWaliRecords.length > 0) {
      lines.push(
        [],
        ['REKAP GURU WALI'],
        ['Tanggal', 'Siswa', 'Kelas', 'Aspek', 'Catatan', 'Tindak Lanjut', 'Status', 'Koordinasi Ortu'],
        ...teacherGuruWaliRecords.map((r) => [
          r.date,
          r.studentName,
          r.className,
          r.aspect,
          r.topic,
          r.followUp || '-',
          r.progressStatus,
          r.parentContacted ? 'Ya' : 'Tidak',
        ])
      );
    }

    const csv = '\uFEFF' + lines.map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = teacher.name.replace(/[^a-zA-Z0-9]+/g, '_');
    link.download = `Rekap_Jurnal_${safeName}_Sem_${semester}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const anySectionSelected =
    sections.summary ||
    sections.grades ||
    sections.attendance ||
    sections.agenda ||
    sections.guruWali;

  const reportDocument = (
    <div className="bg-white text-slate-900 p-6 sm:p-8 space-y-6 rounded-2xl border border-slate-200 print:border-none print:rounded-none print:p-0">
      {/* Kop Laporan Formal */}
      <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="/assets/aistudio/logo_sekolah_transparan.png"
            alt={schoolName || 'Logo Sekolah'}
            className="w-14 h-14 object-contain shrink-0"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              {schoolName || 'E-Arsip Kurikulum'}
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
              LAPORAN REKAPITULASI JURNAL GURU
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Semester <strong className="text-slate-900">{semester}</strong> · Tahun Ajaran{' '}
              <strong className="text-slate-900">{academicYear}</strong>
              {subjectFilter !== 'ALL' ? ` · Mapel: ${selectedSubjectName}` : ''}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-slate-600 shrink-0">
          <div className="font-semibold text-slate-800">Tanggal Cetak</div>
          <div className="tabular-nums">{printedDate}</div>
          <div className="mt-1 inline-block px-2.5 py-0.5 rounded-md border font-bold tabular-nums text-[11px] bg-slate-50 border-slate-300 text-slate-900">
            Capaian Total: {metrics.overallPercent}%
          </div>
        </div>
      </div>

      {/* Identitas Guru */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs print-avoid-break">
        <div className="flex justify-between sm:justify-start gap-3">
          <span className="text-slate-500 font-semibold w-32 shrink-0">Nama Guru</span>
          <span className="font-bold text-slate-900">{teacher.name}</span>
        </div>
        <div className="flex justify-between sm:justify-start gap-3">
          <span className="text-slate-500 font-semibold w-32 shrink-0">NIP</span>
          <span className="font-semibold text-slate-800 tabular-nums">{teacher.nip || '-'}</span>
        </div>
        <div className="flex justify-between sm:justify-start gap-3">
          <span className="text-slate-500 font-semibold w-32 shrink-0">Jabatan</span>
          <span className="font-semibold text-slate-800">
            {position}
            {homeroomClass ? ` (${homeroomClass})` : ''}
          </span>
        </div>
        <div className="flex justify-between sm:justify-start gap-3">
          <span className="text-slate-500 font-semibold w-32 shrink-0">Email Akun</span>
          <span className="text-slate-700 break-all">{teacher.email}</span>
        </div>
        <div className="flex justify-between sm:justify-start gap-3 sm:col-span-2">
          <span className="text-slate-500 font-semibold w-32 shrink-0">Mapel &amp; Kelas</span>
          <span className="text-slate-800 font-medium">
            {teacher.subjects.length > 0
              ? teacher.subjects.map((s) => `${s.name} (${s.classes.join(', ')})`).join(' · ')
              : 'Belum ada penugasan mata pelajaran'}
          </span>
        </div>
      </div>

      {!anySectionSelected && (
        <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
          Pilih minimal satu bagian laporan pada panel di atas untuk ditampilkan dan dicetak.
        </div>
      )}

      {/* 1. Ringkasan & Persentase */}
      {sections.summary && (
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              1. Ringkasan Capaian Persentase Jurnal Guru
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Acuan target: {metrics.targetMeetingsPerClass} pertemuan/kelas
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 print-avoid-break">
            <div className="p-3 rounded-xl border border-slate-200 bg-white">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Jurnal</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {metrics.overallPercent}%
              </div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                {metrics.slotCount} kelas mapel
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white">
              <div className="text-[10px] font-bold uppercase text-slate-500">Data Nilai</div>
              <div className="text-lg font-extrabold text-teal-700 tabular-nums mt-0.5">
                {metrics.gradesPercent}%
              </div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                T:{metrics.tugasFilled} · UH:{metrics.uhFilled} · PTS:{metrics.ptsFilled}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white">
              <div className="text-[10px] font-bold uppercase text-slate-500">Absensi Siswa</div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {metrics.attendancePercent}%
              </div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                {metrics.attendanceSessionsCount}/{metrics.targetSessions} sesi
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white">
              <div className="text-[10px] font-bold uppercase text-slate-500">Agenda KBM</div>
              <div className="text-lg font-extrabold text-amber-700 tabular-nums mt-0.5">
                {metrics.agendaPercent}%
              </div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                {metrics.completedAgendasCount}/{metrics.targetAgendas} agenda
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white col-span-2 sm:col-span-1">
              <div className="text-[10px] font-bold uppercase text-slate-500">Guru Wali</div>
              <div className="text-lg font-extrabold text-indigo-700 tabular-nums mt-0.5">
                {metrics.guruWaliPercent}%
              </div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                {metrics.guruWaliMenteesCount} siswa · {metrics.guruWaliLogsCount} log
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] uppercase">
                  <th className="py-2.5 px-3 font-bold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-bold text-center">Kelas</th>
                  <th className="py-2.5 px-3 font-bold text-center">Nilai</th>
                  <th className="py-2.5 px-3 font-bold text-center">Absensi</th>
                  <th className="py-2.5 px-3 font-bold text-center">Agenda</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total Jurnal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSlots.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 px-3 text-center text-slate-500">
                      Belum ada mata pelajaran &amp; kelas yang ditugaskan.
                    </td>
                  </tr>
                ) : (
                  filteredSlots.map((slot) => (
                    <tr key={slot.key}>
                      <td className="py-2 px-3 font-semibold text-slate-900">{slot.subjectName}</td>
                      <td className="py-2 px-3 text-center font-semibold text-slate-700">
                        {slot.className}
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums">
                        <span className="font-bold text-slate-900">{slot.gradesPercent}%</span>{' '}
                        <span className="text-[11px] text-slate-500">
                          (T:{slot.tugasFilled} U:{slot.uhFilled} P:{slot.ptsFilled})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums">
                        <span className="font-bold text-slate-900">{slot.attendancePercent}%</span>{' '}
                        <span className="text-[11px] text-slate-500">
                          ({slot.attendanceSessionsCount}/{metrics.targetMeetingsPerClass})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums">
                        <span className="font-bold text-slate-900">{slot.agendaPercent}%</span>{' '}
                        <span className="text-[11px] text-slate-500">
                          ({slot.completedAgendasCount}/{metrics.targetMeetingsPerClass})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold tabular-nums ${getPercentBadgeClass(
                            slot.overallPercent
                          )}`}
                        >
                          {slot.overallPercent}%
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Rekap Data Nilai Siswa */}
      {sections.grades && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              2. Rekap Data Nilai Siswa (Tugas, UH, PTS, PAS)
            </h3>
            <span className="text-[11px] text-slate-600 tabular-nums">
              {teacherGrades.length} entri · Rata-rata Akhir: {gradeStats.avgFinal} · Tuntas:{' '}
              {gradeStats.passedCount} · Remidi: {gradeStats.remedialCount}
            </span>
          </div>

          {teacherGrades.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200">
              Belum ada data nilai siswa yang diinput untuk periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] uppercase">
                    <th className="py-2 px-2.5 font-bold text-center">No</th>
                    <th className="py-2 px-2.5 font-bold">Siswa &amp; NIS</th>
                    <th className="py-2 px-2.5 font-bold">Mapel &amp; Kelas</th>
                    <th className="py-2 px-2 font-bold text-center">Tugas</th>
                    <th className="py-2 px-2 font-bold text-center">UH</th>
                    <th className="py-2 px-2 font-bold text-center">PTS</th>
                    <th className="py-2 px-2 font-bold text-center">PAS</th>
                    <th className="py-2 px-2 font-bold text-center">Akhir</th>
                    <th className="py-2 px-2.5 font-bold text-center">Ket</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {teacherGrades.map((g, idx) => {
                    const passed = g.finalGrade >= (g.kkm || 75);
                    return (
                      <tr key={g.id}>
                        <td className="py-1.5 px-2.5 text-center text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2.5">
                          <div className="font-semibold text-slate-900">{g.studentName}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            NIS: {g.nis || '-'}
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700">
                          {g.subjectName} ({g.className})
                        </td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{g.dailyScore}</td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{g.formativeScore}</td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{g.midtermScore}</td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{g.finalScore}</td>
                        <td className="py-1.5 px-2 text-center font-bold text-slate-900 tabular-nums">
                          {g.finalGrade}
                        </td>
                        <td className="py-1.5 px-2.5 text-center">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              passed
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {passed ? 'Tuntas' : 'Remidi'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 3. Rekap Absensi Siswa */}
      {sections.attendance && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              3. Rekap Absensi Siswa per Pertemuan
            </h3>
            <span className="text-[11px] text-slate-600 tabular-nums">
              {teacherSessions.length} sesi · H:{attendanceTotals.present} · S:{attendanceTotals.sick}{' '}
              · I:{attendanceTotals.permit} · A:{attendanceTotals.alpha} · T:
              {attendanceTotals.late}
            </span>
          </div>

          {teacherSessions.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200">
              Belum ada catatan absensi siswa untuk periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] uppercase">
                    <th className="py-2 px-2.5 font-bold">Tanggal</th>
                    <th className="py-2 px-2 font-bold text-center">Ke</th>
                    <th className="py-2 px-2.5 font-bold">Mapel &amp; Kelas</th>
                    <th className="py-2 px-2.5 font-bold">Materi</th>
                    <th className="py-2 px-2 font-bold text-center">H</th>
                    <th className="py-2 px-2 font-bold text-center">S</th>
                    <th className="py-2 px-2 font-bold text-center">I</th>
                    <th className="py-2 px-2 font-bold text-center">A</th>
                    <th className="py-2 px-2 font-bold text-center">T</th>
                    <th className="py-2 px-2.5 font-bold text-right">Hadir %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {teacherSessions.map((sess) => {
                    const pct =
                      sess.totalStudents > 0
                        ? Math.round(
                            ((sess.presentCount + sess.lateCount) / sess.totalStudents) * 100
                          )
                        : 0;
                    return (
                      <tr key={sess.id}>
                        <td className="py-1.5 px-2.5 whitespace-nowrap font-medium tabular-nums">
                          {sess.date}
                        </td>
                        <td className="py-1.5 px-2 text-center tabular-nums">
                          {sess.meetingNumber}
                        </td>
                        <td className="py-1.5 px-2.5">
                          {sess.subjectName} ({sess.className})
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700">{sess.topic || '-'}</td>
                        <td className="py-1.5 px-2 text-center font-bold text-emerald-700 tabular-nums">
                          {sess.presentCount}
                        </td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{sess.sickCount}</td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{sess.permitCount}</td>
                        <td className="py-1.5 px-2 text-center font-bold text-rose-700 tabular-nums">
                          {sess.alphaCount}
                        </td>
                        <td className="py-1.5 px-2 text-center tabular-nums">{sess.lateCount}</td>
                        <td className="py-1.5 px-2.5 text-right font-bold tabular-nums">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 4. Rekap Agenda Mengajar */}
      {sections.agenda && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              4. Rekap Agenda Mengajar
            </h3>
            <span className="text-[11px] text-slate-600 tabular-nums">
              {teacherAgendas.length} catatan agenda
            </span>
          </div>

          {teacherAgendas.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200">
              Belum ada catatan agenda mengajar untuk periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] uppercase">
                    <th className="py-2 px-2.5 font-bold">Tanggal</th>
                    <th className="py-2 px-2 font-bold text-center">Ke</th>
                    <th className="py-2 px-2.5 font-bold">Mapel &amp; Kelas</th>
                    <th className="py-2 px-2.5 font-bold">Materi Pokok &amp; Tujuan</th>
                    <th className="py-2 px-2.5 font-bold">Metode</th>
                    <th className="py-2 px-2.5 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {teacherAgendas.map((ag) => (
                    <tr key={ag.id}>
                      <td className="py-1.5 px-2.5 whitespace-nowrap font-medium tabular-nums">
                        {ag.date}
                      </td>
                      <td className="py-1.5 px-2 text-center tabular-nums">{ag.meetingNumber}</td>
                      <td className="py-1.5 px-2.5">
                        {ag.subjectName} ({ag.className})
                      </td>
                      <td className="py-1.5 px-2.5">
                        <div className="font-semibold text-slate-900">{ag.topic}</div>
                        {ag.learningObjective && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Tujuan: {ag.learningObjective}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-700">{ag.learningMethod || '-'}</td>
                      <td className="py-1.5 px-2.5 text-right whitespace-nowrap font-semibold">
                        {ag.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 5. Rekap Pendampingan Guru Wali */}
      {sections.guruWali && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              5. Rekap Pendampingan Guru Wali
            </h3>
            <span className="text-[11px] text-slate-600 tabular-nums">
              {metrics.guruWaliMenteesCount} siswa dampingan · {metrics.guruWaliMentoredCount}{' '}
              terdampingi ({metrics.guruWaliPercent}%) · {teacherGuruWaliRecords.length} catatan
            </span>
          </div>

          {teacherGuruWaliAssignment?.notes && (
            <div className="text-xs text-slate-700 bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
              <strong className="text-slate-900">Fokus Pembinaan Semester:</strong>{' '}
              {teacherGuruWaliAssignment.notes}
            </div>
          )}

          {teacherGuruWaliRecords.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200">
              Belum ada catatan pendampingan Guru Wali untuk periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] uppercase">
                    <th className="py-2 px-2.5 font-bold">Tanggal</th>
                    <th className="py-2 px-2.5 font-bold">Siswa &amp; Kelas</th>
                    <th className="py-2 px-2.5 font-bold">Aspek</th>
                    <th className="py-2 px-2.5 font-bold">Catatan &amp; Tindak Lanjut</th>
                    <th className="py-2 px-2.5 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {teacherGuruWaliRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-1.5 px-2.5 whitespace-nowrap font-medium tabular-nums">
                        {rec.date}
                      </td>
                      <td className="py-1.5 px-2.5">
                        <div className="font-semibold text-slate-900">{rec.studentName}</div>
                        <div className="text-[10px] text-slate-500">
                          Kelas {rec.className}
                          {rec.nis ? ` · NIS ${rec.nis}` : ''}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 font-medium text-indigo-800">{rec.aspect}</td>
                      <td className="py-1.5 px-2.5">
                        <div className="font-semibold text-slate-900">{rec.topic}</div>
                        {rec.followUp && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Tindak lanjut: {rec.followUp}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{rec.progressStatus}</div>
                        {rec.parentContacted && (
                          <div className="text-[10px] text-sky-700 font-semibold">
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
        </section>
      )}

      {/* Signature / Pengesahan */}
      <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs text-slate-700 print-avoid-break">
        <div>
          <p>Mengetahui,</p>
          <p className="font-bold text-slate-900">Wakasek Bidang Kurikulum</p>
          <div className="h-14" />
          <p className="font-bold text-slate-900 underline">
            {wakasekName || 'Wakasek Kurikulum'}
          </p>
          <p className="text-slate-500 font-mono">NIP. {wakasekNip || '-'}</p>
        </div>

        <div className="sm:pl-12">
          <p>Dicetak pada {printedDate}</p>
          <p className="font-bold text-slate-900">Guru Pengampu</p>
          <div className="h-14" />
          <p className="font-bold text-slate-900 underline">{teacher.name}</p>
          <p className="text-slate-500 font-mono">NIP. {teacher.nip || '-'}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Report Controls Toolbar */}
      <div className="bg-white/95 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 print-hide">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>Rekap Laporan Jurnal &amp; Cetak PDF</span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih bagian yang ingin disertakan, lalu cetak ke PDF atau unduh dokumen PDF langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {teacher.subjects.length > 0 && (
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
              >
                <option value="ALL">Semua Mapel ({teacher.subjects.length})</option>
                {teacher.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handlePrint}
              disabled={!anySectionSelected}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Print PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!anySectionSelected}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 shadow-sm"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh File PDF</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-slate-100 text-xs">
          <span className="font-semibold text-slate-600">Komponen Laporan:</span>
          {(
            [
              { key: 'summary', label: 'Ringkasan & Mapel' },
              { key: 'grades', label: `Data Nilai (${teacherGrades.length})` },
              { key: 'attendance', label: `Absensi (${teacherSessions.length})` },
              { key: 'agenda', label: `Agenda (${teacherAgendas.length})` },
              { key: 'guruWali', label: `Guru Wali (${teacherGuruWaliRecords.length})` },
            ] as { key: keyof JournalReportSections; label: string }[]
          ).map((item) => (
            <label
              key={item.key}
              className="inline-flex items-center gap-1.5 text-slate-700 font-medium cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={sections[item.key]}
                onChange={() => toggleSection(item.key)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* On-Screen A4 Report Preview */}
      <div className="shadow-sm rounded-2xl overflow-hidden">{reportDocument}</div>

      {/* Dedicated Print Portal for clean multi-page window.print() */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="print-portal-container">{reportDocument}</div>,
          document.body
        )}
    </div>
  );
};

interface TeacherJournalReportModalProps extends TeacherJournalReportSheetProps {
  onClose: () => void;
}

export const TeacherJournalReportModal: React.FC<TeacherJournalReportModalProps> = ({
  onClose,
  ...props
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Rekap Laporan Jurnal — {props.metrics.teacher.name}
              </h3>
              <p className="text-xs text-slate-300">
                Semester {props.semester} · Tahun Ajaran {props.academicYear}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition"
            title="Tutup pratinjau laporan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <TeacherJournalReportSheet {...props} />
        </div>

        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex justify-end shrink-0">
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
