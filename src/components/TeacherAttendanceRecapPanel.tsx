import React, { useEffect, useMemo, useState } from 'react';
import { AttendanceSession, AttendanceStatus, Teacher } from '../types';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Search,
  Table2,
  UserCheck,
  Users,
} from 'lucide-react';

interface TeacherAttendanceRecapPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  attendanceSessions: AttendanceSession[];
  onOpenAttendanceTab: () => void;
}

type RecapViewMode = 'summary' | 'matrix' | 'sessions';

interface StudentRecapRow {
  key: string;
  nis: string;
  studentName: string;
  className: string;
  present: number;
  sick: number;
  permit: number;
  alpha: number;
  late: number;
  totalSessions: number;
  attendancePercent: number;
  dateStatusMap: Record<string, AttendanceStatus>;
}

function getShortStatusCode(status?: AttendanceStatus): string {
  if (status === 'Hadir') return 'H';
  if (status === 'Sakit') return 'S';
  if (status === 'Izin') return 'I';
  if (status === 'Alpha') return 'A';
  if (status === 'Terlambat') return 'T';
  return '—';
}

function getShortStatusClass(status?: AttendanceStatus): string {
  if (status === 'Hadir') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'Sakit') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (status === 'Izin') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (status === 'Alpha') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (status === 'Terlambat') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  return 'bg-slate-50 text-slate-400 border-slate-200';
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const names = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const mIdx = Number(month) - 1;
  if (mIdx >= 0 && mIdx < 12) {
    return `${names[mIdx]} ${year}`;
  }
  return monthKey;
}

