import React, { useEffect, useMemo, useState } from 'react';
import {
  GuruWaliAspect,
  GuruWaliAssignment,
  GuruWaliProgressStatus,
  GuruWaliRecord,
  Student,
  Teacher,
  getTeacherHomeroomClass,
  isHomeroomTeacher,
} from '../types';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  HeartHandshake,
  Loader2,
  MessageSquare,
  Pencil,
  PhoneCall,
  Plus,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface TeacherGuruWaliPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  schoolStudents: Student[];
  assignments: GuruWaliAssignment[];
  records: GuruWaliRecord[];
  onSaveAssignment: (
    assignment: Omit<GuruWaliAssignment, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onSaveRecord: (
    record: Omit<GuruWaliRecord, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

const ASPECT_OPTIONS: GuruWaliAspect[] = [
  'Akademik',
  'Karakter & Sikap',
  'Kedisiplinan',
  'Minat & Bakat',
  'Konseling & Sosial',
  'Komunikasi Orang Tua',
];

const STATUS_OPTIONS: GuruWaliProgressStatus[] = [
  'Baik / Berkembang',
  'Perlu Pendampingan',
  'Prioritas Tindak Lanjut',
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getStatusBadgeClass(status: GuruWaliProgressStatus): string {
  if (status === 'Baik / Berkembang') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'Perlu Pendampingan') {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export const TeacherGuruWaliPanel: React.FC<TeacherGuruWaliPanelProps> = ({
  teacher,
  academicYear,
  semester,
  schoolStudents,
  assignments,
  records,
  onSaveAssignment,
  onSaveRecord,
  onDeleteRecord,
}) => {
  const teacherEmailLower = teacher.email.toLowerCase();
  const hasHomeroom = isHomeroomTeacher(teacher);
  const homeroomClass = hasHomeroom ? getTeacherHomeroomClass(teacher) : '';

  const [viewMode, setViewMode] = useState<'mentees' | 'logs'>('mentees');
  const [searchQuery, setSearchQuery] = useState('');
  const [aspectFilter, setAspectFilter] = useState<'ALL' | GuruWaliAspect>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | GuruWaliProgressStatus>('ALL');

  // Active assignment for this teacher + academicYear + semester
  const activeAssignment = useMemo(
    () =>
      assignments.find(
        (a) =>
          (a.teacherId === teacher.id || a.teacherEmail.toLowerCase() === teacherEmailLower) &&
          a.academicYear === academicYear &&
          a.semester === semester
      ) || null,
    [assignments, teacher.id, teacherEmailLower, academicYear, semester]
  );

  // Records for this teacher + academicYear + semester
  const periodRecords = useMemo(
    () =>
      records.filter(
        (r) =>
          (r.teacherId === teacher.id || r.teacherEmail.toLowerCase() === teacherEmailLower) &&
          r.academicYear === academicYear &&
          r.semester === semester
      ),
    [records, teacher.id, teacherEmailLower, academicYear, semester]
  );

  // Active school students (Admin-managed)
  const activeSchoolStudents = useMemo(
    () =>
      schoolStudents
        .filter((st) => st.status === 'Aktif')
        .sort((a, b) => {
          const c = a.className.localeCompare(b.className);
          if (c !== 0) return c;
          return a.name.localeCompare(b.name);
        }),
    [schoolStudents]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    activeSchoolStudents.forEach((s) => {
      if (s.className && s.className !== '-') set.add(s.className);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeSchoolStudents]);

  // Assigned mentees resolved from activeSchoolStudents
  const assignedMentees = useMemo(() => {
    const ids = activeAssignment?.studentIds || [];
    if (ids.length === 0) return [];
    const byId = new Map<string, Student>();
    schoolStudents.forEach((s) => byId.set(s.id, s));
    return ids
      .map((id) => byId.get(id))
      .filter((s): s is Student => Boolean(s))
      .sort((a, b) => {
        const c = a.className.localeCompare(b.className);
        if (c !== 0) return c;
        return a.name.localeCompare(b.name);
      });
  }, [activeAssignment, schoolStudents]);

  // Homeroom class students available for 1-click load
  const homeroomStudentsInRoster = useMemo(() => {
    if (!homeroomClass) return [];
    return activeSchoolStudents.filter((s) => s.className === homeroomClass);
  }, [activeSchoolStudents, homeroomClass]);

  // Program / focus notes state
  const [programNotes, setProgramNotes] = useState(activeAssignment?.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setProgramNotes(activeAssignment?.notes || '');
  }, [activeAssignment]);

  const assignmentDocId = useMemo(() => {
    const safeYear = academicYear.replace(/[^a-zA-Z0-9_-]/g, '-');
    return activeAssignment?.id || `gwa-${teacher.id}-${safeYear}-${semester}`;
  }, [activeAssignment, teacher.id, academicYear, semester]);

  const handleSaveProgramNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotes(true);
    try {
      await onSaveAssignment(
        {
          id: assignmentDocId,
          teacherId: teacher.id,
          teacherEmail: teacherEmailLower,
          academicYear,
          semester,
          studentIds: activeAssignment?.studentIds || [],
          notes: programNotes.trim().slice(0, 500),
        },
        Boolean(activeAssignment)
      );
    } finally {
      setSavingNotes(false);
    }
  };

  // Mentee Selector Modal state
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorClass, setSelectorClass] = useState<string>('ALL');
  const [selectorSearch, setSelectorSearch] = useState('');
  const [selectedIdsDraft, setSelectedIdsDraft] = useState<string[]>([]);
  const [savingSelection, setSavingSelection] = useState(false);
  const [selectorError, setSelectorError] = useState('');

  const openSelectorModal = () => {
    setSelectedIdsDraft(activeAssignment?.studentIds || []);
    setSelectorClass(homeroomClass && availableClasses.includes(homeroomClass) ? homeroomClass : 'ALL');
    setSelectorSearch('');
    setSelectorError('');
    setSelectorOpen(true);
  };

  const filteredRosterForSelector = useMemo(() => {
    const q = selectorSearch.trim().toLowerCase();
    return activeSchoolStudents.filter((st) => {
      if (selectorClass !== 'ALL' && st.className !== selectorClass) return false;
      if (q) {
        const hay = `${st.name} ${st.nis} ${st.nisn} ${st.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeSchoolStudents, selectorClass, selectorSearch]);

  const toggleDraftStudent = (id: string) => {
    setSelectorError('');
    setSelectedIdsDraft((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 60) {
        setSelectorError('Maksimal 60 siswa dampingan per Guru Wali dalam satu semester.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectorError('');
    const next = [...selectedIdsDraft];
    for (const st of filteredRosterForSelector) {
      if (!next.includes(st.id)) {
        if (next.length >= 60) {
          setSelectorError('Sebagian siswa tidak ditambahkan karena batas maksimal 60 siswa dampingan.');
          break;
        }
        next.push(st.id);
      }
    }
    setSelectedIdsDraft(next);
  };

  const handleSaveSelectedMentees = async () => {
    setSavingSelection(true);
    setSelectorError('');
    try {
      await onSaveAssignment(
        {
          id: assignmentDocId,
          teacherId: teacher.id,
          teacherEmail: teacherEmailLower,
          academicYear,
          semester,
          studentIds: selectedIdsDraft.slice(0, 60),
          notes: programNotes.trim().slice(0, 500),
        },
        Boolean(activeAssignment)
      );
      setSelectorOpen(false);
    } catch {
      setSelectorError('Gagal menyimpan daftar siswa dampingan. Silakan coba lagi.');
    } finally {
      setSavingSelection(false);
    }
  };

  const handleQuickAssignHomeroom = async () => {
    if (homeroomStudentsInRoster.length === 0) return;
    setSavingSelection(true);
    try {
      const merged = Array.from(
        new Set([
          ...(activeAssignment?.studentIds || []),
          ...homeroomStudentsInRoster.map((s) => s.id),
        ])
      ).slice(0, 60);
      await onSaveAssignment(
        {
          id: assignmentDocId,
          teacherId: teacher.id,
          teacherEmail: teacherEmailLower,
          academicYear,
          semester,
          studentIds: merged,
          notes: programNotes.trim().slice(0, 500),
        },
        Boolean(activeAssignment)
      );
    } finally {
      setSavingSelection(false);
    }
  };

  // Record Form Modal State
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GuruWaliRecord | null>(null);
  const [useManualStudent, setUseManualStudent] = useState(false);
  const [formStudentId, setFormStudentId] = useState('');
  const [formManualNis, setFormManualNis] = useState('');
  const [formManualName, setFormManualName] = useState('');
  const [formManualClass, setFormManualClass] = useState('');
  const [formDate, setFormDate] = useState(getTodayIso);
  const [formAspect, setFormAspect] = useState<GuruWaliAspect>('Akademik');
  const [formStatus, setFormStatus] = useState<GuruWaliProgressStatus>('Baik / Berkembang');
  const [formTopic, setFormTopic] = useState('');
  const [formFollowUp, setFormFollowUp] = useState('');
  const [formParentContacted, setFormParentContacted] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittingRecord, setSubmittingRecord] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const studentPickerOptions = useMemo(() => {
    if (assignedMentees.length > 0) {
      const assignedIds = new Set(assignedMentees.map((s) => s.id));
      const others = activeSchoolStudents.filter((s) => !assignedIds.has(s.id));
      return [...assignedMentees, ...others];
    }
    return activeSchoolStudents;
  }, [assignedMentees, activeSchoolStudents]);

  const openAddRecordModal = (prefillStudent?: Student) => {
    setEditingRecord(null);
    const defaultStudent = prefillStudent || studentPickerOptions[0] || null;
    if (defaultStudent) {
      setUseManualStudent(false);
      setFormStudentId(defaultStudent.id);
      setFormManualNis('');
      setFormManualName('');
      setFormManualClass('');
    } else {
      setUseManualStudent(true);
      setFormStudentId('manual');
      setFormManualNis('');
      setFormManualName('');
      setFormManualClass(homeroomClass || teacher.subjects[0]?.classes[0] || '');
    }
    setFormDate(getTodayIso());
    setFormAspect('Akademik');
    setFormStatus('Baik / Berkembang');
    setFormTopic('');
    setFormFollowUp('');
    setFormParentContacted(false);
    setFormError('');
    setRecordModalOpen(true);
  };

  const openEditRecordModal = (rec: GuruWaliRecord) => {
    setEditingRecord(rec);
    const matchedStudent = activeSchoolStudents.find((s) => s.id === rec.studentId);
    if (matchedStudent) {
      setUseManualStudent(false);
      setFormStudentId(matchedStudent.id);
      setFormManualNis('');
      setFormManualName('');
      setFormManualClass('');
    } else {
      setUseManualStudent(true);
      setFormStudentId(rec.studentId || 'manual');
      setFormManualNis(rec.nis);
      setFormManualName(rec.studentName);
      setFormManualClass(rec.className);
    }
    setFormDate(rec.date || getTodayIso());
    setFormAspect(rec.aspect);
    setFormStatus(rec.progressStatus);
    setFormTopic(rec.topic);
    setFormFollowUp(rec.followUp);
    setFormParentContacted(rec.parentContacted);
    setFormError('');
    setRecordModalOpen(true);
  };

  const handleSubmitRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetId = 'manual';
    let targetNis = '';
    let targetName = '';
    let targetClass = '';

    if (useManualStudent) {
      targetName = formManualName.trim();
      targetNis = formManualNis.trim();
      targetClass = formManualClass.trim();
      if (!targetName) {
        setFormError('Nama lengkap siswa wajib diisi.');
        return;
      }
      if (!targetClass) {
        setFormError('Kelas siswa wajib diisi.');
        return;
      }
    } else {
      const found = activeSchoolStudents.find((s) => s.id === formStudentId);
      if (!found) {
        setFormError('Pilih siswa terlebih dahulu atau aktifkan input manual.');
        return;
      }
      targetId = found.id;
      targetNis = found.nis;
      targetName = found.name;
      targetClass = found.className;
    }

    const cleanTopic = formTopic.trim();
    if (!cleanTopic) {
      setFormError('Catatan perkembangan / topik pendampingan wajib diisi.');
      return;
    }

    setSubmittingRecord(true);
    setFormError('');
    try {
      const id = editingRecord?.id || `gwr-${teacher.id}-${Date.now()}`;
      await onSaveRecord(
        {
          id,
          teacherId: teacher.id,
          teacherEmail: teacherEmailLower,
          academicYear,
          semester,
          date: formDate || getTodayIso(),
          studentId: targetId,
          nis: targetNis.slice(0, 30),
          studentName: targetName.slice(0, 150),
          className: targetClass.slice(0, 60),
          aspect: formAspect,
          progressStatus: formStatus,
          topic: cleanTopic.slice(0, 200),
          followUp: formFollowUp.trim().slice(0, 500),
          parentContacted: formParentContacted,
        },
        Boolean(editingRecord)
      );
      setRecordModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan catatan Guru Wali. Silakan coba lagi.');
    } finally {
      setSubmittingRecord(false);
    }
  };

  // Compute per-mentee stats & KPIs
  const menteeSummaries = useMemo(() => {
    const recordsByStudent = new Map<string, GuruWaliRecord[]>();
    periodRecords.forEach((rec) => {
      const key =
        rec.studentId && rec.studentId !== 'manual'
          ? rec.studentId
          : `${rec.className}__${rec.studentName.trim().toLowerCase()}`;
      const list = recordsByStudent.get(key) || [];
      list.push(rec);
      recordsByStudent.set(key, list);
    });

    return assignedMentees.map((st) => {
      const stLogs = recordsByStudent.get(st.id) || [];
      const sorted = [...stLogs].sort((a, b) => b.date.localeCompare(a.date));
      const latest = sorted[0] || null;
      return {
        student: st,
        logsCount: stLogs.length,
        latestRecord: latest,
      };
    });
  }, [assignedMentees, periodRecords]);

  const kpiStats = useMemo(() => {
    const menteesCount = assignedMentees.length;
    const mentoredCount = menteeSummaries.filter((m) => m.logsCount > 0).length;
    const priorityCount = periodRecords.filter(
      (r) =>
        r.progressStatus === 'Prioritas Tindak Lanjut' ||
        r.progressStatus === 'Perlu Pendampingan'
    ).length;
    const parentContactedCount = periodRecords.filter((r) => r.parentContacted).length;
    const coveragePercent =
      menteesCount > 0
        ? Math.min(100, Math.round((mentoredCount / menteesCount) * 100))
        : periodRecords.length > 0
        ? 100
        : 0;
    return {
      menteesCount,
      mentoredCount,
      totalLogs: periodRecords.length,
      priorityCount,
      parentContactedCount,
      coveragePercent,
    };
  }, [assignedMentees.length, menteeSummaries, periodRecords]);

  const filteredMenteeSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menteeSummaries.filter((item) => {
      if (statusFilter !== 'ALL') {
        if (!item.latestRecord || item.latestRecord.progressStatus !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${item.student.name} ${item.student.nis} ${item.student.className} ${
          item.latestRecord?.topic || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menteeSummaries, statusFilter, searchQuery]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodRecords.filter((rec) => {
      if (aspectFilter !== 'ALL' && rec.aspect !== aspectFilter) return false;
      if (statusFilter !== 'ALL' && rec.progressStatus !== statusFilter) return false;
      if (q) {
        const hay = `${rec.studentName} ${rec.nis} ${rec.className} ${rec.topic} ${rec.followUp}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [periodRecords, aspectFilter, statusFilter, searchQuery]);

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) return;
    const headers = [
      'No',
      'Tanggal',
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Aspek Pendampingan',
      'Status Perkembangan',
      'Catatan Perkembangan / Topik',
      'Rencana Tindak Lanjut',
      'Koordinasi Orang Tua',
    ];
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRecords.map((r, idx) =>
      [
        idx + 1,
        r.date,
        r.nis,
        r.studentName,
        r.className,
        r.aspect,
        r.progressStatus,
        r.topic,
        r.followUp,
        r.parentContacted ? 'Ya' : 'Belum',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Jurnal_Guru_Wali_${teacher.name.replace(/\s+/g, '_')}_${semester}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Controls */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-200">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Jurnal Pendampingan Guru Wali</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pendampingan akademik, karakter, kedisiplinan, &amp; komunikasi orang tua siswa binaan
                · Semester <strong>{semester}</strong> {academicYear}
                {homeroomClass ? ` · Wali Kelas ${homeroomClass}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openSelectorModal}
              className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Pilih Siswa Dampingan ({kpiStats.menteesCount})</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={() => openAddRecordModal()}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Pendampingan</span>
            </button>
          </div>
        </div>

        {/* Fokus Program Guru Wali */}
        <form
          onSubmit={(e) => void handleSaveProgramNotes(e)}
          className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <label
            htmlFor="guru-wali-focus-input"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            Fokus Pendampingan Semester:
          </label>
          <input
            id="guru-wali-focus-input"
            type="text"
            maxLength={500}
            value={programNotes}
            onChange={(e) => setProgramNotes(e.target.value)}
            placeholder="Contoh: Peningkatan kedisiplinan hadir pagi, pemantauan proyek & bimbingan karier..."
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={savingNotes}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0"
          >
            {savingNotes ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Simpan Fokus</span>
          </button>
        </form>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Siswa Dampingan</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpiStats.menteesCount}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {kpiStats.mentoredCount} sudah didampingi ({kpiStats.coveragePercent}%)
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Catatan Pendampingan</span>
            <ClipboardList className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">{kpiStats.totalLogs}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Sesi tercatat semester ini</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Perlu Tindak Lanjut</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 tabular-nums">
            {kpiStats.priorityCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Catatan pantauan khusus</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Koordinasi Orang Tua</span>
            <PhoneCall className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-sky-700 tabular-nums">
            {kpiStats.parentContactedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Sesi terkomunikasikan</p>
        </div>
      </div>

      {/* View Switcher & Filters */}
      <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-white/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setViewMode('mentees')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${
              viewMode === 'mentees'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Siswa Dampingan ({assignedMentees.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('logs')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${
              viewMode === 'logs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Riwayat Jurnal Pendampingan ({periodRecords.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari siswa, NIS, topik..."
              className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 w-48 sm:w-56 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {viewMode === 'logs' && (
            <select
              value={aspectFilter}
              onChange={(e) => setAspectFilter(e.target.value as 'ALL' | GuruWaliAspect)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value="ALL">Semua Aspek</option>
              {ASPECT_OPTIONS.map((asp) => (
                <option key={asp} value={asp}>
                  {asp}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | GuruWaliProgressStatus)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content Body */}
      {viewMode === 'mentees' ? (
        <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
          {assignedMentees.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">
                  Belum Ada Siswa Dampingan Guru Wali
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Pilih siswa dampingan Anda dari Data Siswa sekolah (yang dikelola Admin) untuk memantau perkembangan akademik, karakter, dan komunikasi orang tua secara terstruktur.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {homeroomStudentsInRoster.length > 0 && (
                  <button
                    type="button"
                    disabled={savingSelection}
                    onClick={() => void handleQuickAssignHomeroom()}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Ambil Siswa Kelas {homeroomClass} ({homeroomStudentsInRoster.length})
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSelectorModal}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Pilih Siswa Dampingan</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddRecordModal()}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Langsung Catat Pendampingan</span>
                </button>
              </div>
            </div>
          ) : filteredMenteeSummaries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Tidak ada siswa dampingan yang sesuai dengan filter pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-bold w-12">No</th>
                    <th className="py-3 px-4 font-bold">Siswa Dampingan</th>
                    <th className="py-3 px-3 font-bold">Kelas</th>
                    <th className="py-3 px-3 font-bold text-center">Sesi Bimbingan</th>
                    <th className="py-3 px-4 font-bold">Catatan &amp; Status Terakhir</th>
                    <th className="py-3 px-4 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMenteeSummaries.map(({ student, logsCount, latestRecord }, idx) => (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 text-slate-500 font-semibold tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 min-w-[190px]">
                        <div className="font-bold text-slate-900">{student.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          NIS: {student.nis || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold border border-slate-200">
                          {student.className}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800 tabular-nums">
                        {logsCount}
                      </td>
                      <td className="py-3 px-4 min-w-[240px]">
                        {latestRecord ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${getStatusBadgeClass(
                                  latestRecord.progressStatus
                                )}`}
                              >
                                {latestRecord.progressStatus}
                              </span>
                              <span className="text-[11px] text-slate-500 tabular-nums">
                                {latestRecord.date} · {latestRecord.aspect}
                              </span>
                            </div>
                            <p className="text-slate-700 line-clamp-1">{latestRecord.topic}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">
                            Belum ada catatan pendampingan semester ini
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAddRecordModal(student)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Catat</span>
                          </button>
                          {logsCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery(student.name);
                                setViewMode('logs');
                              }}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition"
                            >
                              Riwayat
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
          {filteredRecords.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">
                  Belum Ada Catatan Jurnal Guru Wali
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Catat hasil pendampingan akademik, pembinaan sikap, atau koordinasi dengan orang tua siswa binaan Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAddRecordModal()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Catat Pendampingan Pertama</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-bold">Tanggal</th>
                    <th className="py-3 px-4 font-bold">Siswa &amp; Kelas</th>
                    <th className="py-3 px-3 font-bold">Aspek</th>
                    <th className="py-3 px-4 font-bold">Catatan &amp; Tindak Lanjut</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-800 tabular-nums">
                        <div className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{rec.date}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[170px]">
                        <div className="font-bold text-slate-900">{rec.studentName}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Kelas {rec.className} {rec.nis ? `· NIS ${rec.nis}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md font-semibold">
                          {rec.aspect}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[260px] max-w-md">
                        <div className="font-semibold text-slate-900">{rec.topic}</div>
                        {rec.followUp && (
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Tindak lanjut: {rec.followUp}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${getStatusBadgeClass(
                              rec.progressStatus
                            )}`}
                          >
                            {rec.progressStatus}
                          </span>
                          {rec.parentContacted && (
                            <div className="text-[11px] text-sky-700 font-semibold">
                              Ortu terkoordinasi
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditRecordModal(rec)}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
                            title="Edit catatan"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {confirmDeleteId === rec.id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-lg">
                              <button
                                type="button"
                                disabled={deletingId === rec.id}
                                onClick={async () => {
                                  setDeletingId(rec.id);
                                  try {
                                    await onDeleteRecord(rec.id);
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
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                              title="Hapus catatan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal: Pilih Siswa Dampingan */}
      {selectorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h4 className="text-base font-bold">Pilih Siswa Dampingan Guru Wali</h4>
                <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                  Terpilih {selectedIdsDraft.length} dari maksimal 60 siswa (sumber: Data Siswa Admin)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={selectorSearch}
                    onChange={(e) => setSelectorSearch(e.target.value)}
                    placeholder="Cari nama atau NIS..."
                    className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs w-48 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <select
                  value={selectorClass}
                  onChange={(e) => setSelectorClass(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="ALL">Semua Kelas ({activeSchoolStudents.length})</option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  disabled={filteredRosterForSelector.length === 0}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition"
                >
                  Pilih Semua Tampil
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIdsDraft([])}
                  disabled={selectedIdsDraft.length === 0}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold transition"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {selectorError && (
              <div className="mx-4 mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold shrink-0">
                {selectorError}
              </div>
            )}

            <div className="p-4 overflow-y-auto flex-1">
              {activeSchoolStudents.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada siswa aktif pada Data Siswa sekolah. Hubungi Admin/Wakasek untuk mengisi Data Siswa terlebih dahulu.
                </div>
              ) : filteredRosterForSelector.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Tidak ada siswa yang sesuai dengan filter kelas atau pencarian.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredRosterForSelector.map((st) => {
                    const checked = selectedIdsDraft.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-indigo-50/70 border-indigo-300'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDraftStudent(st.id)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {st.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Kelas {st.className} {st.nis ? `· NIS ${st.nis}` : ''}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingSelection}
                onClick={() => void handleSaveSelectedMentees()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                {savingSelection ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Simpan Daftar ({selectedIdsDraft.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Catat / Edit Pendampingan Guru Wali */}
      {recordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h4 className="text-base font-bold">
                  {editingRecord ? 'Edit Catatan Guru Wali' : 'Catat Pendampingan Guru Wali'}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Semester {semester} {academicYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecordModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitRecord(e)}
              className="p-6 space-y-4 overflow-y-auto text-xs"
            >
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-700">Siswa Binaan *</label>
                {activeSchoolStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseManualStudent((v) => !v)}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline"
                  >
                    {useManualStudent ? 'Pilih dari Data Siswa' : 'Input Nama Manual'}
                  </button>
                )}
              </div>

              {!useManualStudent && studentPickerOptions.length > 0 ? (
                <select
                  value={formStudentId}
                  onChange={(e) => setFormStudentId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {studentPickerOptions.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} — Kelas {st.className} {st.nis ? `(NIS: ${st.nis})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    maxLength={30}
                    value={formManualNis}
                    onChange={(e) => setFormManualNis(e.target.value)}
                    placeholder="NIS (opsional)"
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={formManualName}
                    onChange={(e) => setFormManualName(e.target.value)}
                    placeholder="Nama Lengkap Siswa *"
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={formManualClass}
                    onChange={(e) => setFormManualClass(e.target.value)}
                    placeholder="Kelas (mis. X-A) *"
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Aspek Pembinaan *</label>
                  <select
                    value={formAspect}
                    onChange={(e) => setFormAspect(e.target.value as GuruWaliAspect)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    {ASPECT_OPTIONS.map((asp) => (
                      <option key={asp} value={asp}>
                        {asp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status *</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as GuruWaliProgressStatus)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Topik / Catatan Perkembangan Siswa *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  placeholder="Contoh: Konsultasi capaian tugas & motivasi belajar menjelang PTS..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Rencana / Aksi Tindak Lanjut
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={formFollowUp}
                  onChange={(e) => setFormFollowUp(e.target.value)}
                  placeholder="Langkah pendampingan lanjutan, target perbaikan, atau koordinasi dengan guru mapel/BK..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={formParentContacted}
                  onChange={(e) => setFormParentContacted(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-semibold text-slate-700">
                  Sudah dikoordinasikan dengan Orang Tua / Wali Murid
                </span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecordModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingRecord}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {submittingRecord ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{editingRecord ? 'Simpan Perubahan' : 'Simpan Catatan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
