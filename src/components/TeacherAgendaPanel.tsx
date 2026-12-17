import React, { useEffect, useMemo, useState } from 'react';
import {
  AttendanceSession,
  Teacher,
  TeachingAgenda,
  TeachingAgendaStatus,
} from '../types';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface TeacherAgendaPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  agendas: TeachingAgenda[];
  attendanceSessions: AttendanceSession[];
  onSaveAgenda: (
    agenda: Omit<TeachingAgenda, 'createdBy'>,
    isExisting: boolean
  ) => Promise<void>;
  onDeleteAgenda: (id: string) => Promise<void>;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export const TeacherAgendaPanel: React.FC<TeacherAgendaPanelProps> = ({
  teacher,
  academicYear,
  semester,
  agendas,
  attendanceSessions,
  onSaveAgenda,
  onDeleteAgenda,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TeachingAgendaStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgenda, setEditingAgenda] = useState<TeachingAgenda | null>(null);
  const [formSubjectId, setFormSubjectId] = useState<string>(teacher.subjects[0]?.id || '');
  const [formClass, setFormClass] = useState<string>(teacher.subjects[0]?.classes[0] || '');
  const [formDate, setFormDate] = useState<string>(getTodayIso);
  const [formTimeSlot, setFormTimeSlot] = useState<string>('');
  const [formMeetingNumber, setFormMeetingNumber] = useState<number>(1);
  const [formTopic, setFormTopic] = useState<string>('');
  const [formObjective, setFormObjective] = useState<string>('');
  const [formMethod, setFormMethod] = useState<string>('');
  const [formPresentCount, setFormPresentCount] = useState<number>(0);
  const [formAbsentCount, setFormAbsentCount] = useState<number>(0);
  const [formAttendanceSummary, setFormAttendanceSummary] = useState<string>('');
  const [formReflection, setFormReflection] = useState<string>('');
  const [formStatus, setFormStatus] = useState<TeachingAgendaStatus>('Terlaksana');
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const semesterAgendas = useMemo(() => {
    return agendas.filter(
      (a) =>
        a.teacherId === teacher.id &&
        a.academicYear === academicYear &&
        a.semester === semester
    );
  }, [agendas, teacher.id, academicYear, semester]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    if (selectedSubjectId === 'ALL') {
      teacher.subjects.forEach((sub) => sub.classes.forEach((c) => set.add(c)));
    } else {
      const sub = teacher.subjects.find((s) => s.id === selectedSubjectId);
      sub?.classes.forEach((c) => set.add(c));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [teacher.subjects, selectedSubjectId]);

  useEffect(() => {
    if (selectedClass !== 'ALL' && !availableClasses.includes(selectedClass)) {
      setSelectedClass('ALL');
    }
  }, [availableClasses, selectedClass]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    semesterAgendas.forEach((a) => {
      if (a.date && a.date.length >= 7) set.add(a.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [semesterAgendas]);

  const filteredAgendas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return semesterAgendas.filter((a) => {
      if (selectedSubjectId !== 'ALL' && a.subjectId !== selectedSubjectId) return false;
      if (selectedClass !== 'ALL' && a.className !== selectedClass) return false;
      if (selectedMonth !== 'ALL' && !a.date.startsWith(selectedMonth)) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.topic} ${a.learningObjective} ${a.learningMethod} ${a.reflection} ${a.subjectName} ${a.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [semesterAgendas, selectedSubjectId, selectedClass, selectedMonth, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = filteredAgendas.length;
    const completed = filteredAgendas.filter((a) => a.status === 'Terlaksana').length;
    const pendingOrTask = total - completed;
    const totalPresent = filteredAgendas.reduce((acc, a) => acc + a.presentCount, 0);
    const avgPresent = total > 0 ? Math.round(totalPresent / total) : 0;
    return { total, completed, pendingOrTask, avgPresent };
  }, [filteredAgendas]);

  const formSubject = useMemo(
    () => teacher.subjects.find((s) => s.id === formSubjectId) || teacher.subjects[0],
    [teacher.subjects, formSubjectId]
  );

  // Sync formClass when formSubject changes in Create mode
  useEffect(() => {
    if (editingAgenda || !formSubject) return;
    if (!formClass || !formSubject.classes.includes(formClass)) {
      setFormClass(formSubject.classes[0] || '');
    }
  }, [editingAgenda, formSubject, formClass]);

  // Look up matching attendance session for the modal's subject + class + date
  const matchedAttendanceSession = useMemo(() => {
    if (!formSubject || !formClass || !formDate) return null;
    return (
      attendanceSessions.find(
        (s) =>
          s.teacherId === teacher.id &&
          s.subjectId === formSubject.id &&
          s.className === formClass &&
          s.date === formDate &&
          s.academicYear === academicYear &&
          s.semester === semester
      ) || null
    );
  }, [attendanceSessions, teacher.id, formSubject, formClass, formDate, academicYear, semester]);

  const applyAttendanceFromSession = (ses: AttendanceSession) => {
    const present = ses.presentCount + ses.lateCount;
    const absent = ses.sickCount + ses.permitCount + ses.alphaCount;
    setFormPresentCount(present);
    setFormAbsentCount(absent);
    setFormAttendanceSummary(
      `Hadir: ${ses.presentCount}, Terlambat: ${ses.lateCount}, Sakit: ${ses.sickCount}, Izin: ${ses.permitCount}, Alpha: ${ses.alphaCount}`
    );
    if (!formTopic.trim() && ses.topic) {
      setFormTopic(ses.topic);
    }
    if (!formTimeSlot.trim() && ses.timeSlot) {
      setFormTimeSlot(ses.timeSlot);
    }
  };

  const openAddModal = () => {
    const defaultSub =
      selectedSubjectId !== 'ALL'
        ? teacher.subjects.find((s) => s.id === selectedSubjectId) || teacher.subjects[0]
        : teacher.subjects[0];
    const defaultCls =
      selectedClass !== 'ALL' && defaultSub?.classes.includes(selectedClass)
        ? selectedClass
        : defaultSub?.classes[0] || '';
    const today = getTodayIso();

    const maxMeeting = semesterAgendas
      .filter((a) => a.subjectId === defaultSub?.id && a.className === defaultCls)
      .reduce((max, a) => (a.meetingNumber > max ? a.meetingNumber : max), 0);

    const matchingSes = attendanceSessions.find(
      (s) =>
        s.teacherId === teacher.id &&
        s.subjectId === defaultSub?.id &&
        s.className === defaultCls &&
        s.date === today &&
        s.academicYear === academicYear &&
        s.semester === semester
    );

    setEditingAgenda(null);
    setFormSubjectId(defaultSub?.id || '');
    setFormClass(defaultCls);
    setFormDate(today);
    setFormTimeSlot(matchingSes?.timeSlot || '');
    setFormMeetingNumber(matchingSes?.meetingNumber || maxMeeting + 1);
    setFormTopic(matchingSes?.topic || '');
    setFormObjective('');
    setFormMethod('');
    if (matchingSes) {
      setFormPresentCount(matchingSes.presentCount + matchingSes.lateCount);
      setFormAbsentCount(matchingSes.sickCount + matchingSes.permitCount + matchingSes.alphaCount);
      setFormAttendanceSummary(
        `Hadir: ${matchingSes.presentCount}, Terlambat: ${matchingSes.lateCount}, Sakit: ${matchingSes.sickCount}, Izin: ${matchingSes.permitCount}, Alpha: ${matchingSes.alphaCount}`
      );
    } else {
      setFormPresentCount(0);
      setFormAbsentCount(0);
      setFormAttendanceSummary('');
    }
    setFormReflection('');
    setFormStatus('Terlaksana');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (ag: TeachingAgenda) => {
    setEditingAgenda(ag);
    setFormSubjectId(ag.subjectId);
    setFormClass(ag.className);
    setFormDate(ag.date);
    setFormTimeSlot(ag.timeSlot);
    setFormMeetingNumber(ag.meetingNumber);
    setFormTopic(ag.topic);
    setFormObjective(ag.learningObjective);
    setFormMethod(ag.learningMethod);
    setFormPresentCount(ag.presentCount);
    setFormAbsentCount(ag.absentCount);
    setFormAttendanceSummary(ag.attendanceSummary);
    setFormReflection(ag.reflection);
    setFormStatus(ag.status);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubject) return;
    const cleanTopic = formTopic.trim();
    if (!cleanTopic) {
      setFormError('Materi pokok / topik pembelajaran wajib diisi.');
      return;
    }
    if (!formDate) {
      setFormError('Tanggal mengajar wajib diisi.');
      return;
    }
    const targetClass = formClass.trim() || formSubject.classes[0] || '-';

    setSubmitting(true);
    setFormError('');
    try {
      const id =
        editingAgenda?.id ||
        `ag-${teacher.id}-${formSubject.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await onSaveAgenda(
        {
          id,
          teacherId: teacher.id,
          teacherEmail: teacher.email.toLowerCase(),
          subjectId: editingAgenda ? editingAgenda.subjectId : formSubject.id,
          subjectName: editingAgenda ? editingAgenda.subjectName : formSubject.name,
          className: editingAgenda ? editingAgenda.className : targetClass,
          academicYear,
          semester,
          date: formDate,
          timeSlot: formTimeSlot.trim().slice(0, 60),
          meetingNumber: Math.max(1, Math.min(500, Math.round(formMeetingNumber || 1))),
          topic: cleanTopic.slice(0, 200),
          learningObjective: formObjective.trim().slice(0, 500),
          learningMethod: formMethod.trim().slice(0, 200),
          attendanceSummary: formAttendanceSummary.trim().slice(0, 200),
          presentCount: Math.max(0, Math.min(100, Math.round(formPresentCount || 0))),
          absentCount: Math.max(0, Math.min(100, Math.round(formAbsentCount || 0))),
          reflection: formReflection.trim().slice(0, 1000),
          status: formStatus,
        },
        Boolean(editingAgenda)
      );
      setModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan agenda mengajar. Periksa koneksi lalu coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredAgendas.length === 0) return;
    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'No',
      'Tanggal',
      'Pertemuan Ke',
      'Jam Pelajaran',
      'Mata Pelajaran',
      'Kelas',
      'Materi Pokok / Topik',
      'Tujuan / Aktivitas Pembelajaran',
      'Metode & Media',
      'Hadir',
      'Tidak Hadir',
      'Ringkasan Kehadiran',
      'Status KBM',
      'Refleksi & Tindak Lanjut',
    ];
    const rows = filteredAgendas.map((a, idx) =>
      [
        idx + 1,
        a.date,
        a.meetingNumber,
        a.timeSlot,
        a.subjectName,
        a.className,
        a.topic,
        a.learningObjective,
        a.learningMethod,
        a.presentCount,
        a.absentCount,
        a.attendanceSummary,
        a.status,
        a.reflection,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Agenda_Mengajar_${teacher.name.replace(/\s+/g, '_')}_${semester}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (teacher.subjects.length === 0) {
    return (
      <div className="bg-white/92 backdrop-blur-md p-8 rounded-2xl border border-white/80 shadow-sm text-center text-slate-600 text-sm">
        Belum ada mata pelajaran yang ditugaskan pada akun Anda. Hubungi Wakasek Kurikulum untuk menambahkan mata pelajaran.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Agenda Mengajar Harian
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jurnal pelaksanaan KBM, materi pokok, kehadiran, dan refleksi pembelajaran · Semester {semester} {academicYear}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredAgendas.length === 0}
              className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Agenda Mengajar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Mata Pelajaran
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Mata Pelajaran</option>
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
              <option value="ALL">Semua Kelas</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Bulan
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Bulan</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Status KBM
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TeachingAgendaStatus)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Status</option>
              <option value="Terlaksana">Terlaksana</option>
              <option value="Tugas Mandiri">Tugas Mandiri</option>
              <option value="Tertunda">Tertunda</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Cari Materi / Topik
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari materi atau catatan..."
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
            <span className="text-xs font-semibold text-slate-500">Total Agenda</span>
            <Calendar className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Pertemuan tercatat</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">KBM Terlaksana</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">{stats.completed}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Tatap muka efektif</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Tugas / Tertunda</span>
            <Clock className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.pendingOrTask}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Penugasan atau penjadwalan ulang</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Rata-rata Hadir</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.avgPresent}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Siswa per pertemuan</p>
        </div>
      </div>

      {/* Agendas Table / Journal List */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
        {filteredAgendas.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">
                Belum Ada Agenda Mengajar
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Catat jurnal mengajar harian setiap selesai mengajar untuk mendokumentasikan materi pokok, metode, kehadiran, dan refleksi pembelajaran.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Agenda Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-bold">Tanggal &amp; Jam</th>
                  <th className="py-3 px-4 font-bold">Mapel &amp; Kelas</th>
                  <th className="py-3 px-4 font-bold">Materi Pokok &amp; Tujuan</th>
                  <th className="py-3 px-4 font-bold">Kehadiran</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAgendas.map((ag) => {
                  const statusClass =
                    ag.status === 'Terlaksana'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : ag.status === 'Tugas Mandiri'
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200';

                  return (
                    <tr key={ag.id} className="hover:bg-slate-50/70 transition align-top">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 tabular-nums">{ag.date}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Pertemuan {ag.meetingNumber}
                          {ag.timeSlot ? ` · ${ag.timeSlot}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{ag.subjectName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">Kelas {ag.className}</div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[260px] max-w-md space-y-1">
                        <div className="font-bold text-slate-900">{ag.topic}</div>
                        {ag.learningObjective && (
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {ag.learningObjective}
                          </p>
                        )}
                        {ag.learningMethod && (
                          <p className="text-[11px] text-slate-500">
                            Metode: {ag.learningMethod}
                          </p>
                        )}
                        {ag.reflection && (
                          <p className="text-[11px] text-slate-500 italic">
                            Refleksi: {ag.reflection}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[140px]">
                        <div className="font-bold text-slate-800 tabular-nums">
                          {ag.presentCount} Hadir · {ag.absentCount} Tidak Hadir
                        </div>
                        {ag.attendanceSummary && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {ag.attendanceSummary}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${statusClass}`}
                        >
                          {ag.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(ag)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                            title="Edit agenda mengajar"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === ag.id ? (
                            <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-1 rounded-lg">
                              <button
                                type="button"
                                disabled={deletingId === ag.id}
                                onClick={async () => {
                                  setDeletingId(ag.id);
                                  try {
                                    await onDeleteAgenda(ag.id);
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
                              onClick={() => setConfirmDeleteId(ag.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                              title="Hapus agenda mengajar"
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

      {/* Modal Tambah / Edit Agenda Mengajar */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-6">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">
                  {editingAgenda ? 'Edit Agenda Mengajar' : 'Tambah Agenda Mengajar'}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Semester {semester} {academicYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mata Pelajaran *</label>
                  <select
                    value={formSubjectId}
                    disabled={Boolean(editingAgenda)}
                    onChange={(e) => setFormSubjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold disabled:opacity-60 focus:outline-none focus:border-emerald-500"
                  >
                    {teacher.subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kelas *</label>
                  <select
                    value={formClass}
                    disabled={Boolean(editingAgenda)}
                    onChange={(e) => setFormClass(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold disabled:opacity-60 focus:outline-none focus:border-emerald-500"
                  >
                    {(formSubject?.classes || []).map((cls) => (
                      <option key={cls} value={cls}>
                        Kelas {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pertemuan Ke</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={formMeetingNumber}
                    onChange={(e) => setFormMeetingNumber(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-center tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jam Pelajaran</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={formTimeSlot}
                    onChange={(e) => setFormTimeSlot(e.target.value)}
                    placeholder="Jam 1-2 (07.00)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status KBM</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TeachingAgendaStatus)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Terlaksana">Terlaksana</option>
                    <option value="Tugas Mandiri">Tugas Mandiri</option>
                    <option value="Tertunda">Tertunda</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Materi Pokok / Topik Pembelajaran *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  placeholder="Contoh: Persamaan Linear Dua Variabel (SPLDV)"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tujuan / Aktivitas Pembelajaran
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={formObjective}
                    onChange={(e) => setFormObjective(e.target.value)}
                    placeholder="Uraian kompetensi atau aktivitas siswa..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Metode &amp; Media Pembelajaran
                  </label>
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={formMethod}
                    onChange={(e) => setFormMethod(e.target.value)}
                    placeholder="Contoh: Diskusi kelompok, LKPD, Presentasi"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Attendance integration */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    Rekap Kehadiran Siswa Pertemuan Ini
                  </span>
                  {matchedAttendanceSession && (
                    <button
                      type="button"
                      onClick={() => applyAttendanceFromSession(matchedAttendanceSession)}
                      className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sinkronkan dari Absensi ({matchedAttendanceSession.date})</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Hadir</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formPresentCount}
                      onChange={(e) => setFormPresentCount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-center font-bold tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Tidak Hadir (S/I/A)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formAbsentCount}
                      onChange={(e) => setFormAbsentCount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-center font-bold tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Ringkasan Keterangan Hadir
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={formAttendanceSummary}
                      onChange={(e) => setFormAttendanceSummary(e.target.value)}
                      placeholder="Contoh: Hadir 32, Sakit 1 (Budi)"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Refleksi, Kendala &amp; Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={formReflection}
                  onChange={(e) => setFormReflection(e.target.value)}
                  placeholder="Catatan perkembangan belajar siswa atau rencana pertemuan berikutnya..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center gap-1.5 transition"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingAgenda ? 'Simpan Perubahan' : 'Simpan Agenda'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
