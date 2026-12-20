import React, { useState } from 'react';
import {
  ChecklistItem,
  Submission,
  Teacher,
  VerificationStatus,
} from '../types';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  Search,
  Users,
} from 'lucide-react';

interface WakasekDashboardProps {
  teachers: Teacher[];
  checklistItems: ChecklistItem[];
  submissions: Submission[];
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
  wakasekRoleTitle: string;
  currentUserEmail?: string;
  schoolName: string;
  onSelectSubmissionForReview: (
    submission: Submission,
    teacher: Teacher,
    subject: { id: string; name: string; classes: string[] }
  ) => void;
}

export const WakasekDashboard: React.FC<WakasekDashboardProps> = ({
  teachers,
  checklistItems,
  submissions,
  academicYear,
  semester,
  wakasekName,
  wakasekNip,
  wakasekRoleTitle,
  currentUserEmail,
  schoolName,
  onSelectSubmissionForReview,
}) => {
  // Checklist / Administrasi filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('all');

  // Filter submissions for current academic year & semester
  const currentSubmissions = submissions.filter(
    (s) => s.academicYear === academicYear && s.semester === semester
  );

  // Compute checklist metrics
  const totalTeachers = teachers.length;
  const teacherSubjects: {
    teacher: Teacher;
    subject: { id: string; name: string; classes: string[] };
  }[] = [];
  teachers.forEach((t) => {
    t.subjects.forEach((sub) => {
      teacherSubjects.push({ teacher: t, subject: sub });
    });
  });

  const totalPossibleItems = teacherSubjects.length * checklistItems.length;
  let totalApproved = 0;
  let totalPending = 0;
  let totalRevision = 0;

  teacherSubjects.forEach((ts) => {
    checklistItems.forEach((item) => {
      const sub = currentSubmissions.find(
        (s) =>
          s.teacherId === ts.teacher.id &&
          s.subjectId === ts.subject.id &&
          s.checklistItemId === item.id
      );
      if (sub) {
        if (sub.status === 'Disetujui') totalApproved++;
        if (sub.status === 'Menunggu Verifikasi') totalPending++;
        if (sub.status === 'Perlu Revisi') totalRevision++;
      }
    });
  });

  const overallPercentage =
    totalPossibleItems > 0 ? Math.round((totalApproved / totalPossibleItems) * 100) : 0;

  // Filter teacher subjects based on search & filter
  const filteredTeacherSubjects = teacherSubjects.filter((ts) => {
    const matchesSearch =
      ts.teacher.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ts.subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ts.teacher.nip.includes(searchTerm);

    const matchesTeacher = selectedTeacherId === 'all' || ts.teacher.id === selectedTeacherId;
    if (!matchesSearch || !matchesTeacher) return false;

    if (statusFilter !== 'all') {
      const hasMatchingStatus = checklistItems.some((item) => {
        const sub = currentSubmissions.find(
          (s) =>
            s.teacherId === ts.teacher.id &&
            s.subjectId === ts.subject.id &&
            s.checklistItemId === item.id
        );
        const status = sub ? sub.status : 'Belum Upload';
        return status === statusFilter;
      });
      return hasMatchingStatus;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 md:p-8 text-white shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <img
              src="/assets/aistudio/logo_sekolah_transparan.png"
              alt={`Logo ${schoolName}`}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-lg shrink-0"
            />
            <div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                Pemantauan Kelengkapan Kurikulum ({semester} {academicYear})
              </h2>
              <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                Pantau progres kelengkapan perangkat ajar dan status verifikasi administrasi seluruh guru pengampu.
              </p>
            </div>
          </div>
          <div className="bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700/80 text-xs shrink-0 max-w-xs">
            <span className="text-slate-400 block mb-0.5">{wakasekRoleTitle}:</span>
            <span className="font-bold text-white block text-sm truncate">{wakasekName}</span>
            <span className="text-emerald-300 font-mono text-[11px] block">NIP. {wakasekNip}</span>
            {currentUserEmail && (
              <span className="text-slate-400 text-[11px] block mt-0.5 truncate">
                {currentUserEmail}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Checklist Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Rata-rata Kelengkapan
            </p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {overallPercentage}%
            </h3>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5" /> {totalApproved} dari {totalPossibleItems}{' '}
              dokumen disetujui
            </p>
          </div>
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100">
            <BarChart3 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Menunggu Verifikasi
            </p>
            <h3 className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {totalPending}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Perlu ditinjau segera</p>
          </div>
          <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Perlu Revisi
            </p>
            <h3 className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
              {totalRevision}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Catatan perbaikan dikirim</p>
          </div>
          <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 border border-rose-100">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/92 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Total Guru &amp; Mapel
            </p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {teacherSubjects.length}
            </h3>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Dari {totalTeachers} guru pengampu
            </p>
          </div>
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white/92 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-white/80 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama guru, NIP, atau mapel..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center space-x-2 text-xs text-slate-600">
            <span>Guru:</span>
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="all">Semua Guru ({teachers.length})</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2 text-xs text-slate-600">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="all">Semua Status</option>
              <option value="Disetujui">Disetujui</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Perlu Revisi">Perlu Revisi</option>
              <option value="Belum Upload">Belum Upload</option>
            </select>
          </div>
        </div>
      </div>

      {/* Teacher Subjects Table */}
      <div className="bg-white/92 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-base">
            Daftar Pengampu &amp; Kelengkapan Administrasi
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            Menampilkan {filteredTeacherSubjects.length} dari {teacherSubjects.length} pengampu
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                <th className="py-3.5 px-6">Guru Pengampu</th>
                <th className="py-3.5 px-6">Mata Pelajaran &amp; Kelas</th>
                <th className="py-3.5 px-6">Status Dokumen</th>
                <th className="py-3.5 px-6">Progress</th>
                <th className="py-3.5 px-6 text-right">Aksi Peninjauan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredTeacherSubjects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Tidak ada data guru atau mapel yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredTeacherSubjects.map((ts) => {
                  let approvedCount = 0;
                  let pendingCount = 0;
                  let revisionCount = 0;

                  checklistItems.forEach((item) => {
                    const sub = currentSubmissions.find(
                      (s) =>
                        s.teacherId === ts.teacher.id &&
                        s.subjectId === ts.subject.id &&
                        s.checklistItemId === item.id
                    );
                    if (sub) {
                      if (sub.status === 'Disetujui') approvedCount++;
                      if (sub.status === 'Menunggu Verifikasi') pendingCount++;
                      if (sub.status === 'Perlu Revisi') revisionCount++;
                    }
                  });

                  const percent =
                    checklistItems.length > 0
                      ? Math.round((approvedCount / checklistItems.length) * 100)
                      : 0;

                  return (
                    <tr
                      key={`${ts.teacher.id}-${ts.subject.id}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900">{ts.teacher.name}</div>
                        <div className="text-xs text-slate-500">NIP: {ts.teacher.nip}</div>
                      </td>

                      <td className="py-4 px-6">
                        <div className="font-medium text-slate-800">{ts.subject.name}</div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {ts.subject.classes.map((cls) => (
                            <span
                              key={cls}
                              className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium border border-slate-200"
                            >
                              {cls}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-4 px-6">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                            title="Disetujui"
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />{' '}
                            {approvedCount} Disetujui
                          </span>
                          {pendingCount > 0 && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200"
                              title="Menunggu Verifikasi"
                            >
                              <Clock className="w-3 h-3 mr-1 text-amber-600" /> {pendingCount}{' '}
                              Menunggu
                            </span>
                          )}
                          {revisionCount > 0 && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
                              title="Perlu Revisi"
                            >
                              <AlertTriangle className="w-3 h-3 mr-1 text-rose-600" />{' '}
                              {revisionCount} Revisi
                            </span>
                          )}
                          {approvedCount === 0 && pendingCount === 0 && revisionCount === 0 && (
                            <span className="text-xs text-slate-400 italic">
                              Belum ada unggahan
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-6 min-w-[160px]">
                        <div className="flex items-center justify-between text-xs font-semibold mb-1 tabular-nums">
                          <span
                            className={
                              percent === 100 ? 'text-emerald-600' : 'text-slate-700'
                            }
                          >
                            {percent}%
                          </span>
                          <span className="text-slate-400">
                            {approvedCount}/{checklistItems.length}
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 rounded-full ${
                              percent === 100
                                ? 'bg-emerald-500'
                                : percent > 50
                                ? 'bg-teal-500'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const firstSub =
                              currentSubmissions.find(
                                (s) =>
                                  s.teacherId === ts.teacher.id &&
                                  s.subjectId === ts.subject.id
                              ) || {
                                id: `dummy-${ts.teacher.id}-${ts.subject.id}`,
                                teacherId: ts.teacher.id,
                                teacherName: ts.teacher.name,
                                subjectId: ts.subject.id,
                                subjectName: `${ts.subject.name} (${ts.subject.classes[0]})`,
                                className: ts.subject.classes[0],
                                academicYear,
                                semester,
                                checklistItemId: checklistItems[0].id,
                                status: 'Belum Upload' as VerificationStatus,
                              };
                            onSelectSubmissionForReview(firstSub, ts.teacher, ts.subject);
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-emerald-600 text-white text-xs font-medium rounded-xl shadow-sm transition whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Tinjau Checklist</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
