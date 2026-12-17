import React, { useMemo, useState } from 'react';
import { Student, StudentGrade, StudentStatus, Teacher } from '../types';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

type BulkInputMode = 'table' | 'paste' | 'csv';

interface BulkStudentRow {
  rowId: string;
  nis: string;
  nisn: string;
  name: string;
  gender: 'L' | 'P';
  className: string;
  status: StudentStatus;
}

function createEmptyBulkRows(count: number, defaultStatus: StudentStatus = 'Aktif'): BulkStudentRow[] {
  const ts = Date.now();
  return Array.from({ length: count }, (_, idx) => ({
    rowId: `row-${ts}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    nis: '',
    nisn: '',
    name: '',
    gender: 'L',
    className: '',
    status: defaultStatus,
  }));
}

function normalizeGenderInput(raw?: string): 'L' | 'P' {
  const v = (raw || '').trim().toUpperCase();
  return v === 'P' || v.startsWith('PEREMPUAN') || v === 'W' || v === 'F' ? 'P' : 'L';
}

function normalizeStatusInput(raw?: string, fallback: StudentStatus = 'Aktif'): StudentStatus {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'pindah') return 'Pindah';
  if (v === 'lulus') return 'Lulus';
  if (v === 'aktif') return 'Aktif';
  return fallback;
}

function isGenderToken(raw?: string): boolean {
  const v = (raw || '').trim().toUpperCase();
  return ['L', 'P', 'LAKI-LAKI', 'PEREMPUAN', 'L/P', 'LK', 'PR', 'W', 'F', 'M'].includes(v);
}

function parseBulkStudentLines(
  rawText: string,
  defaultStatus: StudentStatus = 'Aktif'
): Omit<BulkStudentRow, 'rowId'>[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const results: Omit<BulkStudentRow, 'rowId'>[] = [];

  lines.forEach((line, lineIdx) => {
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const parts = line
      .split(sep)
      .map((p) => p.trim().replace(/^["']|["']$/g, '').trim());

    // Skip probable CSV/Excel header row on the first line
    if (lineIdx === 0) {
      const joinedLower = parts.join(' ').toLowerCase();
      if (
        (joinedLower.includes('nama') &&
          (joinedLower.includes('nis') ||
            joinedLower.includes('kelas') ||
            joinedLower.includes('l/p') ||
            joinedLower.includes('kelamin'))) ||
        parts[0].toLowerCase() === 'nama' ||
        parts[0].toLowerCase() === 'nama lengkap' ||
        parts[0].toLowerCase() === 'nama lengkap siswa'
      ) {
        return;
      }
    }

    if (parts.length === 1) {
      if (!parts[0]) return;
      results.push({
        nis: '',
        nisn: '',
        name: parts[0].slice(0, 150),
        gender: 'L',
        className: '',
        status: defaultStatus,
      });
      return;
    }

    const firstIsNumeric = /^[0-9.\-]+$/.test(parts[0]);

    if (parts.length === 2) {
      if (firstIsNumeric) {
        results.push({
          nis: parts[0].slice(0, 30),
          nisn: '',
          name: (parts[1] || '').slice(0, 150),
          gender: 'L',
          className: '',
          status: defaultStatus,
        });
      } else if (isGenderToken(parts[1])) {
        results.push({
          nis: '',
          nisn: '',
          name: parts[0].slice(0, 150),
          gender: normalizeGenderInput(parts[1]),
          className: '',
          status: defaultStatus,
        });
      } else {
        results.push({
          nis: '',
          nisn: '',
          name: parts[0].slice(0, 150),
          gender: 'L',
          className: parts[1].slice(0, 60),
          status: defaultStatus,
        });
      }
      return;
    }

    if (firstIsNumeric) {
      const secondIsNumeric = parts[1] && /^[0-9.\-]+$/.test(parts[1]) && parts.length >= 3;
      if (secondIsNumeric) {
        // NIS, NISN, Nama, [L/P], [Kelas], [Status]
        results.push({
          nis: parts[0].slice(0, 30),
          nisn: parts[1].slice(0, 30),
          name: (parts[2] || '').slice(0, 150),
          gender: normalizeGenderInput(parts[3]),
          className: (parts[4] || '').slice(0, 60),
          status: normalizeStatusInput(parts[5], defaultStatus),
        });
        return;
      }

      // NIS, Nama, [L/P], [Kelas], [Status]
      const col2IsGender = isGenderToken(parts[2]);
      results.push({
        nis: parts[0].slice(0, 30),
        nisn: '',
        name: (parts[1] || '').slice(0, 150),
        gender: col2IsGender ? normalizeGenderInput(parts[2]) : 'L',
        className: (col2IsGender ? parts[3] || '' : parts[2] || '').slice(0, 60),
        status: normalizeStatusInput(col2IsGender ? parts[4] : parts[3], defaultStatus),
      });
      return;
    }

    // Non-numeric first column: Nama, L/P, Kelas, [Status]
    const col1IsGender = isGenderToken(parts[1]);
    results.push({
      nis: '',
      nisn: '',
      name: parts[0].slice(0, 150),
      gender: col1IsGender ? normalizeGenderInput(parts[1]) : 'L',
      className: (col1IsGender ? parts[2] || '' : parts[1] || '').slice(0, 60),
      status: normalizeStatusInput(col1IsGender ? parts[3] : parts[2], defaultStatus),
    });
  });

  return results.filter((s) => Boolean(s.name.trim()));
}

interface StudentDataPanelProps {
  isAdmin: boolean;
  currentUid?: string;
  teacher?: Teacher;
  teachers: Teacher[];
  students: Student[];
  academicYear: string;
  semester?: 'Ganjil' | 'Genap';
  studentGrades?: StudentGrade[];
  onSaveStudent: (student: Omit<Student, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveStudents: (students: Omit<Student, 'createdBy'>[]) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onSaveStudentGrade?: (grade: Omit<StudentGrade, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onOpenGradesTab?: () => void;
}

function clampGradeScore(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (Number.isNaN(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function computeAvgGrade(d: {
  dailyScore: number;
  formativeScore: number;
  midtermScore: number;
  finalScore: number;
}): number {
  return Math.round((d.dailyScore + d.formativeScore + d.midtermScore + d.finalScore) / 4);
}

function getGradePredicate(score: number): { label: string; badgeClass: string } {
  if (score >= 90) return { label: 'A', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (score >= 80) return { label: 'B', badgeClass: 'bg-sky-100 text-sky-800 border-sky-200' };
  if (score >= 70) return { label: 'C', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: 'D', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' };
}

export const StudentDataPanel: React.FC<StudentDataPanelProps> = ({
  isAdmin,
  currentUid,
  teacher,
  teachers,
  students,
  academicYear,
  semester = 'Ganjil',
  studentGrades = [],
  onSaveStudent,
  onBulkSaveStudents,
  onDeleteStudent,
  onSaveStudentGrade,
  onOpenGradesTab,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(teacher?.subjects[0]?.id || '');
  const currentSubject = useMemo(
    () => teacher?.subjects.find((s) => s.id === selectedSubjectId) || teacher?.subjects[0],
    [teacher, selectedSubjectId]
  );

  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Grade Input Modal for a Student
  const [gradeTargetStudent, setGradeTargetStudent] = useState<Student | null>(null);
  const [existingGradeDoc, setExistingGradeDoc] = useState<StudentGrade | null>(null);
  const [gradeDaily, setGradeDaily] = useState('0');
  const [gradeFormative, setGradeFormative] = useState('0');
  const [gradeMidterm, setGradeMidterm] = useState('0');
  const [gradeFinal, setGradeFinal] = useState('0');
  const [gradeKkm, setGradeKkm] = useState('75');
  const [gradeNotes, setGradeNotes] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formNis, setFormNis] = useState('');
  const [formNisn, setFormNisn] = useState('');
  const [formName, setFormName] = useState('');
  const [formGender, setFormGender] = useState<'L' | 'P'>('L');
  const [formClass, setFormClass] = useState('');
  const [formStatus, setFormStatus] = useState<StudentStatus>('Aktif');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submittingForm, setSubmittingForm] = useState(false);

  // Bulk Add Students Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<BulkInputMode>('table');
  const [bulkClass, setBulkClass] = useState('');
  const [bulkDefaultStatus, setBulkDefaultStatus] = useState<StudentStatus>('Aktif');
  const [bulkRows, setBulkRows] = useState<BulkStudentRow[]>(() => createEmptyBulkRows(5));
  const [bulkText, setBulkText] = useState('');
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkCsvFileName, setBulkCsvFileName] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [bulkSuccessMessage, setBulkSuccessMessage] = useState('');

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Available classes from students + teachers
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.className && s.className !== '-') set.add(s.className);
    });
    if (teacher) {
      teacher.subjects.forEach((sub) => sub.classes.forEach((c) => set.add(c)));
      if (teacher.homeroomClass) set.add(teacher.homeroomClass);
    } else {
      teachers.forEach((t) => {
        t.subjects.forEach((sub) => sub.classes.forEach((c) => set.add(c)));
        if (t.homeroomClass) set.add(t.homeroomClass);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students, teacher, teachers]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.nis} ${s.nisn} ${s.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, selectedClass, statusFilter, genderFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = filteredStudents.length;
    const male = filteredStudents.filter((s) => s.gender === 'L').length;
    const female = filteredStudents.filter((s) => s.gender === 'P').length;
    const active = filteredStudents.filter((s) => s.status === 'Aktif').length;
    const classCount = new Set(filteredStudents.map((s) => s.className)).size;
    return { total, male, female, active, classCount };
  }, [filteredStudents]);

  const canModifyStudent = (s: Student) => {
    if (isAdmin) return true;
    return Boolean(currentUid && s.createdBy === currentUid);
  };

  const findGradeForStudent = (s: Student): StudentGrade | undefined => {
    if (!teacher || !currentSubject) return undefined;
    return studentGrades.find(
      (g) =>
        g.teacherId === teacher.id &&
        g.subjectId === currentSubject.id &&
        g.academicYear === academicYear &&
        g.semester === semester &&
        g.className === s.className &&
        ((s.nis && g.nis && s.nis.trim() === g.nis.trim()) ||
          g.studentName.trim().toLowerCase() === s.name.trim().toLowerCase())
    );
  };

  const openGradeInputModal = (s: Student) => {
    const existing = findGradeForStudent(s) || null;
    setGradeTargetStudent(s);
    setExistingGradeDoc(existing);
    setGradeDaily(String(existing?.dailyScore ?? 0));
    setGradeFormative(String(existing?.formativeScore ?? 0));
    setGradeMidterm(String(existing?.midtermScore ?? 0));
    setGradeFinal(String(existing?.finalScore ?? 0));
    setGradeKkm(String(existing?.kkm ?? 75));
    setGradeNotes(existing?.notes ?? '');
    setGradeError('');
  };

  const handleSubmitGradeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher || !currentSubject || !gradeTargetStudent || !onSaveStudentGrade) return;

    const dailyScore = clampGradeScore(gradeDaily);
    const formativeScore = clampGradeScore(gradeFormative);
    const midtermScore = clampGradeScore(gradeMidterm);
    const finalScore = clampGradeScore(gradeFinal);
    const kkm = clampGradeScore(gradeKkm);
    const finalGrade = computeAvgGrade({
      dailyScore,
      formativeScore,
      midtermScore,
      finalScore,
    });

    setSavingGrade(true);
    setGradeError('');
    try {
      const id =
        existingGradeDoc?.id ||
        `sg-${teacher.id}-${currentSubject.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await onSaveStudentGrade(
        {
          id,
          teacherId: teacher.id,
          teacherEmail: teacher.email.toLowerCase(),
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          className: existingGradeDoc ? existingGradeDoc.className : gradeTargetStudent.className,
          academicYear,
          semester,
          nis: gradeTargetStudent.nis.slice(0, 30),
          studentName: gradeTargetStudent.name.slice(0, 150),
          dailyScore,
          formativeScore,
          midtermScore,
          finalScore,
          finalGrade,
          kkm,
          notes: gradeNotes.trim().slice(0, 500),
        },
        Boolean(existingGradeDoc)
      );
      setGradeTargetStudent(null);
    } catch {
      setGradeError('Gagal menyimpan nilai siswa. Periksa koneksi lalu coba lagi.');
    } finally {
      setSavingGrade(false);
    }
  };

  const openAddModal = () => {
    setEditingStudent(null);
    setFormNis('');
    setFormNisn('');
    setFormName('');
    setFormGender('L');
    setFormClass(selectedClass !== 'ALL' ? selectedClass : availableClasses[0] || 'X-A');
    setFormStatus('Aktif');
    setFormNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (s: Student) => {
    setEditingStudent(s);
    setFormNis(s.nis);
    setFormNisn(s.nisn);
    setFormName(s.name);
    setFormGender(s.gender);
    setFormClass(s.className);
    setFormStatus(s.status);
    setFormNotes(s.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const cleanClass = formClass.trim();
    if (!cleanName) {
      setFormError('Nama lengkap siswa wajib diisi.');
      return;
    }
    if (!cleanClass) {
      setFormError('Kelas siswa wajib diisi.');
      return;
    }

    setSubmittingForm(true);
    setFormError('');
    try {
      const id =
        editingStudent?.id ||
        `st-${teacher ? teacher.id : 'admin'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await onSaveStudent(
        {
          id,
          teacherId: editingStudent?.teacherId || (isAdmin ? 'admin' : teacher?.id || 'admin'),
          nis: formNis.trim().slice(0, 30),
          nisn: formNisn.trim().slice(0, 30),
          name: cleanName.slice(0, 150),
          gender: formGender,
          className: cleanClass.slice(0, 60),
          academicYear: editingStudent?.academicYear || academicYear,
          status: formStatus,
          notes: formNotes.trim().slice(0, 500),
          visibility: 'school',
        },
        Boolean(editingStudent)
      );
      setFormOpen(false);
    } catch {
      setFormError('Gagal menyimpan data siswa. Periksa koneksi lalu coba lagi.');
    } finally {
      setSubmittingForm(false);
    }
  };

  const openBulkModal = (initialMode: BulkInputMode = 'table') => {
    setBulkMode(initialMode);
    setBulkClass(selectedClass !== 'ALL' ? selectedClass : availableClasses[0] || 'X-A');
    setBulkDefaultStatus('Aktif');
    setBulkRows(createEmptyBulkRows(5, 'Aktif'));
    setBulkText('');
    setBulkCsvText('');
    setBulkCsvFileName('');
    setBulkError('');
    setBulkOpen(true);
  };

  const parsedPasteStudents = useMemo(
    () => parseBulkStudentLines(bulkText, bulkDefaultStatus),
    [bulkText, bulkDefaultStatus]
  );

  const parsedCsvStudents = useMemo(
    () => parseBulkStudentLines(bulkCsvText, bulkDefaultStatus),
    [bulkCsvText, bulkDefaultStatus]
  );

  const validTableRows = useMemo(
    () => bulkRows.filter((row) => row.name.trim().length > 0),
    [bulkRows]
  );

  const activeBulkCandidates = useMemo(() => {
    if (bulkMode === 'table') {
      return validTableRows.map(({ rowId: _rowId, ...rest }) => rest);
    }
    if (bulkMode === 'paste') {
      return parsedPasteStudents;
    }
    return parsedCsvStudents;
  }, [bulkMode, validTableRows, parsedPasteStudents, parsedCsvStudents]);

  const handleUpdateBulkRow = (
    rowId: string,
    field: keyof Omit<BulkStudentRow, 'rowId'>,
    value: string
  ) => {
    setBulkRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        if (field === 'gender') {
          return { ...row, gender: value === 'P' ? 'P' : 'L' };
        }
        if (field === 'status') {
          return { ...row, status: normalizeStatusInput(value, bulkDefaultStatus) };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleAddBulkRows = (count: number) => {
    setBulkRows((prev) => [...prev, ...createEmptyBulkRows(count, bulkDefaultStatus)]);
  };

  const handleRemoveBulkRow = (rowId: string) => {
    setBulkRows((prev) => {
      const next = prev.filter((r) => r.rowId !== rowId);
      return next.length > 0 ? next : createEmptyBulkRows(1, bulkDefaultStatus);
    });
  };

  const handleMoveParsedToTable = (items: Omit<BulkStudentRow, 'rowId'>[]) => {
    if (items.length === 0) return;
    const ts = Date.now();
    const mapped: BulkStudentRow[] = items.map((item, idx) => ({
      rowId: `imported-${ts}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      nis: item.nis,
      nisn: item.nisn,
      name: item.name,
      gender: item.gender,
      className: item.className,
      status: item.status,
    }));
    setBulkRows(mapped);
    setBulkMode('table');
    setBulkError('');
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkCsvFileName(file.name);
    setBulkError('');
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setBulkCsvText(content.replace(/^\uFEFF/, ''));
    };
    reader.onerror = () => {
      setBulkError('Gagal membaca file CSV. Pastikan file berformat .csv atau .txt.');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleDownloadBulkCsvTemplate = () => {
    const defaultCls = bulkClass.trim() || availableClasses[0] || 'X-A';
    const rows = [
      ['NIS', 'NISN', 'Nama Lengkap Siswa', 'L/P', 'Kelas', 'Status'],
      ['2024001', '0081122334', 'Aulia Rahman', 'L', defaultCls, 'Aktif'],
      ['2024002', '0085566778', 'Citra Lestari', 'P', defaultCls, 'Aktif'],
    ];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + rows.map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Template_Tambah_Siswa_Masal.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSubmitBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackClass = bulkClass.trim() || availableClasses[0] || 'X-A';
    if (activeBulkCandidates.length === 0) {
      setBulkError('Isi atau masukkan minimal 1 nama siswa terlebih dahulu.');
      return;
    }

    const baseTs = Date.now();
    const ownerTeacherId = isAdmin ? 'admin' : teacher?.id || 'admin';
    const payload: Omit<Student, 'createdBy'>[] = activeBulkCandidates.map((item, idx) => ({
      id: `st-${ownerTeacherId}-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      teacherId: ownerTeacherId,
      nis: item.nis.trim().slice(0, 30),
      nisn: item.nisn.trim().slice(0, 30),
      name: item.name.trim().slice(0, 150),
      gender: item.gender,
      className: (item.className.trim() || fallbackClass).slice(0, 60),
      academicYear,
      status: item.status || bulkDefaultStatus,
      notes: '',
      visibility: 'school',
    }));

    setSubmittingBulk(true);
    setBulkError('');
    try {
      await onBulkSaveStudents(payload);
      setBulkOpen(false);
      setBulkSuccessMessage(`${payload.length} siswa berhasil ditambahkan secara masal.`);
    } catch {
      setBulkError('Gagal menyimpan data siswa secara masal. Periksa koneksi lalu coba lagi.');
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'NIS',
      'NISN',
      'Nama Lengkap Siswa',
      'L/P',
      'Kelas',
      'Tahun Ajaran',
      'Status',
      'Keterangan',
    ];
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredStudents.map((s, idx) =>
      [idx + 1, s.nis, s.nisn, s.name, s.gender, s.className, s.academicYear, s.status, s.notes]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const clsSuffix = selectedClass === 'ALL' ? 'Semua_Kelas' : selectedClass.replace(/\s+/g, '_');
    link.href = url;
    link.download = `Data_Siswa_${clsSuffix}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 border border-sky-200">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {isAdmin ? 'Data Siswa Sekolah' : 'Data Siswa & Input Nilai'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? `Kelola daftar induk siswa per kelas/rombel untuk Tahun Ajaran ${academicYear} Semester ${semester}. Data siswa otomatis tersinkron ke seluruh guru mapel dan wali kelas.`
                  : `Daftar siswa per kelas untuk Tahun Ajaran ${academicYear} Semester ${semester}. Klik `}
                {!isAdmin && (
                  <>
                    <strong>Input Nilai</strong> pada setiap siswa untuk mengisi nilai{' '}
                    {currentSubject?.name || 'mata pelajaran'}.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenGradesTab && (
              <button
                type="button"
                onClick={onOpenGradesTab}
                className="px-3.5 py-2.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Lihat Rekap Nilai</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredStudents.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={() => openBulkModal('table')}
              className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Siswa Masal</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Siswa</span>
            </button>
          </div>
        </div>

        {bulkSuccessMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs text-emerald-800">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{bulkSuccessMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setBulkSuccessMessage('')}
              className="text-emerald-600 hover:text-emerald-900 p-1 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          {teacher && teacher.subjects.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold text-teal-700 uppercase tracking-wider mb-1">
                Mapel Input Nilai
              </label>
              <select
                value={currentSubject?.id || ''}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full bg-teal-50/60 border border-teal-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              >
                {teacher.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.classes.join(', ')})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Cari Siswa (Nama / NIS / NISN)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama, NIS, atau NISN..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Filter Kelas / Rombel
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="ALL">Semua Kelas ({availableClasses.length} Rombel)</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Jenis Kelamin
            </label>
            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'ALL' | 'L' | 'P')}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="ALL">Semua (L &amp; P)</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Status Siswa
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StudentStatus)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="ALL">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Pindah">Pindah</option>
              <option value="Lulus">Lulus</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Total Siswa</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tersebar di {stats.classCount} rombel
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Siswa Aktif</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">{stats.active}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Terdaftar aktif semester ini</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Laki-laki (L)</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{stats.male}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.total > 0 ? `${Math.round((stats.male / stats.total) * 100)}% dari total` : '0%'}
          </p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Perempuan (P)</span>
            <GraduationCap className="w-4 h-4 text-pink-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{stats.female}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.total > 0 ? `${Math.round((stats.female / stats.total) * 100)}% dari total` : '0%'}
          </p>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">Belum Ada Data Siswa</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Tambahkan siswa satu per satu atau gunakan tombol <strong>Tambah Siswa Masal</strong> untuk menginput banyak siswa sekaligus melalui tabel cepat, salin dari Excel, atau unggah CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => openBulkModal('table')}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Tambah Siswa Masal</span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Siswa Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-bold">No</th>
                  <th className="py-3 px-4 font-bold">NIS / NISN</th>
                  <th className="py-3 px-4 font-bold">Nama Lengkap Siswa</th>
                  <th className="py-3 px-4 font-bold text-center">L/P</th>
                  <th className="py-3 px-4 font-bold">Kelas</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  {currentSubject && (
                    <th className="py-3 px-4 font-bold">Nilai ({currentSubject.name})</th>
                  )}
                  <th className="py-3 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s, idx) => {
                  const editable = canModifyStudent(s);
                  const matchedGrade = findGradeForStudent(s);
                  const pred = matchedGrade ? getGradePredicate(matchedGrade.finalGrade) : null;
                  const isTuntas = matchedGrade ? matchedGrade.finalGrade >= matchedGrade.kkm : false;

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 text-slate-500 font-semibold">{idx + 1}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-800">{s.nis || '-'}</div>
                        {s.nisn && <div className="text-[11px] text-slate-400">NISN: {s.nisn}</div>}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 min-w-[180px]">{s.name}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            s.gender === 'L'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-pink-50 text-pink-700 border border-pink-200'
                          }`}
                        >
                          {s.gender}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 rounded-md font-semibold border border-slate-200">
                          {s.className}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                            s.status === 'Aktif'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : s.status === 'Lulus'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      {currentSubject && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {matchedGrade && pred ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-extrabold text-sm text-slate-900">
                                {matchedGrade.finalGrade}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${pred.badgeClass}`}>
                                {pred.label}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                                  isTuntas ? 'text-emerald-700 bg-emerald-50' : 'text-rose-700 bg-rose-50'
                                }`}
                              >
                                {isTuntas ? 'Tuntas' : 'Remedial'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Belum Dinilai</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {teacher && currentSubject && onSaveStudentGrade && s.status === 'Aktif' && (
                            <button
                              type="button"
                              onClick={() => openGradeInputModal(s)}
                              className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shadow-sm transition"
                              title={`Input nilai ${currentSubject.name} untuk ${s.name}`}
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>{matchedGrade ? 'Ubah Nilai' : 'Input Nilai'}</span>
                            </button>
                          )}
                          {editable ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(s)}
                                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                                title="Edit data siswa"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteId === s.id ? (
                                <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-1 rounded-lg">
                                  <button
                                    type="button"
                                    disabled={deletingId === s.id}
                                    onClick={async () => {
                                      setDeletingId(s.id);
                                      try {
                                        await onDeleteStudent(s.id);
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
                                  onClick={() => setConfirmDeleteId(s.id)}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                                  title="Hapus siswa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-medium"
                              title="Data siswa dari penginput lain"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Terdaftar</span>
                            </span>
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

      {/* Modal Tambah / Edit Siswa */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">
                  {editingStudent ? 'Edit Data Siswa' : 'Tambah Data Siswa'}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">Tahun Ajaran {academicYear}</p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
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
                  <label className="block font-bold text-slate-700 mb-1">NIS</label>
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
                  <label className="block font-bold text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    maxLength={30}
                    value={formNisn}
                    onChange={(e) => setFormNisn(e.target.value)}
                    placeholder="Contoh: 0081234567"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jenis Kelamin *</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value as 'L' | 'P')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-emerald-500"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kelas / Rombel *</label>
                  <input
                    type="text"
                    required
                    list="school-class-presets"
                    maxLength={60}
                    value={formClass}
                    onChange={(e) => setFormClass(e.target.value)}
                    placeholder="Misal: X-A"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-emerald-500"
                  />
                  <datalist id="school-class-presets">
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status *</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as StudentStatus)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pindah">Pindah</option>
                    <option value="Lulus">Lulus</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Catatan akademik atau mutasi siswa (opsional)"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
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
                  <span>{editingStudent ? 'Simpan Perubahan' : 'Simpan Siswa'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Siswa Masal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-indigo-950 text-white flex items-center justify-between shrink-0">
              <div>
                <h4 className="font-bold text-base">Tambah Siswa Secara Masal</h4>
                <p className="text-xs text-indigo-200 mt-0.5">
                  Tahun Ajaran {academicYear} • Input banyak siswa sekaligus lewat tabel cepat, tempel Excel, atau file CSV
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="p-1.5 text-indigo-200 hover:text-white rounded-xl hover:bg-indigo-900 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBulk} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              {bulkError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {bulkError}
                </div>
              )}

              {/* Default Class & Status + Mode Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kelas Default *</label>
                  <input
                    type="text"
                    list="bulk-class-presets"
                    maxLength={60}
                    value={bulkClass}
                    onChange={(e) => setBulkClass(e.target.value)}
                    placeholder="Misal: X-A"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <datalist id="bulk-class-presets">
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Default</label>
                  <select
                    value={bulkDefaultStatus}
                    onChange={(e) => setBulkDefaultStatus(e.target.value as StudentStatus)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pindah">Pindah</option>
                    <option value="Lulus">Lulus</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex flex-col justify-end">
                  <label className="block font-bold text-slate-700 mb-1">Metode Input Masal</label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setBulkMode('table')}
                      className={`py-1.5 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1 transition ${
                        bulkMode === 'table'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>Tabel Cepat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkMode('paste')}
                      className={`py-1.5 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1 transition ${
                        bulkMode === 'paste'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Tempel Teks</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkMode('csv')}
                      className={`py-1.5 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1 transition ${
                        bulkMode === 'csv'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>Unggah CSV</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Mode 1: Interactive Spreadsheet Table */}
              {bulkMode === 'table' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500">
                      Isi baris nama siswa secara berurutan. Kolom <strong>Kelas</strong> boleh dikosongkan agar otomatis memakai <strong>Kelas Default ({bulkClass || 'X-A'})</strong>.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddBulkRows(5)}
                        className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-bold inline-flex items-center gap-1 transition"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+5 Baris</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddBulkRows(10)}
                        className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-bold inline-flex items-center gap-1 transition"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+10 Baris</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkRows(createEmptyBulkRows(5, bulkDefaultStatus))}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg font-semibold transition"
                      >
                        Reset Baris
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-[340px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 text-[11px] uppercase border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-2.5 font-bold w-10 text-center">No</th>
                          <th className="py-2 px-2.5 font-bold min-w-[100px]">NIS</th>
                          <th className="py-2 px-2.5 font-bold min-w-[115px]">NISN</th>
                          <th className="py-2 px-2.5 font-bold min-w-[200px]">Nama Lengkap Siswa *</th>
                          <th className="py-2 px-2.5 font-bold w-20">L/P</th>
                          <th className="py-2 px-2.5 font-bold min-w-[95px]">Kelas</th>
                          <th className="py-2 px-2.5 font-bold w-24">Status</th>
                          <th className="py-2 px-2 font-bold w-10 text-center">Hapus</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bulkRows.map((row, idx) => (
                          <tr key={row.rowId} className="hover:bg-slate-50/80">
                            <td className="py-1.5 px-2.5 text-center font-semibold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="text"
                                maxLength={30}
                                value={row.nis}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'nis', e.target.value)}
                                placeholder="NIS"
                                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="text"
                                maxLength={30}
                                value={row.nisn}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'nisn', e.target.value)}
                                placeholder="NISN"
                                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="text"
                                maxLength={150}
                                value={row.name}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'name', e.target.value)}
                                placeholder={`Nama siswa ${idx + 1}...`}
                                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <select
                                value={row.gender}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'gender', e.target.value)}
                                className="w-full px-1.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                              >
                                <option value="L">L</option>
                                <option value="P">P</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="text"
                                maxLength={60}
                                list="bulk-class-presets"
                                value={row.className}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'className', e.target.value)}
                                placeholder={bulkClass || 'X-A'}
                                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <select
                                value={row.status}
                                onChange={(e) => handleUpdateBulkRow(row.rowId, 'status', e.target.value)}
                                className="w-full px-1.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                              >
                                <option value="Aktif">Aktif</option>
                                <option value="Pindah">Pindah</option>
                                <option value="Lulus">Lulus</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveBulkRow(row.rowId)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                                title="Hapus baris"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Mode 2: Paste from Excel / Text */}
              {bulkMode === 'paste' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Tempel Daftar Siswa dari Excel / Google Sheets / Daftar Nama (1 siswa per baris)
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Mendukung pemisah Tab (salin langsung dari Excel), titik koma (<code>;</code>), atau koma (<code>,</code>). Format: <code>Nama Siswa</code> atau <code>NIS, Nama, L/P, Kelas</code> atau <code>NIS, NISN, Nama, L/P, Kelas</code>.
                    </p>
                    <textarea
                      rows={6}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={`Contoh:\n2024001, Aulia Rahman, L, X-A\n2024002, 0081122334, Citra Lestari, P, X-A\nDina Maharani`}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  {parsedPasteStudents.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700">
                          Pratinjau Data Terbaca ({parsedPasteStudents.length} siswa)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMoveParsedToTable(parsedPasteStudents)}
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold transition"
                        >
                          Edit di Tabel Cepat
                        </button>
                      </div>
                      <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-48 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead className="bg-slate-100 text-slate-600 sticky top-0">
                            <tr>
                              <th className="py-1.5 px-2.5">No</th>
                              <th className="py-1.5 px-2.5">NIS</th>
                              <th className="py-1.5 px-2.5">NISN</th>
                              <th className="py-1.5 px-2.5">Nama Lengkap</th>
                              <th className="py-1.5 px-2.5">L/P</th>
                              <th className="py-1.5 px-2.5">Kelas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {parsedPasteStudents.map((st, idx) => (
                              <tr key={`${st.name}-${idx}`}>
                                <td className="py-1.5 px-2.5 text-slate-500">{idx + 1}</td>
                                <td className="py-1.5 px-2.5 font-mono">{st.nis || '-'}</td>
                                <td className="py-1.5 px-2.5 font-mono">{st.nisn || '-'}</td>
                                <td className="py-1.5 px-2.5 font-semibold text-slate-900">{st.name}</td>
                                <td className="py-1.5 px-2.5">{st.gender}</td>
                                <td className="py-1.5 px-2.5">{st.className || bulkClass || 'X-A'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mode 3: Upload CSV File */}
              {bulkMode === 'csv' && (
                <div className="space-y-3">
                  <div className="p-4 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-800">Unggah File Daftar Siswa (.CSV / .TXT)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {bulkCsvFileName
                          ? `File terpilih: ${bulkCsvFileName}`
                          : 'Gunakan file CSV hasil ekspor Excel atau unduh template di sebelah kanan.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDownloadBulkCsvTemplate}
                        className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Template CSV</span>
                      </button>
                      <label className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Pilih File CSV</span>
                        <input
                          type="file"
                          accept=".csv,.txt"
                          onChange={handleCsvFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {parsedCsvStudents.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700">
                          Pratinjau CSV ({parsedCsvStudents.length} siswa siap disimpan)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMoveParsedToTable(parsedCsvStudents)}
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold transition"
                        >
                          Edit di Tabel Cepat
                        </button>
                      </div>
                      <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-52 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead className="bg-slate-100 text-slate-600 sticky top-0">
                            <tr>
                              <th className="py-1.5 px-2.5">No</th>
                              <th className="py-1.5 px-2.5">NIS</th>
                              <th className="py-1.5 px-2.5">NISN</th>
                              <th className="py-1.5 px-2.5">Nama Lengkap</th>
                              <th className="py-1.5 px-2.5">L/P</th>
                              <th className="py-1.5 px-2.5">Kelas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {parsedCsvStudents.map((st, idx) => (
                              <tr key={`${st.name}-${idx}`}>
                                <td className="py-1.5 px-2.5 text-slate-500">{idx + 1}</td>
                                <td className="py-1.5 px-2.5 font-mono">{st.nis || '-'}</td>
                                <td className="py-1.5 px-2.5 font-mono">{st.nisn || '-'}</td>
                                <td className="py-1.5 px-2.5 font-semibold text-slate-900">{st.name}</td>
                                <td className="py-1.5 px-2.5">{st.gender}</td>
                                <td className="py-1.5 px-2.5">{st.className || bulkClass || 'X-A'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between">
                <span className="text-indigo-900 font-semibold">Total siswa siap disimpan secara masal:</span>
                <span className="font-extrabold text-indigo-700 text-sm">
                  {activeBulkCandidates.length} siswa
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingBulk || activeBulkCandidates.length === 0}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {submittingBulk && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan {activeBulkCandidates.length} Siswa Masal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input Nilai Siswa Langsung */}
      {gradeTargetStudent && currentSubject && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-teal-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">
                  Input Nilai • {gradeTargetStudent.name}
                </h4>
                <p className="text-xs text-teal-200 mt-0.5">
                  {currentSubject.name} • Kelas {gradeTargetStudent.className} • Semester {semester} {academicYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradeTargetStudent(null)}
                className="p-1.5 text-teal-200 hover:text-white rounded-xl hover:bg-teal-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitGradeModal} className="p-6 space-y-4 text-xs">
              {gradeError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {gradeError}
                </div>
              )}

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900">{gradeTargetStudent.name}</div>
                  <div className="text-[11px] text-slate-500">
                    NIS: {gradeTargetStudent.nis || '-'} • Kelas {gradeTargetStudent.className}
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-lg font-bold">
                  {currentSubject.name}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tugas</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeDaily}
                    onChange={(e) => setGradeDaily(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Formatif</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeFormative}
                    onChange={(e) => setGradeFormative(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PTS/STS</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeMidterm}
                    onChange={(e) => setGradeMidterm(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PAS/SAS</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeFinal}
                    onChange={(e) => setGradeFinal(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">KKTP</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeKkm}
                    onChange={(e) => setGradeKkm(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-bold focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between">
                <span className="font-semibold text-teal-900">Nilai Akhir (Rata-rata):</span>
                <span className="text-base font-extrabold text-teal-700">
                  {computeAvgGrade({
                    dailyScore: clampGradeScore(gradeDaily),
                    formativeScore: clampGradeScore(gradeFormative),
                    midtermScore: clampGradeScore(gradeMidterm),
                    finalScore: clampGradeScore(gradeFinal),
                  })}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Catatan Capaian Kompetensi</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={gradeNotes}
                  onChange={(e) => setGradeNotes(e.target.value)}
                  placeholder="Catatan perkembangan atau capaian kompetensi siswa..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGradeTargetStudent(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {savingGrade && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Nilai</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