export const TeacherAttendanceRecapPanel: React.FC<TeacherAttendanceRecapPanelProps> = ({
  teacher,
  academicYear,
  semester,
  attendanceSessions,
  onOpenAttendanceTab,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(teacher.subjects[0]?.id || '');
  const currentSubject = useMemo(
    () => teacher.subjects.find((s) => s.id === selectedSubjectId) || teacher.subjects[0],
    [teacher.subjects, selectedSubjectId]
  );

  const [selectedClass, setSelectedClass] = useState<string>(
    teacher.subjects[0]?.classes[0] || 'ALL'
  );
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<RecapViewMode>('summary');

  useEffect(() => {
    if (!currentSubject) return;
    if (selectedClass !== 'ALL' && !currentSubject.classes.includes(selectedClass)) {
      setSelectedClass(currentSubject.classes[0] || 'ALL');
    }
  }, [currentSubject, selectedClass]);

  const subjectSessions = useMemo(() => {
    if (!currentSubject) return [];
    return attendanceSessions.filter(
      (s) =>
        s.teacherId === teacher.id &&
        s.subjectId === currentSubject.id &&
        s.academicYear === academicYear &&
        s.semester === semester
    );
  }, [attendanceSessions, teacher.id, currentSubject, academicYear, semester]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    subjectSessions.forEach((s) => {
      if (s.date && s.date.length >= 7) {
        set.add(s.date.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [subjectSessions]);

  const filteredSessions = useMemo(() => {
    return subjectSessions
      .filter((s) => {
        if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
        if (selectedMonth !== 'ALL' && !s.date.startsWith(selectedMonth)) return false;
        return true;
      })
      .sort((a, b) => {
        const dCmp = a.date.localeCompare(b.date);
        if (dCmp !== 0) return dCmp;
        return a.meetingNumber - b.meetingNumber;
      });
  }, [subjectSessions, selectedClass, selectedMonth]);

  const studentRecaps = useMemo(() => {
    const map = new Map<string, StudentRecapRow>();

    for (const ses of filteredSessions) {
      const sesKey = `${ses.date}#${ses.meetingNumber}#${ses.className}`;
      for (const rec of ses.records) {
        const cleanNis = rec.nis.trim();
        const studentKey = cleanNis
          ? `${ses.className}::nis::${cleanNis}`
          : `${ses.className}::name::${rec.studentName.trim().toLowerCase()}`;

        let row = map.get(studentKey);
        if (!row) {
          row = {
            key: studentKey,
            nis: cleanNis,
            studentName: rec.studentName,
            className: ses.className,
            present: 0,
            sick: 0,
            permit: 0,
            alpha: 0,
            late: 0,
            totalSessions: 0,
            attendancePercent: 0,
            dateStatusMap: {},
          };
          map.set(studentKey, row);
        }

        row.totalSessions += 1;
        row.dateStatusMap[sesKey] = rec.status;
        if (rec.status === 'Hadir') row.present += 1;
        else if (rec.status === 'Sakit') row.sick += 1;
        else if (rec.status === 'Izin') row.permit += 1;
        else if (rec.status === 'Alpha') row.alpha += 1;
        else if (rec.status === 'Terlambat') row.late += 1;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const list = Array.from(map.values())
      .map((row) => ({
        ...row,
        attendancePercent:
          row.totalSessions > 0
            ? Math.round(((row.present + row.late) / row.totalSessions) * 100)
            : 0,
      }))
      .filter((row) => {
        if (!q) return true;
        return (
          row.studentName.toLowerCase().includes(q) ||
          row.nis.toLowerCase().includes(q) ||
          row.className.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const clsCmp = a.className.localeCompare(b.className);
        if (clsCmp !== 0) return clsCmp;
        return a.studentName.localeCompare(b.studentName);
      });

    return list;
  }, [filteredSessions, searchQuery]);

  const kpiStats = useMemo(() => {
    const totalSessions = filteredSessions.length;
    const totalStudents = studentRecaps.length;
    const avgRate =
      totalStudents > 0
        ? Math.round(
            studentRecaps.reduce((acc, r) => acc + r.attendancePercent, 0) / totalStudents
          )
        : 0;
    const totalSickPermit = studentRecaps.reduce((acc, r) => acc + r.sick + r.permit, 0);
    const totalAlpha = studentRecaps.reduce((acc, r) => acc + r.alpha, 0);
    const lowAttendanceCount = studentRecaps.filter((r) => r.attendancePercent < 80).length;
    return { totalSessions, totalStudents, avgRate, totalSickPermit, totalAlpha, lowAttendanceCount };
  }, [filteredSessions.length, studentRecaps]);

  const handleExportCsv = () => {
    if (!currentSubject || studentRecaps.length === 0) return;
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const headers =
      viewMode === 'matrix'
        ? [
            'No',
            'NIS',
            'Nama Siswa',
            'Kelas',
            ...filteredSessions.map((s) => `${s.date} (P${s.meetingNumber})`),
            'Hadir',
            'Sakit',
            'Izin',
            'Alpha',
            'Terlambat',
            'Total Pertemuan',
            'Kehadiran (%)',
          ]
        : [
            'No',
            'NIS',
            'Nama Siswa',
            'Kelas',
            'Mata Pelajaran',
            'Hadir',
            'Sakit',
            'Izin',
            'Alpha',
            'Terlambat',
            'Total Pertemuan',
            'Persentase Kehadiran (%)',
            'Status Kehadiran',
          ];

    const rows = studentRecaps.map((row, idx) => {
      if (viewMode === 'matrix') {
        const sessionCells = filteredSessions.map((ses) => {
          const sesKey = `${ses.date}#${ses.meetingNumber}#${ses.className}`;
          return getShortStatusCode(row.dateStatusMap[sesKey]);
        });
        return [
          idx + 1,
          row.nis,
          row.studentName,
          row.className,
          ...sessionCells,
          row.present,
          row.sick,
          row.permit,
          row.alpha,
          row.late,
          row.totalSessions,
          `${row.attendancePercent}%`,
        ]
          .map(escapeCell)
          .join(',');
      }

      const statusLabel =
        row.attendancePercent >= 90
          ? 'Baik'
          : row.attendancePercent >= 75
          ? 'Perlu Perhatian'
          : 'Kritis';
      return [
        idx + 1,
        row.nis,
        row.studentName,
        row.className,
        currentSubject.name,
        row.present,
        row.sick,
        row.permit,
        row.alpha,
        row.late,
        row.totalSessions,
        `${row.attendancePercent}%`,
        statusLabel,
      ]
        .map(escapeCell)
        .join(',');
    });

    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const clsSuffix = selectedClass === 'ALL' ? 'Semua_Kelas' : selectedClass.replace(/\s+/g, '_');
    link.href = url;
    link.download = `Rekap_Absensi_${currentSubject.name.replace(/\s+/g, '_')}_${clsSuffix}_${semester}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!currentSubject) {
    return (
      <div className="bg-white/92 backdrop-blur-md p-8 rounded-2xl border border-white/80 shadow-sm text-center text-slate-600 text-sm">
        Belum ada mata pelajaran yang ditugaskan pada akun Anda.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 border border-sky-200">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Rekap Absensi Siswa • {currentSubject.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Akumulasi kehadiran siswa dan matriks pertemuan · Semester {semester} {academicYear}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('summary')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                  viewMode === 'summary'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap Siswa
              </button>
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                  viewMode === 'matrix'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Matriks Tanggal
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sessions')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                  viewMode === 'sessions'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Pertemuan
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={studentRecaps.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenAttendanceTab}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              <span>Isi Absensi</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Mata Pelajaran
            </label>
            <select
              value={currentSubject.id}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              {teacher.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Filter Kelas
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Kelas ({currentSubject.classes.join(', ')})</option>
              {currentSubject.classes.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Filter Bulan
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Bulan (1 Semester)</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Cari Siswa (Nama / NIS)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama atau NIS..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Total Pertemuan</span>
            <Calendar className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpiStats.totalSessions}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {kpiStats.totalStudents} siswa terekap
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Rata-rata Kehadiran</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">{kpiStats.avgRate}%</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Hadir &amp; Terlambat / Total</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Total Sakit &amp; Izin</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpiStats.totalSickPermit}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Akumulasi S + I</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Alpha &amp; Perhatian</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-700 tabular-nums">{kpiStats.totalAlpha}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {kpiStats.lowAttendanceCount} siswa hadir &lt; 80%
          </p>
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Table2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">
                Belum Ada Rekap Absensi Tersedia
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Simpan absensi pertemuan harian di tab <strong>Absensi Siswa</strong> untuk melihat rekapitulasi kehadiran per siswa dan matriks pertemuan di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAttendanceTab}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Mulai Isi Absensi</span>
            </button>
          </div>
        ) : viewMode === 'sessions' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-bold">Tanggal</th>
                  <th className="py-3 px-4 font-bold">Pertemuan</th>
                  <th className="py-3 px-4 font-bold">Kelas</th>
                  <th className="py-3 px-4 font-bold">Topik / Materi</th>
                  <th className="py-3 px-3 font-bold text-center">Hadir</th>
                  <th className="py-3 px-3 font-bold text-center">Sakit</th>
                  <th className="py-3 px-3 font-bold text-center">Izin</th>
                  <th className="py-3 px-3 font-bold text-center">Alpha</th>
                  <th className="py-3 px-3 font-bold text-center">Terlambat</th>
                  <th className="py-3 px-4 font-bold text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSessions.map((ses) => {
                  const rate =
                    ses.totalStudents > 0
                      ? Math.round(((ses.presentCount + ses.lateCount) / ses.totalStudents) * 100)
                      : 0;
                  return (
                    <tr key={ses.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                        {ses.date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-bold text-slate-900 tabular-nums">
                          Pertemuan {ses.meetingNumber}
                        </span>
                        {ses.timeSlot && (
                          <span className="text-[11px] text-slate-500 block">{ses.timeSlot}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                          {ses.className}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                        {ses.topic || <span className="text-slate-400 italic">Tidak ada catatan materi</span>}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                        {ses.presentCount}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-sky-700 tabular-nums">
                        {ses.sickCount}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-amber-700 tabular-nums">
                        {ses.permitCount}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-rose-700 tabular-nums">
                        {ses.alphaCount}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-indigo-700 tabular-nums">
                        {ses.lateCount}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-slate-900 tabular-nums">
                        {rate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : viewMode === 'matrix' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 font-bold">No</th>
                  <th className="py-3 px-3 font-bold min-w-[170px]">Siswa</th>
                  <th className="py-3 px-3 font-bold">Kelas</th>
                  {filteredSessions.map((ses) => (
                    <th
                      key={ses.id}
                      className="py-3 px-2 font-bold text-center whitespace-nowrap tabular-nums"
                      title={`${ses.date} - Pertemuan ${ses.meetingNumber}`}
                    >
                      <div>{ses.date.slice(5)}</div>
                      <div className="text-[10px] font-medium text-slate-400">P{ses.meetingNumber}</div>
                    </th>
                  ))}
                  <th className="py-3 px-3 font-bold text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentRecaps.map((row, idx) => (
                  <tr key={row.key} className="hover:bg-slate-50/70 transition">
                    <td className="py-2.5 px-3 text-slate-500 font-semibold tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{row.studentName}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        NIS: {row.nis || '-'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                        {row.className}
                      </span>
                    </td>
                    {filteredSessions.map((ses) => {
                      const sesKey = `${ses.date}#${ses.meetingNumber}#${ses.className}`;
                      const st = row.dateStatusMap[sesKey];
                      return (
                        <td key={ses.id} className="py-2.5 px-1.5 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-bold border tabular-nums ${getShortStatusClass(
                              st
                            )}`}
                            title={st || 'Belum tercatat'}
                          >
                            {getShortStatusCode(st)}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                      {row.attendancePercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-bold">No</th>
                  <th className="py-3 px-4 font-bold">Siswa</th>
                  <th className="py-3 px-4 font-bold">Kelas</th>
                  <th className="py-3 px-3 font-bold text-center">Hadir</th>
                  <th className="py-3 px-3 font-bold text-center">Sakit</th>
                  <th className="py-3 px-3 font-bold text-center">Izin</th>
                  <th className="py-3 px-3 font-bold text-center">Alpha</th>
                  <th className="py-3 px-3 font-bold text-center">Terlambat</th>
                  <th className="py-3 px-3 font-bold text-center">Pertemuan</th>
                  <th className="py-3 px-3 font-bold text-center">% Kehadiran</th>
                  <th className="py-3 px-4 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentRecaps.map((row, idx) => {
                  const statusInfo =
                    row.attendancePercent >= 90
                      ? {
                          label: 'Baik',
                          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                        }
                      : row.attendancePercent >= 75
                      ? {
                          label: 'Perlu Perhatian',
                          cls: 'bg-amber-50 text-amber-700 border-amber-200',
                        }
                      : {
                          label: 'Kritis',
                          cls: 'bg-rose-50 text-rose-700 border-rose-200',
                        };

                  return (
                    <tr key={row.key} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 text-slate-500 font-semibold tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="font-bold text-slate-900">{row.studentName}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          NIS: {row.nis || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                          {row.className}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                        {row.present}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-sky-700 tabular-nums">
                        {row.sick}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-amber-700 tabular-nums">
                        {row.permit}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-rose-700 tabular-nums">
                        {row.alpha}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-indigo-700 tabular-nums">
                        {row.late}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800 tabular-nums">
                        {row.totalSessions}
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-slate-900 tabular-nums">
                        {row.attendancePercent}%
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${statusInfo.cls}`}
                        >
                          {statusInfo.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
