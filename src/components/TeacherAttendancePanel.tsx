import React, { useEffect, useMemo, useState } from 'react';
import {
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  Student,
  Teacher,
} from '../types';
import {
  Calendar,
  CheckCheck,
  ClipboardList,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';

interface TeacherAttendancePanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  schoolStudents: Student[];
  attendanceSessions: AttendanceSession[];
  onSaveSession: (
    session: Omit<AttendanceSession, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onOpenStudentsTab: () => void;
  onOpenRecapTab: () => void;
}

const STATUS_OPTIONS: {
  value: AttendanceStatus;
  short: string;
  activeClass: string;
  idleClass: string;
}[] = [
  {
    value: 'Hadir',
    short: 'H',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700',
  },
  {
    value: 'Sakit',
    short: 'S',
    activeClass: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-700',
  },
  {
    value: 'Izin',
    short: 'I',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700',
  },
  {
    value: 'Alpha',
    short: 'A',
    activeClass: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700',
  },
  {
    value: 'Terlambat',
    short: 'T',
    activeClass: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700',
  },
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const TeacherAttendancePanel: React.FC<TeacherAttendancePanelProps> = ({
  teacher,
  academicYear,
  semester,
  schoolStudents,
  attendanceSessions,
  onSaveSession,
  onDeleteSession,
  onOpenStudentsTab,
  onOpenRecapTab,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(teacher.subjects[0]?.id || '');
  const currentSubject = useMemo(
    () => teacher.subjects.find((s) => s.id === selectedSubjectId) || teacher.subjects[0],
    [teacher.subjects, selectedSubjectId]
  );

  const [selectedClass, setSelectedClass] = useState<string>(
    teacher.subjects[0]?.classes[0] || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso);
  const [meetingNumber, setMeetingNumber] = useState<number>(1);
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [topic, setTopic] = useState<string>('');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick manual student addition (when roster is incomplete or empty)
  const [manualName, setManualName] = useState('');
  const [manualNis, setManualNis] = useState('');
  const [showManualAdd, setShowManualAdd] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentSubject) return;
    if (!selectedClass || !currentSubject.classes.includes(selectedClass)) {
      setSelectedClass(currentSubject.classes[0] || '');
    }
  }, [currentSubject, selectedClass]);

  // All sessions for current teacher + academicYear + semester + subject + class
  const classSessions = useMemo(() => {
    if (!currentSubject || !selectedClass) return [];
    return attendanceSessions.filter(
      (s) =>
        s.teacherId === teacher.id &&
        s.subjectId === currentSubject.id &&
        s.className === selectedClass &&
        s.academicYear === academicYear &&
        s.semester === semester
    );
  }, [attendanceSessions, teacher.id, currentSubject, selectedClass, academicYear, semester]);

  // Existing session matching chosen date
  const existingSession = useMemo(() => {
    return classSessions.find((s) => s.date === selectedDate) || null;
  }, [classSessions, selectedDate]);

  // Active students in Data Siswa for selectedClass
  const rosterForClass = useMemo(() => {
    if (!selectedClass) return [];
    return schoolStudents
      .filter((st) => st.className === selectedClass && st.status === 'Aktif')
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [schoolStudents, selectedClass]);

  // Populate draft state whenever subject, class, date, or existing session changes
  useEffect(() => {
    setSaveMessage(null);
    setFormError(null);
    if (existingSession) {
      setMeetingNumber(existingSession.meetingNumber);
      setTimeSlot(existingSession.timeSlot);
      setTopic(existingSession.topic);
      setRecords(existingSession.records.map((r) => ({ ...r })));
    } else {
      const maxMeeting = classSessions.reduce(
        (max, s) => (s.meetingNumber > max ? s.meetingNumber : max),
        0
      );
      setMeetingNumber(maxMeeting + 1);
      setTimeSlot('');
      setTopic('');
      setRecords(
        rosterForClass.slice(0, 80).map((st) => ({
          studentId: st.id,
          nis: st.nis,
          studentName: st.name,
          status: 'Hadir',
          note: '',
        }))
      );
    }
  }, [existingSession, classSessions, rosterForClass]);

  const missingRosterStudents = useMemo(() => {
    if (rosterForClass.length === 0) return [];
    return rosterForClass.filter((st) => {
      const found = records.some(
        (r) =>
          r.studentId === st.id ||
          (st.nis && r.nis && st.nis.trim() === r.nis.trim()) ||
          r.studentName.trim().toLowerCase() === st.name.trim().toLowerCase()
      );
      return !found;
    });
  }, [rosterForClass, records]);

  const handleSyncNewStudents = () => {
    if (missingRosterStudents.length === 0) return;
    setRecords((prev) => {
      const additions: AttendanceRecord[] = missingRosterStudents.map((st) => ({
        studentId: st.id,
        nis: st.nis,
        studentName: st.name,
        status: 'Hadir',
        note: '',
      }));
      return [...prev, ...additions].slice(0, 80).sort((a, b) => a.studentName.localeCompare(b.studentName));
    });
  };

  const handleAddManualStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = manualName.trim();
    if (!cleanName) return;
    if (records.length >= 80) {
      setFormError('Maksimal 80 siswa per sesi absensi.');
      return;
    }
    const ts = Date.now();
    setRecords((prev) => [
      ...prev,
      {
        studentId: `manual-${ts}-${Math.random().toString(36).slice(2, 5)}`,
        nis: manualNis.trim().slice(0, 30),
        studentName: cleanName.slice(0, 150),
        status: 'Hadir',
        note: '',
      },
    ]);
    setManualName('');
    setManualNis('');
    setShowManualAdd(false);
    setFormError(null);
  };

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    setRecords((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status } : r))
    );
  };

  const handleSetNote = (studentId: string, note: string) => {
    setRecords((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, note } : r))
    );
  };

  const handleMarkAllPresent = () => {
    setRecords((prev) => prev.map((r) => ({ ...r, status: 'Hadir' })));
  };

  const summary = useMemo(() => {
    let present = 0;
    let sick = 0;
    let permit = 0;
    let alpha = 0;
    let late = 0;
    for (const r of records) {
      if (r.status === 'Hadir') present++;
      else if (r.status === 'Sakit') sick++;
      else if (r.status === 'Izin') permit++;
      else if (r.status === 'Alpha') alpha++;
      else if (r.status === 'Terlambat') late++;
    }
    return { present, sick, permit, alpha, late, total: records.length };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const handleSave = async () => {
    if (!currentSubject || !selectedClass) return;
    if (!selectedDate) {
      setFormError('Tanggal absensi wajib dipilih.');
      return;
    }
    if (records.length === 0) {
      setFormError('Belum ada siswa pada daftar hadir. Tambahkan siswa atau isi Data Siswa terlebih dahulu.');
      return;
    }

    setSaving(true);
    setFormError(null);
    setSaveMessage(null);
    try {
      const safeCls = selectedClass.replace(/[^a-zA-Z0-9_-]/g, '_');
      const id =
        existingSession?.id ||
        `att-${teacher.id}-${currentSubject.id}-${safeCls}-${selectedDate}`;
      await onSaveSession(
        {
          id,
          teacherId: teacher.id,
          teacherEmail: teacher.email.toLowerCase(),
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          className: selectedClass,
          academicYear,
          semester,
          date: selectedDate,
          meetingNumber: Math.max(1, Math.min(500, Math.round(meetingNumber || 1))),
          timeSlot: timeSlot.trim().slice(0, 60),
          topic: topic.trim().slice(0, 200),
          records: records.slice(0, 80),
          presentCount: summary.present,
          sickCount: summary.sick,
          permitCount: summary.permit,
          alphaCount: summary.alpha,
          lateCount: summary.late,
          totalStudents: summary.total,
        },
        Boolean(existingSession)
      );
      setSaveMessage(
        existingSession
          ? `Perubahan absensi tanggal ${selectedDate} berhasil disimpan.`
          : `Absensi kelas ${selectedClass} tanggal ${selectedDate} berhasil disimpan.`
      );
    } catch {
      setFormError('Gagal menyimpan data absensi. Periksa koneksi lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportSessionCsv = () => {
    if (!currentSubject || records.length === 0) return;
    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Mata Pelajaran',
      'Tanggal',
      'Pertemuan Ke',
      'Status Kehadiran',
      'Keterangan',
    ];
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = records.map((r, idx) =>
      [
        idx + 1,
        r.nis,
        r.studentName,
        selectedClass,
        currentSubject.name,
        selectedDate,
        meetingNumber,
        r.status,
        r.note,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Absensi_${currentSubject.name.replace(/\s+/g, '_')}_${selectedClass.replace(/\s+/g, '_')}_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!currentSubject) {
    return (
      <div className="bg-white/92 backdrop-blur-md p-8 rounded-2xl border border-white/80 shadow-sm text-center text-slate-600 text-sm">
        Belum ada mata pelajaran yang ditugaskan pada akun Anda. Hubungi Wakasek Kurikulum untuk menambahkan mata pelajaran.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Session Controls */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Absensi Siswa • {currentSubject.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Catat kehadiran harian siswa per pertemuan · Semester {semester} {academicYear}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRecapTab}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Lihat Rekap Absensi</span>
            </button>
            <button
              type="button"
              onClick={handleExportSessionCsv}
              disabled={records.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={records.length === 0}
              className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Hadir Semua</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || records.length === 0}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition whitespace-nowrap shrink-0"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{existingSession ? 'Perbarui Absensi' : 'Simpan Absensi'}</span>
            </button>
          </div>
        </div>

        {/* Filter & Session Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Mata Pelajaran
            </label>
            <select
              value={currentSubject.id}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
              Kelas
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              {currentSubject.classes.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Tanggal Pertemuan
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Pertemuan Ke / Jam
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={500}
                value={meetingNumber}
                onChange={(e) => setMeetingNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-center tabular-nums text-slate-800 focus:outline-none focus:border-emerald-500"
                title="Pertemuan ke-"
              />
              <input
                type="text"
                maxLength={60}
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                placeholder="Jam 1-2"
                className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Materi Ringkas (Opsional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topik pembelajaran hari ini..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Status Bar / Notifications */}
        {formError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
            {formError}
          </div>
        )}
        {saveMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
            {saveMessage}
          </div>
        )}
      </div>

      {/* Live Attendance Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-white/80 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500 block">Total Siswa</span>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">{summary.total}</p>
        </div>
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-emerald-200/80 shadow-sm">
          <span className="text-[11px] font-semibold text-emerald-700 block">Hadir (H)</span>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-0.5">{summary.present}</p>
        </div>
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-sky-200/80 shadow-sm">
          <span className="text-[11px] font-semibold text-sky-700 block">Sakit (S)</span>
          <p className="text-2xl font-bold text-sky-700 tabular-nums mt-0.5">{summary.sick}</p>
        </div>
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/80 shadow-sm">
          <span className="text-[11px] font-semibold text-amber-700 block">Izin (I)</span>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-0.5">{summary.permit}</p>
        </div>
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-rose-200/80 shadow-sm">
          <span className="text-[11px] font-semibold text-rose-700 block">Alpha (A)</span>
          <p className="text-2xl font-bold text-rose-700 tabular-nums mt-0.5">{summary.alpha}</p>
        </div>
        <div className="bg-white/92 backdrop-blur-md p-3.5 rounded-2xl border border-indigo-200/80 shadow-sm">
          <span className="text-[11px] font-semibold text-indigo-700 block">Terlambat (T)</span>
          <p className="text-2xl font-bold text-indigo-700 tabular-nums mt-0.5">{summary.late}</p>
        </div>
      </div>

      {/* Main Content Split: Attendance Table + Recent History */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Left 3 cols: Attendance Table */}
        <div className="xl:col-span-3 bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-bold text-slate-900">
                Daftar Hadir Kelas {selectedClass}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {existingSession ? 'Mode Edit Tersimpan' : 'Sesi Baru'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {missingRosterStudents.length > 0 && (
                <button
                  type="button"
                  onClick={handleSyncNewStudents}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sinkronkan +{missingRosterStudents.length} Siswa</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowManualAdd((v) => !v)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Tambah Baris Siswa</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama / NIS..."
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 w-44 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {showManualAdd && (
            <form
              onSubmit={handleAddManualStudent}
              className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-end gap-2 text-xs"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">NIS</label>
                <input
                  type="text"
                  maxLength={30}
                  value={manualNis}
                  onChange={(e) => setManualNis(e.target.value)}
                  placeholder="Opsional"
                  className="w-28 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nama Lengkap Siswa *
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Ketik nama siswa..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition"
              >
                Tambahkan
              </button>
              <button
                type="button"
                onClick={() => setShowManualAdd(false)}
                className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg font-semibold hover:bg-slate-100 transition"
              >
                Batal
              </button>
            </form>
          )}

          {records.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">
                  Belum Ada Daftar Siswa untuk Kelas {selectedClass}
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Tambahkan data siswa kelas <strong>{selectedClass}</strong> di menu <strong>Data Siswa</strong> agar daftar hadir terisi otomatis setiap pertemuan, atau tambahkan baris siswa secara manual.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenStudentsTab}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Buka Menu Data Siswa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualAdd(true)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Baris Manual</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-bold w-12">No</th>
                    <th className="py-3 px-4 font-bold">Siswa</th>
                    <th className="py-3 px-4 font-bold">Status Kehadiran</th>
                    <th className="py-3 px-4 font-bold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec, idx) => (
                    <tr key={rec.studentId} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-4 text-slate-500 font-semibold tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 min-w-[180px]">
                        <div className="font-bold text-slate-900">{rec.studentName}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          NIS: {rec.nis || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {STATUS_OPTIONS.map((opt) => {
                            const isActive = rec.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleSetStatus(rec.studentId, opt.value)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition whitespace-nowrap ${
                                  isActive ? opt.activeClass : opt.idleClass
                                }`}
                              >
                                {opt.value}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 min-w-[160px]">
                        <input
                          type="text"
                          maxLength={200}
                          value={rec.note}
                          onChange={(e) => handleSetNote(rec.studentId, e.target.value)}
                          placeholder="Catatan opsional..."
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 1 col: Recorded Sessions History */}
        <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <h4 className="font-bold text-slate-900 text-xs">
                Riwayat Pertemuan ({classSessions.length})
              </h4>
            </div>
          </div>

          {classSessions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Belum ada absensi tersimpan untuk {currentSubject.name} kelas {selectedClass}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {classSessions.map((ses) => {
                const isSelected = ses.date === selectedDate;
                return (
                  <div
                    key={ses.id}
                    className={`p-3.5 transition ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDate(ses.date)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 tabular-nums">
                          <span>{ses.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700">Pert. {ses.meetingNumber}</span>
                        </div>
                        {ses.topic && (
                          <p className="text-[11px] text-slate-600 truncate mt-0.5">
                            {ses.topic}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 tabular-nums mt-1">
                          <span className="text-emerald-700 font-semibold">H: {ses.presentCount}</span>
                          <span className="text-sky-700">S: {ses.sickCount}</span>
                          <span className="text-amber-700">I: {ses.permitCount}</span>
                          <span className="text-rose-700">A: {ses.alphaCount}</span>
                          <span className="text-indigo-700">T: {ses.lateCount}</span>
                        </div>
                      </button>

                      {confirmDeleteId === ses.id ? (
                        <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-1 rounded-lg shrink-0">
                          <button
                            type="button"
                            disabled={deletingId === ses.id}
                            onClick={async () => {
                              setDeletingId(ses.id);
                              try {
                                await onDeleteSession(ses.id);
                              } finally {
                                setDeletingId(null);
                                setConfirmDeleteId(null);
                              }
                            }}
                            className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold"
                          >
                            Ya
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-semibold"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ses.id)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition shrink-0"
                          title="Hapus sesi absensi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
