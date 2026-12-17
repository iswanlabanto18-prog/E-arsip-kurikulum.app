import React, { useMemo, useState } from 'react';
import {
  HomeroomStudent,
  Student,
  StudentGrade,
  SubjectCatalogEntry,
  Teacher,
  getTeacherHomeroomClass,
} from '../types';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Search,
  Table2,
  Users,
  X,
} from 'lucide-react';

interface HomeroomLedgerPanelProps {
  teacher: Teacher;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  subjectCatalog: SubjectCatalogEntry[];
  schoolStudents: Student[];
  homeroomStudents: HomeroomStudent[];
  classGrades: StudentGrade[];
}

type ScoreComponentKey =
  | 'finalGrade'
  | 'dailyScore'
  | 'formativeScore'
  | 'midtermScore'
  | 'finalScore';

type LedgerSortKey = 'name' | 'rank' | 'nis';

interface SubjectColumn {
  key: string;
  teacherId: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
}

interface LedgerStudentRow {
  rowKey: string;
  nis: string;
  name: string;
  gender: 'L' | 'P';
  sickDays?: number;
  permitDays?: number;
  alphaDays?: number;
}

const SCORE_MODE_LABELS: Record<ScoreComponentKey, string> = {
  finalGrade: 'Nilai Akhir (Rapor)',
  dailyScore: 'Tugas / Harian',
  formativeScore: 'UH / Formatif',
  midtermScore: 'PTS / STS',
  finalScore: 'PAS / SAS',
};

