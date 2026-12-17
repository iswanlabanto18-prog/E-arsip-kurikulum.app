import React, { useEffect, useMemo, useState } from 'react';
import { Student, StudentGrade, Teacher } from '../types';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';

interface TeacherGradesPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  grades: StudentGrade[];
  schoolStudents?: Student[];
  onSaveGrade: (grade: Omit<StudentGrade, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveGrades: (grades: Omit<StudentGrade, 'createdBy'>[]) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
  onOpenStudentsTab?: () => void;
}

interface GradeDraft {
  nis: string;
  studentName: string;
  dailyScore: number;
  formativeScore: number;
  midtermScore: number;
  finalScore: number;
  kkm: number;
  notes: string;
}

function clampScore(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (Number.isNaN(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function computeFinalGrade(d: {
  dailyScore: number;
  formativeScore: number;
  midtermScore: number;
  finalScore: number;
}): number {
  return Math.round((d.dailyScore + d.formativeScore + d.midtermScore + d.finalScore) / 4);
}

function getPredicate(score: number): { label: string; badgeClass: string } {
  if (score >= 90) return { label: 'A', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (score >= 80) return { label: 'B', badgeClass: 'bg-sky-100 text-sky-800 border-sky-200' };
  if (score >= 70) return { label: 'C', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: 'D', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' };
}

export const TeacherGradesPanel: React.FC<TeacherGradesPanelProps> = ({
  teacher,
  academicYear,
  semester,
  grades,
  schoolStudents = [],
  onSaveGrade,
  onBulkSaveGrades,
  onDeleteGrade,
  onOpenStudentsTab,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(teacher.subjects[0]?.id || '');
  const currentSubject = useMemo(
    () => teacher.subjects.find((s) => s.id === selectedSubjectId) || teacher.subjects[0],
    [teacher.subjects, selectedSubjectId]
  );

  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'TUNTAS' | 'REMEDIAL'>('ALL');
  const [defaultKkm, setDefaultKkm] = useState<number>(75);

  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Add / Edit Student Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<StudentGrade | null>(null);
  const [formNis, setFormNis] = useState('');
  const [formName, setFormName] = useState('');
  const [formClass, setFormClass] = useState('');
  const [formDaily, setFormDaily] = useState('0');
  const [formFormative, setFormFormative] = useState('0');
  const [formMidterm, setFormMidterm] = useState('0');
  const [formFinal, setFormFinal] = useState('0');
  const [formKkm, setFormKkm] = useState('75');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submittingForm, setSubmittingForm] = useState(false);

  // Bulk Import Modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkClass, setBulkClass] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [submittingBulk, setSubmittingBulk] = useState(false);

  useEffect(() => {
    if (!currentSubject) return;
    if (selectedClass !== 'ALL' && !currentSubject.classes.includes(selectedClass)) {
      setSelectedClass('ALL');
    }
  }, [currentSubject, selectedClass]);

  const subjectGrades = useMemo(() => {
    if (!currentSubject) return [];
    return grades.filter(
      (g) =>
        g.teacherId === teacher.id &&
        g.subjectId === currentSubject.id &&
        g.academicYear === academicYear &&
        g.semester === semester
    );
  }, [grades, teacher.id, currentSubject, academicYear, semester]);

  const [syncingRoster, setSyncingRoster] = useState(false);

  const syncableRosterStudents = useMemo(() => {
    if (!currentSubject || schoolStudents.length === 0) return [];
    const targetClasses =
      selectedClass === 'ALL' ? currentSubject.classes : [selectedClass];
    return schoolStudents.filter((st) => {
      if (st.status !== 'Aktif') return false;
      if (!targetClasses.includes(st.className)) return false;
      const exists = subjectGrades.some((g) => {
        if (g.className !== st.className) return false;
        if (st.nis && g.nis && st.nis.trim() === g.nis.trim()) return true;
        return g.studentName.trim().toLowerCase() === st.name.trim().toLowerCase();
      });
      return !exists;
    });
  }, [schoolStudents, currentSubject, selectedClass, subjectGrades]);

  const handleSyncFromRoster = async () => {
    if (!currentSubject || syncableRosterStudents.length === 0) return;
    setSyncingRoster(true);
    try {
      const baseTs = Date.now();
      const payload: Omit<StudentGrade, 'createdBy'>[] = syncableRosterStudents.map(
        (st, idx) => ({
          id: `sg-${teacher.id}-${currentSubject.id}-${baseTs}-${idx}`,
          teacherId: teacher.id,
          teacherEmail: teacher.email.toLowerCase(),
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          className: st.className,
          academicYear,
          semester,
          nis: st.nis,
          studentName: st.name,
          dailyScore: 0,
          formativeScore: 0,
          midtermScore: 0,
          finalScore: 0,
          finalGrade: 0,
          kkm: defaultKkm,
          notes: '',
        })
      );
      await onBulkSaveGrades(payload);
    } finally {
      setSyncingRoster(false);
    }
  };

  const filteredGrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjectGrades.filter((g) => {
      if (selectedClass !== 'ALL' && g.className !== selectedClass) return false;
      const draft = drafts[g.id];
      const activeKkm = draft ? draft.kkm : g.kkm;
      const activeFinal = draft ? computeFinalGrade(draft) : g.finalGrade;
      const isTuntas = activeFinal >= activeKkm;
      if (statusFilter === 'TUNTAS' && !isTuntas) return false;
      if (statusFilter === 'REMEDIAL' && isTuntas) return false;
      if (q) {
        const hay = `${g.studentName} ${g.nis} ${g.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subjectGrades, selectedClass, statusFilter, searchQuery, drafts]);

  const stats = useMemo(() => {
    const list = filteredGrades;
    if (list.length === 0) {
      return { total: 0, avg: 0, passed: 0, passRate: 0, highest: 0, lowest: 0 };
    }
    let sum = 0;
    let passed = 0;
    let highest = 0;
    let lowest = 100;
    for (const g of list) {
      const d = drafts[g.id];
      const score = d ? computeFinalGrade(d) : g.finalGrade;
      const kkm = d ? d.kkm : g.kkm;
      sum += score;
      if (score >= kkm) passed++;
      if (score > highest) highest = score;
      if (score < lowest) lowest = score;
    }
    return {
      total: list.length,
      avg: Math.round(sum / list.length),
      passed,
      passRate: Math.round((passed / list.length) * 100),
      highest,
      lowest,
    };
  }, [filteredGrades, drafts]);

  const dirtyIds = useMemo(
    () =>
      Object.keys(drafts).filter((id) => {
        const orig = subjectGrades.find((g) => g.id === id);
        if (!orig) return false;
        const d = drafts[id];
        return (
          d.nis !== orig.nis ||
          d.studentName !== orig.studentName ||
          d.dailyScore !== orig.dailyScore ||
          d.formativeScore !== orig.formativeScore ||
          d.midtermScore !== orig.midtermScore ||
          d.finalScore !== orig.finalScore ||
          d.kkm !== orig.kkm ||
          d.notes !== orig.notes
        );
      }),
    [drafts, subjectGrades]
  );

  const getDraftFor = (g: StudentGrade): GradeDraft => {
    return (
      drafts[g.id] || {
        nis: g.nis,
        studentName: g.studentName,
        dailyScore: g.dailyScore,
        formativeScore: g.formativeScore,
        midtermScore: g.midtermScore,
        finalScore: g.finalScore,
        kkm: g.kkm,
        notes: g.notes,
      }
    );
  };

  const updateDraftField = (
    g: StudentGrade,
    field: keyof GradeDraft,
    value: string | number
  ) => {
    const base = getDraftFor(g);
    setDrafts((prev) => ({
      ...prev,
      [g.id]: {
        ...base,
        [field]: value,
      },
    }));
  };

  const handleSaveRow = async (g: StudentGrade) => {
    const d = getDraftFor(g);
    const finalGrade = computeFinalGrade(d);
    setSavingId(g.id);
    try {
      await onSaveGrade(
        {
          id: g.id,
          teacherId: g.teacherId,
          teacherEmail: g.teacherEmail,
          subjectId: g.subjectId,
          subjectName: g.subjectName,
          className: g.className,
          academicYear: g.academicYear,
          semester: g.semester,
          nis: d.nis.trim(),
          studentName: d.studentName.trim() || g.studentName,
          dailyScore: d.dailyScore,
          formativeScore: d.formativeScore,
          midtermScore: d.midtermScore,
          finalScore: d.finalScore,
          finalGrade,
          kkm: d.kkm,
          notes: d.notes.trim(),
        },
        true
      );
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[g.id];
        return next;
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAllDirty = async () => {
    if (dirtyIds.length === 0) return;
    setSavingAll(true);
    try {
      for (const id of dirtyIds) {
        const orig = subjectGrades.find((g) => g.id === id);
        if (orig) {
          await handleSaveRow(orig);
        }
      }
    } finally {
      setSavingAll(false);
    }
  };

  const openAddModal = () => {
    setEditingGrade(null);
    setFormNis('');
    setFormName('');
    setFormClass(
      selectedClass !== 'ALL'
        ? selectedClass
        : currentSubject?.classes[0] || '-'
    );
    setFormDaily('0');
    setFormFormative('0');
    setFormMidterm('0');
    setFormFinal('0');
    setFormKkm(String(defaultKkm));
    setFormNotes('');
    setFormError('');
    setFormModalOpen(true);
  };

  const openEditModal = (g: StudentGrade) => {
    const d = getDraftFor(g);
    setEditingGrade(g);
    setFormNis(d.nis);
    setFormName(d.studentName);
    setFormClass(g.className);
    setFormDaily(String(d.dailyScore));
    setFormFormative(String(d.formativeScore));
    setFormMidterm(String(d.midtermScore));
    setFormFinal(String(d.finalScore));
    setFormKkm(String(d.kkm));
    setFormNotes(d.notes);
    setFormError('');
    setFormModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject) return;
    const cleanName = formName.trim();
    if (!cleanName) {
      setFormError('Nama lengkap siswa wajib diisi.');
      return;
    }
    const cleanClass = formClass.trim() || currentSubject.classes[0] || '-';
    const dailyScore = clampScore(formDaily);
    const formativeScore = clampScore(formFormative);
    const midtermScore = clampScore(formMidterm);
    const finalScore = clampScore(formFinal);
    const kkm = clampScore(formKkm);
    const finalGrade = computeFinalGrade({
      dailyScore,
      formativeScore,
      midtermScore,
      finalScore,
    });

    setSubmittingForm(true);
    setFormError('');
    try {
      const id =
        editingGrade?.id ||
        `sg-${teacher.id}-${currentSubject.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await onSaveGrade(
        {
          id,
          teacherId: teacher.id,
          teacherEmail: teacher.email.toLowerCase(),
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          className: editingGrade ? editingGrade.className : cleanClass,
          academicYear,
          semester,
          nis: formNis.trim().slice(0, 30),
          studentName: cleanName.slice(0, 150),
          dailyScore,
          formativeScore,
          midtermScore,
          finalScore,
          finalGrade,
          kkm,
          notes: formNotes.trim().slice(0, 500),
        },
        Boolean(editingGrade)
      );
      if (editingGrade) {
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[editingGrade.id];
          return next;
        });
      }
      setFormModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan data nilai siswa. Periksa koneksi lalu coba lagi.');
    } finally {
      setSubmittingForm(false);
    }
  };

  const openBulkModal = () => {
    setBulkClass(
      selectedClass !== 'ALL'
        ? selectedClass
        : currentSubject?.classes[0] || '-'
    );
    setBulkText('');
    setBulkError('');
    setBulkModalOpen(true);
  };

  const parsedBulkPreview = useMemo(() => {
    return bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
        const parts = line.split(sep).map((p) => p.trim());
        if (parts.length === 1) {
          return { nis: '', studentName: parts[0], daily: 0, formative: 0, midterm: 0, final: 0 };
        }
        // If first column looks like numeric/NIS and second column is name
        const firstIsNis = /^[0-9.\-]+$/.test(parts[0]);
        if (firstIsNis) {
          return {
            nis: parts[0].slice(0, 30),
            studentName: (parts[1] || 'Siswa').slice(0, 150),
            daily: clampScore(parts[2] ?? 0),
            formative: clampScore(parts[3] ?? 0),
            midterm: clampScore(parts[4] ?? 0),
            final: clampScore(parts[5] ?? 0),
          };
        }
        return {
          nis: '',
          studentName: parts[0].slice(0, 150),
          daily: clampScore(parts[1] ?? 0),
          formative: clampScore(parts[2] ?? 0),
          midterm: clampScore(parts[3] ?? 0),
          final: clampScore(parts[4] ?? 0),
        };
      })
      .filter((r) => Boolean(r.studentName));
  }, [bulkText]);

  const handleSubmitBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject) return;
    if (parsedBulkPreview.length === 0) {
      setBulkError('Masukkan minimal 1 nama siswa terlebih dahulu.');
      return;
    }
    const targetClass = bulkClass.trim() || currentSubject.classes[0] || '-';
    const baseTs = Date.now();
    const payload: Omit<StudentGrade, 'createdBy'>[] = parsedBulkPreview.map((item, idx) => {
      const finalGrade = computeFinalGrade({
        dailyScore: item.daily,
        formativeScore: item.formative,
        midtermScore: item.midterm,
        finalScore: item.final,
      });
      return {
        id: `sg-${teacher.id}-${currentSubject.id}-${baseTs}-${idx}`,
        teacherId: teacher.id,
        teacherEmail: teacher.email.toLowerCase(),
        subjectId: currentSubject.id,
        subjectName: currentSubject.name,
        className: targetClass,
        academicYear,
        semester,
        nis: item.nis,
        studentName: item.studentName,
        dailyScore: item.daily,
        formativeScore: item.formative,
        midtermScore: item.midterm,
        finalScore: item.final,
        finalGrade,
        kkm: defaultKkm,
        notes: '',
      };
    });

    setSubmittingBulk(true);
    setBulkError('');
    try {
      await onBulkSaveGrades(payload);
      setBulkModalOpen(false);
    } catch {
      setBulkError('Gagal mengimpor data nilai siswa.');
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleExportCsv = () => {
    if (!currentSubject) return;
    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      'Mata Pelajaran',
      'Kelas',
      'Tahun Ajaran',
      'Semester',
      'Nilai Tugas/Harian',
      'Nilai UH / Formatif',
      'Nilai PTS/STS',
      'Nilai PAS/SAS',
      'Nilai Akhir',
      'Predikat',
      'KKTP',
      'Status Ketuntasan',
      'Catatan',
    ];
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filteredGrades.map((g, idx) => {
      const d = getDraftFor(g);
      const finalGrade = computeFinalGrade(d);
      const pred = getPredicate(finalGrade).label;
      const status = finalGrade >= d.kkm ? 'Tuntas' : 'Perlu Remedial';
      return [
        idx + 1,
        d.nis,
        d.studentName,
        g.subjectName,
        g.className,
        g.academicYear,
        g.semester,
        d.dailyScore,
        d.formativeScore,
        d.midtermScore,
        d.finalScore,
        finalGrade,
        pred,
        d.kkm,
        status,
        d.notes,
      ]
        .map(escapeCell)
        .join(',');
    });
    const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const clsSuffix = selectedClass === 'ALL' ? 'Semua_Kelas' : selectedClass.replace(/\s+/g, '_');
    link.href = url;
    link.download = `Data_Nilai_${currentSubject.name.replace(/\s+/g, '_')}_${clsSuffix}_${semester}.csv`;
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
      {/* Subject, Class & KKTP Filter Header */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Data Nilai Siswa • {currentSubject.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola nilai Tugas, UH / Formatif, PTS/STS, dan PAS/SAS untuk semester {semester} {academicYear}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncableRosterStudents.length > 0 && (
              <button
                type="button"
                disabled={syncingRoster}
                onClick={() => void handleSyncFromRoster()}
                className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                title="Ambil siswa kelas ini dari fitur Data Siswa"
              >
                {syncingRoster ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Ambil dari Data Siswa ({syncableRosterStudents.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={openBulkModal}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor Daftar Siswa</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredGrades.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Nilai Siswa</span>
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
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              {teacher.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.classes.join(', ')})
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
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
              Cari Siswa (Nama / NIS)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama atau NIS..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'TUNTAS' | 'REMEDIAL')}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              >
                <option value="ALL">Semua</option>
                <option value="TUNTAS">Tuntas</option>
                <option value="REMEDIAL">Remedial</option>
              </select>
            </div>
            <div className="w-24">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                KKTP Default
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={defaultKkm}
                onChange={(e) => setDefaultKkm(clampScore(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-center text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Siswa Dinilai</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {selectedClass === 'ALL' ? 'Semua kelas diampu' : `Kelas ${selectedClass}`}
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Rata-rata Nilai</span>
            <BookOpen className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{stats.avg}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Skala 0 – 100</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Ketuntasan KKTP</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">{stats.passRate}%</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.passed} dari {stats.total} siswa tuntas
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Rentang Nilai</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {stats.total > 0 ? `${stats.lowest} – ${stats.highest}` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Terendah – Tertinggi</p>
        </div>
      </div>

      {/* Unsaved Changes Bar */}
      {dirtyIds.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-amber-900">
            Ada {dirtyIds.length} baris nilai yang diubah dan belum disimpan ke database.
          </span>
          <button
            type="button"
            disabled={savingAll}
            onClick={() => void handleSaveAllDirty()}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            {savingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Simpan Semua Perubahan</span>
          </button>
        </div>
      )}

      {/* Grades Table */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
        {filteredGrades.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">
                Belum Ada Data Nilai Siswa
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Tambahkan nilai siswa satu per satu atau gunakan tombol <strong>Impor Daftar Siswa</strong> untuk memasukkan daftar siswa kelas dengan cepat.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {onOpenStudentsTab && (
                <button
                  type="button"
                  onClick={onOpenStudentsTab}
                  className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Kelola Data Siswa</span>
                </button>
              )}
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Nilai Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 font-bold">No</th>
                  <th className="py-3 px-3 font-bold">Siswa</th>
                  <th className="py-3 px-3 font-bold">Kelas</th>
                  <th className="py-3 px-2 font-bold text-center">Tugas</th>
                  <th className="py-3 px-2 font-bold text-center">UH / Formatif</th>
                  <th className="py-3 px-2 font-bold text-center">PTS/STS</th>
                  <th className="py-3 px-2 font-bold text-center">PAS/SAS</th>
                  <th className="py-3 px-2 font-bold text-center">KKTP</th>
                  <th className="py-3 px-3 font-bold text-center">Nilai Akhir</th>
                  <th className="py-3 px-3 font-bold text-center">Status</th>
                  <th className="py-3 px-3 font-bold">Catatan</th>
                  <th className="py-3 px-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrades.map((g, index) => {
                  const d = getDraftFor(g);
                  const finalGrade = computeFinalGrade(d);
                  const pred = getPredicate(finalGrade);
                  const isTuntas = finalGrade >= d.kkm;
                  const isDirty = dirtyIds.includes(g.id);

                  return (
                    <tr
                      key={g.id}
                      className={`hover:bg-slate-50/70 transition ${isDirty ? 'bg-amber-50/40' : ''}`}
                    >
                      <td className="py-2.5 px-3 text-slate-500 font-semibold">{index + 1}</td>
                      <td className="py-2.5 px-3 min-w-[160px]">
                        <div className="font-bold text-slate-900">{d.studentName}</div>
                        <div className="text-[11px] text-slate-400">
                          NIS: {d.nis || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                          {g.className}
                        </span>
                      </td>
                      <td className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.dailyScore}
                          onChange={(e) => updateDraftField(g, 'dailyScore', clampScore(e.target.value))}
                          className="w-14 px-1.5 py-1 bg-white border border-slate-200 rounded-lg text-center font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.formativeScore}
                          onChange={(e) => updateDraftField(g, 'formativeScore', clampScore(e.target.value))}
                          className="w-14 px-1.5 py-1 bg-white border border-slate-200 rounded-lg text-center font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.midtermScore}
                          onChange={(e) => updateDraftField(g, 'midtermScore', clampScore(e.target.value))}
                          className="w-14 px-1.5 py-1 bg-white border border-slate-200 rounded-lg text-center font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.finalScore}
                          onChange={(e) => updateDraftField(g, 'finalScore', clampScore(e.target.value))}
                          className="w-14 px-1.5 py-1 bg-white border border-slate-200 rounded-lg text-center font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.kkm}
                          onChange={(e) => updateDraftField(g, 'kkm', clampScore(e.target.value))}
                          className="w-14 px-1.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-center font-semibold text-slate-600 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-extrabold text-sm text-slate-900">{finalGrade}</span>
                          <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold border ${pred.badgeClass}`}>
                            {pred.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                            isTuntas
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isTuntas ? 'Tuntas' : 'Remedial'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 min-w-[140px]">
                        <input
                          type="text"
                          value={d.notes}
                          maxLength={500}
                          placeholder="Catatan capaian..."
                          onChange={(e) => updateDraftField(g, 'notes', e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isDirty && (
                            <button
                              type="button"
                              disabled={savingId === g.id}
                              onClick={() => void handleSaveRow(g)}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition"
                              title="Simpan perubahan nilai"
                            >
                              {savingId === g.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Save className="w-3 h-3" />
                              )}
                              <span>Simpan</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(g)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                            title="Edit identitas & nilai siswa"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === g.id ? (
                            <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-1 rounded-lg">
                              <button
                                type="button"
                                disabled={deletingId === g.id}
                                onClick={async () => {
                                  setDeletingId(g.id);
                                  try {
                                    await onDeleteGrade(g.id);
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
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(g.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                              title="Hapus data nilai siswa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Nilai Siswa */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">
                  {editingGrade ? 'Edit Data Nilai Siswa' : 'Tambah Nilai Siswa'}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  {currentSubject.name} • Semester {semester} {academicYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">NIS / NISN</label>
                  <input
                    type="text"
                    maxLength={30}
                    value={formNis}
                    onChange={(e) => setFormNis(e.target.value)}
                    placeholder="Contoh: 2024001"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kelas *</label>
                  <select
                    value={formClass}
                    disabled={Boolean(editingGrade)}
                    onChange={(e) => setFormClass(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold disabled:opacity-60 focus:outline-none focus:border-emerald-500"
                  >
                    {currentSubject.classes.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Lengkap Siswa *</label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Nama lengkap siswa"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tugas</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formDaily}
                    onChange={(e) => setFormDaily(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">UH / Formatif</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formFormative}
                    onChange={(e) => setFormFormative(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PTS/STS</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formMidterm}
                    onChange={(e) => setFormMidterm(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PAS/SAS</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formFinal}
                    onChange={(e) => setFormFinal(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">KKTP</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formKkm}
                    onChange={(e) => setFormKkm(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                <span className="font-semibold text-emerald-900">Perkiraan Nilai Akhir (Rata-rata):</span>
                <span className="text-base font-extrabold text-emerald-700">
                  {computeFinalGrade({
                    dailyScore: clampScore(formDaily),
                    formativeScore: clampScore(formFormative),
                    midtermScore: clampScore(formMidterm),
                    finalScore: clampScore(formFinal),
                  })}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Catatan Capaian Kompetensi</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Contoh: Sangat baik memahami materi aljabar, perlu latihan soal cerita."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {submittingForm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingGrade ? 'Simpan Perubahan' : 'Simpan Nilai'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor Daftar Siswa */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">Impor Daftar Siswa &amp; Nilai</h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  {currentSubject.name} • Semester {semester} {academicYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBulk} className="p-6 space-y-4 text-xs">
              {bulkError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {bulkError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kelas Tujuan</label>
                <select
                  value={bulkClass}
                  onChange={(e) => setBulkClass(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-emerald-500"
                >
                  {currentSubject.classes.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Tempel Daftar Siswa (1 siswa per baris)
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Format yang didukung: <code>Nama Siswa</code> atau <code>NIS, Nama Siswa</code> atau{' '}
                  <code>NIS, Nama, Tugas, UH/Formatif, PTS, PAS</code>
                </p>
                <textarea
                  rows={7}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Contoh:\n2024001, Aulia Rahman, 85, 88, 84, 90\n2024002,Bagas Pratama,80,82,78,85\nCitra Lestari`}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <span className="text-slate-600 font-medium">Terdeteksi siap diimpor:</span>
                <span className="font-bold text-emerald-700">{parsedBulkPreview.length} siswa</span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingBulk || parsedBulkPreview.length === 0}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {submittingBulk && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Impor {parsedBulkPreview.length} Siswa</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
