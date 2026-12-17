import React, { useEffect, useMemo, useState } from 'react';
import {
  HomeroomLog,
  HomeroomLogCategory,
  HomeroomProfile,
  HomeroomStudent,
  StudentAttitude,
  Teacher,
  getTeacherHomeroomClass,
} from '../types';
import {
  Award,
  BookOpenCheck,
  ClipboardList,
  Download,
  Loader2,
  Pencil,
  Plus,
  Save,
  Table2,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';

interface HomeroomManagementPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  students: HomeroomStudent[];
  logs: HomeroomLog[];
  profiles: HomeroomProfile[];
  onSaveStudent: (student: Omit<HomeroomStudent, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onAddLog: (log: Omit<HomeroomLog, 'createdBy'>) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onSaveProfile: (profile: Omit<HomeroomProfile, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onOpenLedgerTab?: () => void;
}

type HomeroomTab = 'grades' | 'students' | 'logs' | 'profile';

function getPredicate(score: number): { label: string; colorClass: string } {
  if (score >= 90) return { label: 'A', colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (score >= 80) return { label: 'B', colorClass: 'bg-sky-100 text-sky-800 border-sky-200' };
  if (score >= 70) return { label: 'C', colorClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: 'D', colorClass: 'bg-rose-100 text-rose-800 border-rose-200' };
}

function clampScore(raw: string): number {
  const num = Number(raw);
  if (Number.isNaN(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function clampDays(raw: string): number {
  const num = Number(raw);
  if (Number.isNaN(num)) return 0;
  return Math.min(365, Math.max(0, Math.round(num)));
}

export const HomeroomManagementPanel: React.FC<HomeroomManagementPanelProps> = ({
  teacher,
  academicYear,
  semester,
  students,
  logs,
  profiles,
  onSaveStudent,
  onDeleteStudent,
  onAddLog,
  onDeleteLog,
  onSaveProfile,
  onOpenLedgerTab,
}) => {
  const homeroomClass = getTeacherHomeroomClass(teacher);
  const [subTab, setSubTab] = useState<HomeroomTab>('grades');

  // Filter records to this teacher, class, academicYear, and semester
  const classStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          s.teacherId === teacher.id &&
          s.className === homeroomClass &&
          s.academicYear === academicYear &&
          s.semester === semester
      ),
    [students, teacher.id, homeroomClass, academicYear, semester]
  );

  const classLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          l.teacherId === teacher.id &&
          l.className === homeroomClass &&
          l.academicYear === academicYear &&
          l.semester === semester
      ),
    [logs, teacher.id, homeroomClass, academicYear, semester]
  );

  const activeProfile = useMemo(
    () =>
      profiles.find(
        (p) =>
          p.teacherId === teacher.id &&
          p.className === homeroomClass &&
          p.academicYear === academicYear &&
          p.semester === semester
      ),
    [profiles, teacher.id, homeroomClass, academicYear, semester]
  );

  // Student form state
  const [editingStudent, setEditingStudent] = useState<HomeroomStudent | null>(null);
  const [studentNis, setStudentNis] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentGender, setStudentGender] = useState<'L' | 'P'>('L');
  const [studentFormative, setStudentFormative] = useState('80');
  const [studentMidterm, setStudentMidterm] = useState('80');
  const [studentFinal, setStudentFinal] = useState('80');
  const [studentSick, setStudentSick] = useState('0');
  const [studentPermit, setStudentPermit] = useState('0');
  const [studentAlpha, setStudentAlpha] = useState('0');
  const [studentAttitude, setStudentAttitude] = useState<StudentAttitude>('Baik');
  const [studentNotes, setStudentNotes] = useState('');
  const [savingStudent, setSavingStudent] = useState(false);
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);

  // Inline grade draft edits keyed by student id
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<
      string,
      {
        formativeScore: number;
        midtermScore: number;
        finalScore: number;
        attitude: StudentAttitude;
      }
    >
  >({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);

  // Log form state
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logStudentName, setLogStudentName] = useState('Seluruh Kelas');
  const [logCategory, setLogCategory] = useState<HomeroomLogCategory>('Akademik');
  const [logDescription, setLogDescription] = useState('');
  const [logFollowUp, setLogFollowUp] = useState('');
  const [savingLog, setSavingLog] = useState(false);
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);

  // Class profile state
  const [classLeader, setClassLeader] = useState(activeProfile?.classLeader || '');
  const [viceLeader, setViceLeader] = useState(activeProfile?.viceLeader || '');
  const [secretary, setSecretary] = useState(activeProfile?.secretary || '');
  const [treasurer, setTreasurer] = useState(activeProfile?.treasurer || '');
  const [homeroomGoal, setHomeroomGoal] = useState(activeProfile?.homeroomGoal || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setClassLeader(activeProfile?.classLeader || '');
    setViceLeader(activeProfile?.viceLeader || '');
    setSecretary(activeProfile?.secretary || '');
    setTreasurer(activeProfile?.treasurer || '');
    setHomeroomGoal(activeProfile?.homeroomGoal || '');
  }, [activeProfile]);

  const resetStudentForm = () => {
    setEditingStudent(null);
    setStudentNis('');
    setStudentName('');
    setStudentGender('L');
    setStudentFormative('80');
    setStudentMidterm('80');
    setStudentFinal('80');
    setStudentSick('0');
    setStudentPermit('0');
    setStudentAlpha('0');
    setStudentAttitude('Baik');
    setStudentNotes('');
  };

  const handleEditStudent = (s: HomeroomStudent) => {
    setEditingStudent(s);
    setStudentNis(s.nis);
    setStudentName(s.name);
    setStudentGender(s.gender);
    setStudentFormative(String(s.formativeScore));
    setStudentMidterm(String(s.midtermScore));
    setStudentFinal(String(s.finalScore));
    setStudentSick(String(s.sickDays));
    setStudentPermit(String(s.permitDays));
    setStudentAlpha(String(s.alphaDays));
    setStudentAttitude(s.attitude);
    setStudentNotes(s.notes);
    setSubTab('students');
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = studentName.trim();
    if (!cleanName) return;

    const formativeScore = clampScore(studentFormative);
    const midtermScore = clampScore(studentMidterm);
    const finalScore = clampScore(studentFinal);
    const finalGrade = Math.round((formativeScore + midtermScore + finalScore) / 3);

    setSavingStudent(true);
    try {
      await onSaveStudent(
        {
          id: editingStudent?.id || `hs-${teacher.id}-${Date.now()}`,
          teacherId: teacher.id,
          teacherEmail: teacher.email,
          className: homeroomClass,
          academicYear,
          semester,
          nis: studentNis.trim().slice(0, 30),
          name: cleanName.slice(0, 150),
          gender: studentGender,
          sickDays: clampDays(studentSick),
          permitDays: clampDays(studentPermit),
          alphaDays: clampDays(studentAlpha),
          formativeScore,
          midtermScore,
          finalScore,
          finalGrade,
          attitude: studentAttitude,
          notes: studentNotes.trim().slice(0, 500),
        },
        Boolean(editingStudent)
      );
      resetStudentForm();
    } finally {
      setSavingStudent(false);
    }
  };

  const getDraft = (s: HomeroomStudent) =>
    gradeDrafts[s.id] || {
      formativeScore: s.formativeScore,
      midtermScore: s.midtermScore,
      finalScore: s.finalScore,
      attitude: s.attitude,
    };

  const handleSaveInlineGrade = async (s: HomeroomStudent) => {
    const draft = getDraft(s);
    const finalGrade = Math.round(
      (draft.formativeScore + draft.midtermScore + draft.finalScore) / 3
    );
    setSavingRowId(s.id);
    try {
      await onSaveStudent(
        {
          ...s,
          formativeScore: draft.formativeScore,
          midtermScore: draft.midtermScore,
          finalScore: draft.finalScore,
          finalGrade,
          attitude: draft.attitude,
        },
        true
      );
      setGradeDrafts((prev) => {
        const next = { ...prev };
        delete next[s.id];
        return next;
      });
    } finally {
      setSavingRowId(null);
    }
  };

  const handleAdjustAttendance = async (
    s: HomeroomStudent,
    field: 'sickDays' | 'permitDays' | 'alphaDays',
    delta: number
  ) => {
    const nextValue = Math.min(365, Math.max(0, s[field] + delta));
    if (nextValue === s[field]) return;
    setSavingRowId(s.id);
    try {
      await onSaveStudent(
        {
          ...s,
          [field]: nextValue,
        },
        true
      );
    } finally {
      setSavingRowId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      'L/P',
      'Kelas',
      'Nilai Formatif',
      'Nilai PTS',
      'Nilai SAS',
      'Nilai Akhir',
      'Predikat',
      'Sikap',
      'Sakit',
      'Izin',
      'Alpha',
      'Catatan',
    ];
    const rows = classStudents.map((s, idx) => [
      idx + 1,
      `"${(s.nis || '-').replace(/"/g, '""')}"`,
      `"${s.name.replace(/"/g, '""')}"`,
      s.gender,
      `"${s.className}"`,
      s.formativeScore,
      s.midtermScore,
      s.finalScore,
      s.finalGrade,
      getPredicate(s.finalGrade).label,
      `"${s.attitude}"`,
      s.sickDays,
      s.permitDays,
      s.alphaDays,
      `"${(s.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Rekap_Wali_Kelas_${homeroomClass.replace(/[^a-zA-Z0-9_-]/g, '_')}_${semester}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logDescription.trim()) return;
    setSavingLog(true);
    try {
      await onAddLog({
        id: `hl-${teacher.id}-${Date.now()}`,
        teacherId: teacher.id,
        teacherEmail: teacher.email,
        className: homeroomClass,
        academicYear,
        semester,
        date: logDate || new Date().toISOString().slice(0, 10),
        studentName: (logStudentName.trim() || 'Seluruh Kelas').slice(0, 150),
        category: logCategory,
        description: logDescription.trim().slice(0, 1000),
        followUp: logFollowUp.trim().slice(0, 500),
      });
      setLogDescription('');
      setLogFollowUp('');
    } finally {
      setSavingLog(false);
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanClassSlug = homeroomClass.replace(/[^a-zA-Z0-9_-]/g, '_') || 'kelas';
    const cleanYearSlug = academicYear.replace(/[^a-zA-Z0-9_-]/g, '-');
    const profileId =
      activeProfile?.id || `hp-${teacher.id}-${cleanClassSlug}-${semester}-${cleanYearSlug}`;

    setSavingProfile(true);
    try {
      await onSaveProfile(
        {
          id: profileId,
          teacherId: teacher.id,
          teacherEmail: teacher.email,
          className: homeroomClass,
          academicYear,
          semester,
          classLeader: classLeader.trim().slice(0, 120),
          viceLeader: viceLeader.trim().slice(0, 120),
          secretary: secretary.trim().slice(0, 120),
          treasurer: treasurer.trim().slice(0, 120),
          homeroomGoal: homeroomGoal.trim().slice(0, 1000),
        },
        Boolean(activeProfile)
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Summary metrics
  const totalStudents = classStudents.length;
  const avgGrade =
    totalStudents > 0
      ? Math.round(classStudents.reduce((acc, s) => acc + s.finalGrade, 0) / totalStudents)
      : 0;
  const passedCount = classStudents.filter((s) => s.finalGrade >= 75).length;
  const totalAbsences = classStudents.reduce(
    (acc, s) => acc + s.sickDays + s.permitDays + s.alphaDays,
    0
  );

  return (
    <div className="space-y-6">
      {/* Homeroom Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Siswa Kelas {homeroomClass}
          </span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{totalStudents}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {classStudents.filter((s) => s.gender === 'L').length} L •{' '}
            {classStudents.filter((s) => s.gender === 'P').length} P
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Rata-rata Nilai Kelas
          </span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{avgGrade}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {passedCount} dari {totalStudents} siswa tuntas (≥75)
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Total Ketidakhadiran
          </span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{totalAbsences}</p>
          <p className="text-xs text-slate-500 mt-0.5">Akumulasi S / I / A semester ini</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Catatan Pembinaan
          </span>
          <p className="text-2xl font-bold text-sky-600 mt-1">{classLogs.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Jurnal wali kelas tercatat</p>
        </div>
      </div>

      {/* Sub-navigation inside Kelola Kelas */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('grades')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'grades'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Rekap Nilai ({totalStudents})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('students')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'students'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Data Siswa &amp; Kehadiran</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'logs'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Catatan Pembinaan ({classLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('profile')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'profile'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>Struktur &amp; Program Kelas</span>
          </button>
        </div>

        {classStudents.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Rekap (.csv)</span>
          </button>
        )}
      </div>

      {/* Tab 1: Rekap Nilai */}
      {subTab === 'grades' && (
        <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Rekapitulasi Nilai Kelas {homeroomClass}
              </h3>
              <p className="text-xs text-slate-500">
                Ubah nilai Formatif, PTS, SAS, dan Sikap lalu klik Simpan pada baris siswa.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenLedgerTab && (
                <button
                  type="button"
                  onClick={onOpenLedgerTab}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <Table2 className="w-4 h-4" />
                  <span>Buka Leger Nilai Gabungan</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetStudentForm();
                  setSubTab('students');
                }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Siswa</span>
              </button>
            </div>
          </div>

          {classStudents.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                Belum ada data siswa di kelas {homeroomClass}
              </p>
              <p className="text-xs text-slate-500">
                Tambahkan siswa terlebih dahulu pada menu Data Siswa &amp; Kehadiran untuk mulai mengelola nilai kelas.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('students')}
                className="px-4 py-2 bg-slate-900 hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Siswa Pertama</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Siswa</th>
                    <th className="py-3 px-3 text-center">Formatif</th>
                    <th className="py-3 px-3 text-center">PTS</th>
                    <th className="py-3 px-3 text-center">SAS</th>
                    <th className="py-3 px-3 text-center">Nilai Akhir</th>
                    <th className="py-3 px-3 text-center">Predikat</th>
                    <th className="py-3 px-3">Sikap</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {classStudents.map((s) => {
                    const draft = getDraft(s);
                    const computedFinal = Math.round(
                      (draft.formativeScore + draft.midtermScore + draft.finalScore) / 3
                    );
                    const predicate = getPredicate(computedFinal);
                    const isDirty = Boolean(gradeDrafts[s.id]);
                    const isSaving = savingRowId === s.id;

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500">
                            NIS: {s.nis || '-'} • {s.gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.formativeScore}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...draft,
                                  formativeScore: clampScore(e.target.value),
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.midtermScore}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...draft,
                                  midtermScore: clampScore(e.target.value),
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.finalScore}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...draft,
                                  finalScore: clampScore(e.target.value),
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`font-bold text-sm ${
                              computedFinal >= 75 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {computedFinal}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold border ${predicate.colorClass}`}
                          >
                            {predicate.label}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={draft.attitude}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...draft,
                                  attitude: e.target.value as StudentAttitude,
                                },
                              }))
                            }
                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                          >
                            <option value="Sangat Baik">Sangat Baik</option>
                            <option value="Baik">Baik</option>
                            <option value="Cukup">Cukup</option>
                            <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isDirty ? (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSaveInlineGrade(s)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition"
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              <span>Simpan</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleEditStudent(s)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Data Siswa & Kehadiran */}
      {subTab === 'students' && (
        <div className="space-y-5">
          {/* Add / Edit Student Form */}
          <form
            onSubmit={handleStudentSubmit}
            className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  {editingStudent
                    ? `Edit Data Siswa: ${editingStudent.name}`
                    : `Tambah Siswa Kelas ${homeroomClass}`}
                </span>
              </h4>
              {editingStudent && (
                <button
                  type="button"
                  onClick={resetStudentForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  NIS / NISN
                </label>
                <input
                  type="text"
                  maxLength={30}
                  placeholder="cth: 24251001"
                  value={studentNis}
                  onChange={(e) => setStudentNis(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Nama Lengkap Siswa *
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  placeholder="cth: Muhammad Rizky Pratama"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={studentGender}
                  onChange={(e) => setStudentGender(e.target.value as 'L' | 'P')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Nilai Formatif (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={studentFormative}
                  onChange={(e) => setStudentFormative(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Nilai PTS (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={studentMidterm}
                  onChange={(e) => setStudentMidterm(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Nilai SAS (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={studentFinal}
                  onChange={(e) => setStudentFinal(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Predikat Sikap
                </label>
                <select
                  value={studentAttitude}
                  onChange={(e) => setStudentAttitude(e.target.value as StudentAttitude)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                >
                  <option value="Sangat Baik">Sangat Baik</option>
                  <option value="Baik">Baik</option>
                  <option value="Cukup">Cukup</option>
                  <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Sakit (Hari)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={studentSick}
                  onChange={(e) => setStudentSick(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Izin (Hari)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={studentPermit}
                  onChange={(e) => setStudentPermit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Alpha (Hari)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={studentAlpha}
                  onChange={(e) => setStudentAlpha(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Catatan Siswa
                </label>
                <input
                  type="text"
                  maxLength={500}
                  placeholder="Catatan singkat wali kelas..."
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {editingStudent && (
                <button
                  type="button"
                  onClick={resetStudentForm}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-semibold transition"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={savingStudent}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition"
              >
                {savingStudent ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{editingStudent ? 'Simpan Perubahan Siswa' : 'Simpan Data Siswa'}</span>
              </button>
            </div>
          </form>

          {/* Student List & Quick Attendance */}
          <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm">
                Daftar Siswa &amp; Rekap Kehadiran ({totalStudents})
              </h4>
            </div>

            {classStudents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada siswa terdaftar. Gunakan formulir di atas untuk menambahkan siswa kelas {homeroomClass}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {classStudents.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-bold text-slate-900 text-sm">{s.name}</span>
                        <span className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-mono">
                          NIS: {s.nis || '-'}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded font-semibold border border-emerald-200">
                          Nilai Akhir: {s.finalGrade} ({getPredicate(s.finalGrade).label})
                        </span>
                      </div>
                      {s.notes && (
                        <p className="text-xs text-slate-500 italic">Catatan: {s.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      {/* Quick S/I/A Controls */}
                      <div className="flex items-center gap-2 text-xs">
                        {(
                          [
                            ['sickDays', 'S', 'bg-sky-50 text-sky-700 border-sky-200'],
                            ['permitDays', 'I', 'bg-amber-50 text-amber-700 border-amber-200'],
                            ['alphaDays', 'A', 'bg-rose-50 text-rose-700 border-rose-200'],
                          ] as const
                        ).map(([field, label, badgeClass]) => (
                          <div
                            key={field}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${badgeClass}`}
                          >
                            <span className="font-bold">{label}:</span>
                            <button
                              type="button"
                              disabled={savingRowId === s.id || s[field] <= 0}
                              onClick={() => void handleAdjustAttendance(s, field, -1)}
                              className="w-4 h-4 rounded bg-white/80 hover:bg-white font-bold disabled:opacity-40"
                            >
                              -
                            </button>
                            <span className="min-w-[16px] text-center font-bold">{s[field]}</span>
                            <button
                              type="button"
                              disabled={savingRowId === s.id}
                              onClick={() => void handleAdjustAttendance(s, field, 1)}
                              className="w-4 h-4 rounded bg-white/80 hover:bg-white font-bold disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        ))}
                      </div>

                      {confirmDeleteStudentId === s.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteStudent(s.id);
                              setConfirmDeleteStudentId(null);
                            }}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(null)}
                            className="px-2.5 py-1 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditStudent(s)}
                            className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                            title="Edit Siswa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(s.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Siswa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Catatan Pembinaan */}
      {subTab === 'logs' && (
        <div className="space-y-5">
          <form
            onSubmit={handleLogSubmit}
            className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm p-5 space-y-4"
          >
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-emerald-600" />
              <span>Tambah Catatan Pembinaan / Jurnal Wali Kelas {homeroomClass}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Nama Siswa / Sasaran
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  list="homeroom-student-names"
                  placeholder="cth: Seluruh Kelas / Nama Siswa"
                  value={logStudentName}
                  onChange={(e) => setLogStudentName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
                <datalist id="homeroom-student-names">
                  <option value="Seluruh Kelas" />
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Kategori
                </label>
                <select
                  value={logCategory}
                  onChange={(e) => setLogCategory(e.target.value as HomeroomLogCategory)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                >
                  <option value="Akademik">Akademik</option>
                  <option value="Prestasi">Prestasi</option>
                  <option value="Kedisiplinan">Kedisiplinan</option>
                  <option value="Konseling">Konseling / Orang Tua</option>
                  <option value="Umum">Umum</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Uraian Kejadian / Catatan *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={1000}
                  placeholder="Tuliskan catatan pembinaan, prestasi, atau hasil pertemuan..."
                  value={logDescription}
                  onChange={(e) => setLogDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Rencana pendampingan atau komunikasi wali murid..."
                  value={logFollowUp}
                  onChange={(e) => setLogFollowUp(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLog}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition"
              >
                {savingLog ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Simpan Catatan Pembinaan</span>
              </button>
            </div>
          </form>

          <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-sm">
                Riwayat Catatan Wali Kelas ({classLogs.length})
              </h4>
            </div>
            {classLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada catatan pembinaan untuk kelas {homeroomClass}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {classLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                          {log.date}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                          {log.category}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{log.studentName}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{log.description}</p>
                      {log.followUp && (
                        <p className="text-xs text-emerald-700">
                          <strong>Tindak Lanjut:</strong> {log.followUp}
                        </p>
                      )}
                    </div>

                    {confirmDeleteLogId === log.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteLog(log.id);
                            setConfirmDeleteLogId(null);
                          }}
                          className="px-2.5 py-1 bg-rose-600 text-white text-xs font-semibold rounded-lg"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLogId(null)}
                          className="px-2.5 py-1 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLogId(log.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
                        title="Hapus catatan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Struktur & Program Kelas */}
      {subTab === 'profile' && (
        <form
          onSubmit={handleProfileSubmit}
          className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm p-6 space-y-4"
        >
          <div>
            <h4 className="font-bold text-slate-900 text-base">
              Struktur Pengurus &amp; Program Kerja Kelas {homeroomClass}
            </h4>
            <p className="text-xs text-slate-500">
              Kelola susunan pengurus kelas serta rencana kerja pembinaan semester {semester} ({academicYear}).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                Ketua Kelas
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="Nama ketua kelas..."
                value={classLeader}
                onChange={(e) => setClassLeader(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                Wakil Ketua Kelas
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="Nama wakil ketua kelas..."
                value={viceLeader}
                onChange={(e) => setViceLeader(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                Sekretaris Kelas
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="Nama sekretaris kelas..."
                value={secretary}
                onChange={(e) => setSecretary(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                Bendahara Kelas
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="Nama bendahara kelas..."
                value={treasurer}
                onChange={(e) => setTreasurer(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Program Kerja &amp; Target Wali Kelas
            </label>
            <textarea
              rows={4}
              maxLength={1000}
              placeholder="Tuliskan target pembinaan akademik, kedisiplinan, literasi, atau agenda pertemuan orang tua..."
              value={homeroomGoal}
              onChange={(e) => setHomeroomGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Simpan Struktur &amp; Program Kelas</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