export const HomeroomLedgerPanel: React.FC<HomeroomLedgerPanelProps> = ({
  teacher,
  academicYear,
  semester,
  subjectCatalog,
  schoolStudents,
  homeroomStudents,
  classGrades,
}) => {
  const homeroomClass = getTeacherHomeroomClass(teacher);
  const normalizedClass = homeroomClass.trim().toLowerCase();

  const [scoreMode, setScoreMode] = useState<ScoreComponentKey>('finalGrade');
  const [sortBy, setSortBy] = useState<LedgerSortKey>('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCellDetail, setSelectedCellDetail] = useState<{
    student: LedgerStudentRow;
    subject: SubjectColumn;
    grade: StudentGrade;
  } | null>(null);

  // Filter grades strictly for this homeroom class & active academicYear + semester
  const periodGrades = useMemo(
    () =>
      classGrades.filter(
        (g) =>
          g.className.trim().toLowerCase() === normalizedClass &&
          g.academicYear === academicYear &&
          g.semester === semester
      ),
    [classGrades, normalizedClass, academicYear, semester]
  );

  // Build subject columns from subjectCatalog (all subjects taught in this class, even if 0 grades input)
  // plus any extra subject present in periodGrades
  const subjectColumns = useMemo<SubjectColumn[]>(() => {
    const colMap = new Map<string, SubjectColumn>();
    const byNameSet = new Set<string>();

    const effectiveCatalog: SubjectCatalogEntry[] =
      subjectCatalog.length > 0
        ? subjectCatalog
        : [
            {
              teacherId: teacher.id,
              teacherName: teacher.name,
              position: teacher.position || 'Wali Kelas',
              homeroomClass: teacher.homeroomClass || '',
              subjects: teacher.subjects,
              visibility: 'school',
            },
          ];

    effectiveCatalog.forEach((entry) => {
      entry.subjects.forEach((sub) => {
        const teachesClass = sub.classes.some(
          (cls) => cls.trim().toLowerCase() === normalizedClass
        );
        if (!teachesClass) return;

        const key = `${entry.teacherId}::${sub.id}`;
        if (!colMap.has(key)) {
          colMap.set(key, {
            key,
            teacherId: entry.teacherId,
            teacherName: entry.teacherName,
            subjectId: sub.id,
            subjectName: sub.name,
          });
          byNameSet.add(sub.name.trim().toLowerCase());
        }
      });
    });

    periodGrades.forEach((g) => {
      const key = `${g.teacherId}::${g.subjectId}`;
      const normSubName = g.subjectName.trim().toLowerCase();
      if (!colMap.has(key) && !byNameSet.has(normSubName)) {
        const matchedCatalog = effectiveCatalog.find((e) => e.teacherId === g.teacherId);
        colMap.set(key, {
          key,
          teacherId: g.teacherId,
          teacherName: matchedCatalog?.teacherName || `Guru ${g.subjectName}`,
          subjectId: g.subjectId,
          subjectName: g.subjectName,
        });
        byNameSet.add(normSubName);
      }
    });

    return Array.from(colMap.values()).sort((a, b) =>
      a.subjectName.localeCompare(b.subjectName)
    );
  }, [subjectCatalog, teacher, normalizedClass, periodGrades]);

  // Build unified student roster for homeroomClass from schoolStudents + homeroomStudents + periodGrades
  const ledgerStudents = useMemo<LedgerStudentRow[]>(() => {
    const rows: LedgerStudentRow[] = [];
    const nisIndex = new Map<string, number>();
    const nameIndex = new Map<string, number>();

    const upsertStudent = (incoming: {
      nis: string;
      name: string;
      gender?: 'L' | 'P';
      sickDays?: number;
      permitDays?: number;
      alphaDays?: number;
    }) => {
      const cleanName = incoming.name.trim();
      if (!cleanName) return;
      const cleanNis = incoming.nis.trim();
      const normName = cleanName.toLowerCase();

      let existingIdx: number | undefined;
      if (cleanNis && nisIndex.has(cleanNis)) {
        existingIdx = nisIndex.get(cleanNis);
      } else if (nameIndex.has(normName)) {
        existingIdx = nameIndex.get(normName);
      }

      if (existingIdx !== undefined) {
        const prev = rows[existingIdx];
        if (!prev.nis && cleanNis) {
          prev.nis = cleanNis;
          nisIndex.set(cleanNis, existingIdx);
        }
        if (incoming.sickDays !== undefined) prev.sickDays = incoming.sickDays;
        if (incoming.permitDays !== undefined) prev.permitDays = incoming.permitDays;
        if (incoming.alphaDays !== undefined) prev.alphaDays = incoming.alphaDays;
        return;
      }

      const idx = rows.length;
      rows.push({
        rowKey: cleanNis ? `nis-${cleanNis}-${idx}` : `name-${normName}-${idx}`,
        nis: cleanNis,
        name: cleanName,
        gender: incoming.gender === 'P' ? 'P' : 'L',
        sickDays: incoming.sickDays,
        permitDays: incoming.permitDays,
        alphaDays: incoming.alphaDays,
      });
      if (cleanNis) nisIndex.set(cleanNis, idx);
      nameIndex.set(normName, idx);
    };

    schoolStudents
      .filter(
        (s) =>
          s.className.trim().toLowerCase() === normalizedClass && s.status === 'Aktif'
      )
      .forEach((s) =>
        upsertStudent({
          nis: s.nis,
          name: s.name,
          gender: s.gender,
        })
      );

    homeroomStudents
      .filter(
        (s) =>
          s.className.trim().toLowerCase() === normalizedClass &&
          s.academicYear === academicYear &&
          s.semester === semester
      )
      .forEach((s) =>
        upsertStudent({
          nis: s.nis,
          name: s.name,
          gender: s.gender,
          sickDays: s.sickDays,
          permitDays: s.permitDays,
          alphaDays: s.alphaDays,
        })
      );

    periodGrades.forEach((g) =>
      upsertStudent({
        nis: g.nis,
        name: g.studentName,
      })
    );

    return rows;
  }, [schoolStudents, homeroomStudents, periodGrades, normalizedClass, academicYear, semester]);

  // Helper to match a grade record for a given student & subject column
  const findGrade = (
    student: LedgerStudentRow,
    subject: SubjectColumn
  ): StudentGrade | undefined => {
    const cleanNis = student.nis.trim();
    const normName = student.name.trim().toLowerCase();
    const normSubjectName = subject.subjectName.trim().toLowerCase();

    return periodGrades.find((g) => {
      const subjectMatch =
        (g.teacherId === subject.teacherId && g.subjectId === subject.subjectId) ||
        g.subjectName.trim().toLowerCase() === normSubjectName;
      if (!subjectMatch) return false;

      if (cleanNis && g.nis.trim() && cleanNis === g.nis.trim()) return true;
      return g.studentName.trim().toLowerCase() === normName;
    });
  };

  // Compute complete ledger rows + ranks
  const computedRows = useMemo(() => {
    const raw = ledgerStudents.map((student) => {
      const cells: Record<string, StudentGrade | null> = {};
      let sum = 0;
      let filledCount = 0;

      subjectColumns.forEach((col) => {
        const grade = findGrade(student, col) || null;
        cells[col.key] = grade;
        if (grade) {
          sum += grade[scoreMode];
          filledCount += 1;
        }
      });

      const average =
        filledCount > 0 ? Number((sum / filledCount).toFixed(1)) : null;

      return {
        student,
        cells,
        filledCount,
        totalScore: filledCount > 0 ? sum : null,
        average,
        rank: null as number | null,
      };
    });

    // Compute dense/competition ranking across students who have >= 1 grade
    const rankedSorted = [...raw]
      .filter((r) => r.average !== null)
      .sort((a, b) => (b.average ?? 0) - (a.average ?? 0));

    let currentRank = 0;
    let prevAvg: number | null = null;
    rankedSorted.forEach((item, idx) => {
      if (item.average !== prevAvg) {
        currentRank = idx + 1;
        prevAvg = item.average;
      }
      item.rank = currentRank;
    });

    return raw;
  }, [ledgerStudents, subjectColumns, periodGrades, scoreMode]);

  // Subject stats (which teachers have input vs still empty)
  const subjectStats = useMemo(() => {
    return subjectColumns.map((col) => {
      let filled = 0;
      let sum = 0;
      computedRows.forEach((row) => {
        const g = row.cells[col.key];
        if (g) {
          filled += 1;
          sum += g[scoreMode];
        }
      });
      const avg = filled > 0 ? Number((sum / filled).toFixed(1)) : null;
      return {
        col,
        filled,
        total: computedRows.length,
        avg,
      };
    });
  }, [subjectColumns, computedRows, scoreMode]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? computedRows.filter(
          (r) =>
            r.student.name.toLowerCase().includes(q) ||
            r.student.nis.toLowerCase().includes(q)
        )
      : computedRows;

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'rank') {
        if (a.average === null && b.average === null) {
          return a.student.name.localeCompare(b.student.name);
        }
        if (a.average === null) return 1;
        if (b.average === null) return -1;
        if (b.average !== a.average) return b.average - a.average;
        return a.student.name.localeCompare(b.student.name);
      }
      if (sortBy === 'nis') {
        return (a.student.nis || 'zzz').localeCompare(b.student.nis || 'zzz');
      }
      return a.student.name.localeCompare(b.student.name);
    });
    return sorted;
  }, [computedRows, searchQuery, sortBy]);

  const filledSubjectTeacherCount = subjectStats.filter((s) => s.filled > 0).length;
  const emptySubjectTeacherCount = subjectStats.filter((s) => s.filled === 0).length;
  const classOverallAvg = useMemo(() => {
    const valid = computedRows.filter((r) => r.average !== null);
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, r) => acc + (r.average ?? 0), 0);
    return Number((sum / valid.length).toFixed(1));
  }, [computedRows]);

  const handleExportLegerCsv = () => {
    const escapeCell = (val: string | number | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      'L/P',
      ...subjectColumns.map((c) => `${c.subjectName} (${c.teacherName})`),
      'Mapel Terisi',
      'Jumlah Nilai',
      'Rata-rata',
      'Peringkat',
    ];

    const dataRows = visibleRows.map((r, idx) => [
      idx + 1,
      r.student.nis || '-',
      r.student.name,
      r.student.gender,
      // Leave blank "" when teacher has NOT input grade yet
      ...subjectColumns.map((col) => {
        const g = r.cells[col.key];
        return g ? g[scoreMode] : '';
      }),
      `${r.filledCount}/${subjectColumns.length}`,
      r.totalScore ?? '',
      r.average ?? '',
      r.rank ?? '',
    ]);

    const avgFooter = [
      '',
      '',
      'Rata-rata Mata Pelajaran',
      '',
      ...subjectStats.map((s) => (s.avg !== null ? s.avg : '')),
      '',
      '',
      classOverallAvg ?? '',
      '',
    ];

    const statusFooter = [
      '',
      '',
      'Status Input Guru',
      '',
      ...subjectStats.map((s) =>
        s.filled === 0 ? 'Belum Input' : `${s.filled}/${s.total} Terisi`
      ),
      '',
      '',
      '',
      '',
    ];

    const csv =
      '\uFEFF' +
      [headers, ...dataRows, avgFooter, statusFooter]
        .map((row) => row.map(escapeCell).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Leger_Nilai_${homeroomClass.replace(/\s+/g, '_')}_${semester}_${academicYear.replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white/92 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-sm border border-white/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
              <Table2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Data Leger Nilai Gabungan • Kelas {homeroomClass}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekap otomatis gabungan nilai dari seluruh guru mata pelajaran Tahun Ajaran{' '}
                <strong>{academicYear}</strong> Semester <strong>{semester}</strong>. Guru yang belum menginput otomatis terbaca kosong (<code>—</code>).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportLegerCsv}
            disabled={visibleRows.length === 0 || subjectColumns.length === 0}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition shrink-0 self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Leger Nilai (.CSV)</span>
          </button>
        </div>

        {/* Filter & Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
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
                placeholder="Ketik nama atau NIS siswa..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Komponen Nilai Ditampilkan
            </label>
            <select
              value={scoreMode}
              onChange={(e) => setScoreMode(e.target.value as ScoreComponentKey)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            >
              {(Object.keys(SCORE_MODE_LABELS) as ScoreComponentKey[]).map((key) => (
                <option key={key} value={key}>
                  {SCORE_MODE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Urutkan Data Leger
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LedgerSortKey)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            >
              <option value="name">Nama Siswa (A - Z)</option>
              <option value="rank">Peringkat / Rata-rata Tertinggi</option>
              <option value="nis">NIS Siswa</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Siswa Kelas {homeroomClass}</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{computedRows.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Terdaftar pada leger kelas</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Mapel Sudah Input</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">
            {filledSubjectTeacherCount} / {subjectColumns.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Mata pelajaran terisi di leger</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Belum Input Guru</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700">{emptySubjectTeacherCount}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Terbaca kosong di leger</p>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">Rata-rata Kelas</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-indigo-700">
            {classOverallAvg !== null ? classOverallAvg : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Dari mapel yang sudah terisi</p>
        </div>
      </div>

      {/* Subject Teacher Input Status Strip */}
      {subjectStats.length > 0 && (
        <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-600" />
              <span>Status Input Nilai per Mata Pelajaran ({homeroomClass})</span>
            </h4>
            <span className="text-[11px] text-slate-500">
              Otomatis sinkron dari input guru mapel
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {subjectStats.map(({ col, filled, total, avg }) => {
              const isEmpty = filled === 0;
              const isFull = total > 0 && filled >= total;
              return (
                <div
                  key={col.key}
                  className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                    isEmpty
                      ? 'bg-slate-50/80 border-slate-200'
                      : isFull
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate" title={col.subjectName}>
                        {col.subjectName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate" title={col.teacherName}>
                        {col.teacherName}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border ${
                        isEmpty
                          ? 'bg-white text-slate-500 border-slate-200'
                          : isFull
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {isEmpty ? 'Belum Input' : isFull ? 'Lengkap' : 'Sebagian'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-black/5">
                    <span className="text-slate-600">
                      Terisi: <strong>{filled}</strong>/{total}
                    </span>
                    <span className="text-slate-600">
                      Rata-rata: <strong>{avg !== null ? avg : '—'}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Leger Matrix Table */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl border border-white/80 shadow-sm overflow-hidden">
        {subjectColumns.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="font-bold text-slate-800 text-sm">
              Belum Ada Mata Pelajaran Terdaftar untuk Kelas {homeroomClass}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Mata pelajaran akan muncul otomatis sesuai penugasan guru yang mengampu kelas{' '}
              <strong>{homeroomClass}</strong> atau dari nilai yang sudah diinput oleh guru mapel.
            </p>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="font-bold text-slate-800 text-sm">
              Belum Ada Siswa untuk Kelas {homeroomClass}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Data siswa kelas <strong>{homeroomClass}</strong> dikelola melalui menu <strong>Data Siswa</strong> pada dasbor Admin agar tampil otomatis di leger nilai.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 text-[11px]">
                  <th className="py-3 px-3 font-bold text-center sticky left-0 bg-slate-100 z-20 border-r border-slate-200 w-10">
                    No
                  </th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap border-r border-slate-200">
                    NIS
                  </th>
                  <th className="py-3 px-4 font-bold min-w-[190px] sticky left-10 bg-slate-100 z-20 border-r border-slate-200">
                    Nama Lengkap Siswa
                  </th>
                  <th className="py-3 px-2 font-bold text-center border-r border-slate-200">
                    L/P
                  </th>

                  {subjectColumns.map((col) => (
                    <th
                      key={col.key}
                      className="py-2.5 px-3 font-bold text-center min-w-[115px] border-r border-slate-200"
                      title={`${col.subjectName} — Pengampu: ${col.teacherName}`}
                    >
                      <div className="text-slate-900 leading-tight">{col.subjectName}</div>
                      <div className="text-[10px] font-medium text-slate-500 truncate max-w-[120px] mx-auto mt-0.5">
                        {col.teacherName}
                      </div>
                    </th>
                  ))}

                  <th className="py-3 px-3 font-bold text-center bg-sky-50/80 text-sky-900 border-r border-slate-200 whitespace-nowrap">
                    Terisi
                  </th>
                  <th className="py-3 px-3 font-bold text-center bg-indigo-50/80 text-indigo-900 border-r border-slate-200 whitespace-nowrap">
                    Jumlah
                  </th>
                  <th className="py-3 px-3 font-bold text-center bg-emerald-50/80 text-emerald-900 border-r border-slate-200 whitespace-nowrap">
                    Rata-rata
                  </th>
                  <th className="py-3 px-3 font-bold text-center bg-amber-50/80 text-amber-900 whitespace-nowrap">
                    Peringkat
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((row, idx) => (
                  <tr key={row.student.rowKey} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 text-center text-slate-500 font-semibold sticky left-0 bg-white z-10 border-r border-slate-100">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap border-r border-slate-100">
                      {row.student.nis || '-'}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900 sticky left-10 bg-white z-10 border-r border-slate-100">
                      {row.student.name}
                    </td>
                    <td className="py-2.5 px-2 text-center border-r border-slate-100">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          row.student.gender === 'P'
                            ? 'bg-pink-50 text-pink-700'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {row.student.gender}
                      </span>
                    </td>

                    {subjectColumns.map((col) => {
                      const g = row.cells[col.key];
                      if (!g) {
                        return (
                          <td
                            key={col.key}
                            className="py-2.5 px-3 text-center bg-slate-50/50 text-slate-300 border-r border-slate-100 select-none"
                            title={`Belum diinput oleh ${col.teacherName}`}
                          >
                            —
                          </td>
                        );
                      }

                      const score = g[scoreMode];
                      const isBelowKkm = score < g.kkm;
                      return (
                        <td
                          key={col.key}
                          className="py-2.5 px-3 text-center border-r border-slate-100"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCellDetail({
                                student: row.student,
                                subject: col,
                                grade: g,
                              })
                            }
                            className={`px-2 py-0.5 rounded-lg font-extrabold text-xs inline-flex items-center gap-1 transition hover:ring-2 hover:ring-offset-1 ${
                              isBelowKkm
                                ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:ring-rose-300'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:ring-emerald-300'
                            }`}
                            title={`Klik untuk detail nilai ${col.subjectName} (${col.teacherName})`}
                          >
                            <span>{score}</span>
                            {isBelowKkm && (
                              <span className="text-[9px] font-bold text-rose-500">!</span>
                            )}
                          </button>
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-3 text-center bg-sky-50/40 font-semibold text-sky-800 border-r border-slate-100 whitespace-nowrap">
                      {row.filledCount}/{subjectColumns.length}
                    </td>
                    <td className="py-2.5 px-3 text-center bg-indigo-50/40 font-bold text-indigo-900 border-r border-slate-100">
                      {row.totalScore !== null ? row.totalScore : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2.5 px-3 text-center bg-emerald-50/40 font-extrabold text-emerald-800 border-r border-slate-100">
                      {row.average !== null ? row.average : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2.5 px-3 text-center bg-amber-50/40 font-bold text-amber-900">
                      {row.rank !== null ? (
                        <span className="px-2 py-0.5 bg-amber-100 border border-amber-200 rounded-md">
                          #{row.rank}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Footer: Subject averages */}
              <tfoot>
                <tr className="bg-slate-100/90 border-t-2 border-slate-200 font-bold text-slate-800 text-[11px]">
                  <td colSpan={4} className="py-3 px-4 text-right border-r border-slate-200">
                    Rata-rata Mata Pelajaran:
                  </td>
                  {subjectStats.map(({ col, avg }) => (
                    <td
                      key={col.key}
                      className="py-3 px-3 text-center border-r border-slate-200"
                    >
                      {avg !== null ? (
                        <span className="text-slate-900">{avg}</span>
                      ) : (
                        <span className="text-slate-400 font-normal italic">Kosong</span>
                      )}
                    </td>
                  ))}
                  <td className="py-3 px-3 text-center border-r border-slate-200">—</td>
                  <td className="py-3 px-3 text-center border-r border-slate-200">—</td>
                  <td className="py-3 px-3 text-center text-emerald-800 border-r border-slate-200">
                    {classOverallAvg !== null ? classOverallAvg : '—'}
                  </td>
                  <td className="py-3 px-3 text-center">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Info legend */}
      <div className="bg-white/85 backdrop-blur-md px-4 py-3 rounded-xl border border-white/80 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            Tanda <strong>—</strong> menandakan guru mapel belum menginput nilai siswa tersebut. Klik angka nilai mana saja untuk melihat rincian Tugas, UH / Formatif, PTS, PAS, dan catatan guru pengampu.
          </span>
        </div>
      </div>

      {/* Detail Modal when clicking a filled grade cell */}
      {selectedCellDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">
                  Detail Nilai • {selectedCellDetail.subject.subjectName}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedCellDetail.student.name} ({homeroomClass})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCellDetail(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Guru Pengampu:</span>
                  <span className="font-bold text-slate-900">
                    {selectedCellDetail.subject.teacherName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">NIS / Siswa:</span>
                  <span className="font-bold text-slate-900">
                    {selectedCellDetail.student.nis || '-'} • {selectedCellDetail.student.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Batas KKTP:</span>
                  <span className="font-bold text-slate-900">
                    {selectedCellDetail.grade.kkm}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold">Tugas</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedCellDetail.grade.dailyScore}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold">UH / Formatif</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedCellDetail.grade.formativeScore}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold">PTS</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedCellDetail.grade.midtermScore}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold">PAS</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedCellDetail.grade.finalScore}
                  </div>
                </div>
                <div
                  className={`p-2.5 rounded-xl border ${
                    selectedCellDetail.grade.finalGrade >= selectedCellDetail.grade.kkm
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <div className="text-[10px] font-semibold">Akhir</div>
                  <div className="text-sm font-extrabold mt-0.5">
                    {selectedCellDetail.grade.finalGrade}
                  </div>
                </div>
              </div>

              {selectedCellDetail.grade.notes && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                  <span className="font-bold text-amber-900 block mb-1">
                    Catatan Guru Pengampu:
                  </span>
                  <p className="text-slate-700 leading-relaxed">
                    {selectedCellDetail.grade.notes}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedCellDetail(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
