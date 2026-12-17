import React, { useEffect, useState } from 'react';
import {
  AttendanceSession,
  Teacher,
  TeachingAgenda,
  Submission,
  SubmissionFile,
  ChecklistItem,
  VerificationStatus,
  HomeroomStudent,
  Student,
  StudentGrade,
  SubjectCatalogEntry,
  getSubmissionFiles,
  getTeacherPosition,
  isHomeroomTeacher,
  getTeacherHomeroomClass,
} from '../types';
import { FilePreviewModal } from './FilePreviewModal';
import { HomeroomLedgerPanel } from './HomeroomLedgerPanel';
import { StudentDataPanel } from './StudentDataPanel';
import { JournalSubTab, TeacherJournalPanel } from './TeacherJournalPanel';
import {
  CheckCircle2, Clock, AlertTriangle, FileText, Upload,
  MessageSquare, AlertCircle, Trash2, RefreshCw, Lock, Eye,
  GraduationCap, ClipboardCheck, Table2, Users, NotebookPen
} from 'lucide-react';

interface GuruDashboardProps {
  teacher: Teacher;
  allTeachers: Teacher[];
  currentUid?: string;
  checklistItems: ChecklistItem[];
  submissions: Submission[];
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  students: Student[];
  studentGrades: StudentGrade[];
  subjectCatalog: SubjectCatalogEntry[];
  homeroomClassGrades: StudentGrade[];
  homeroomStudents: HomeroomStudent[];
  attendanceSessions: AttendanceSession[];
  teachingAgendas: TeachingAgenda[];
  onOpenUploadModal: (checklistItem: ChecklistItem, existingSubmission?: Submission, subjectId?: string) => void;
  onOpenDetailModal: (submission: Submission, checklistItem: ChecklistItem) => void;
  onDeleteFile: (submission: Submission, fileId: string) => Promise<void> | void;
  onClearFiles: (submission: Submission) => Promise<void> | void;
  onSaveStudent: (student: Omit<Student, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveStudents: (students: Omit<Student, 'createdBy'>[]) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onSaveStudentGrade: (grade: Omit<StudentGrade, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onBulkSaveStudentGrades: (grades: Omit<StudentGrade, 'createdBy'>[]) => Promise<void>;
  onDeleteStudentGrade: (id: string) => Promise<void>;
  onSaveAttendanceSession: (session: Omit<AttendanceSession, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onDeleteAttendanceSession: (id: string) => Promise<void>;
  onSaveTeachingAgenda: (agenda: Omit<TeachingAgenda, 'createdBy'>, isExisting: boolean) => Promise<void>;
  onDeleteTeachingAgenda: (id: string) => Promise<void>;
}

export const GuruDashboard: React.FC<GuruDashboardProps> = ({
  teacher,
  allTeachers,
  currentUid,
  checklistItems,
  submissions,
  academicYear,
  semester,
  students,
  studentGrades,
  subjectCatalog,
  homeroomClassGrades,
  homeroomStudents,
  attendanceSessions,
  teachingAgendas,
  onOpenUploadModal,
  onOpenDetailModal,
  onDeleteFile,
  onClearFiles,
  onSaveStudent,
  onBulkSaveStudents,
  onDeleteStudent,
  onSaveStudentGrade,
  onBulkSaveStudentGrades,
  onDeleteStudentGrade,
  onSaveAttendanceSession,
  onDeleteAttendanceSession,
  onSaveTeachingAgenda,
  onDeleteTeachingAgenda,
}) => {
  const [activeTab, setActiveTab] = useState<'checklist' | 'journal' | 'students' | 'leger'>(
    'checklist'
  );
  const [requestedJournalSubTab, setRequestedJournalSubTab] = useState<JournalSubTab | null>(null);
  // Selected subject index for this teacher
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(teacher.subjects[0]?.id || '');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    file: SubmissionFile;
    submission: Submission;
    title: string;
  } | null>(null);

  const teacherPosition = getTeacherPosition(teacher);
  const hasHomeroomRole = isHomeroomTeacher(teacher);
  const homeroomClass = getTeacherHomeroomClass(teacher);

  useEffect(() => {
    if (!hasHomeroomRole && activeTab === 'leger') {
      setActiveTab('checklist');
    }
  }, [hasHomeroomRole, activeTab]);

  // Merge teacher's own studentGrades + class-wide homeroomClassGrades (deduplicated by id)
  const mergedLedgerGrades = React.useMemo(() => {
    const map = new Map<string, StudentGrade>();
    homeroomClassGrades.forEach((g) => map.set(g.id, g));
    studentGrades.forEach((g) => {
      if (!map.has(g.id)) map.set(g.id, g);
    });
    return Array.from(map.values());
  }, [homeroomClassGrades, studentGrades]);

  // If teacher changes, ensure selectedSubjectId is valid for this teacher
  const currentSubject = teacher.subjects.find(s => s.id === selectedSubjectId) || teacher.subjects[0];

  // Filter submissions for this teacher, current subject, academic year, and semester
  const teacherSubmissions = submissions.filter(
    s => s.teacherId === teacher.id && 
         s.subjectId === currentSubject?.id && 
         s.academicYear === academicYear && 
         s.semester === semester
  );

  // Calculate completeness percentage for this subject
  let approvedCount = 0;
  checklistItems.forEach(item => {
    const sub = teacherSubmissions.find(s => s.checklistItemId === item.id);
    if (sub && sub.status === 'Disetujui') {
      approvedCount++;
    }
  });

  const percent = checklistItems.length > 0 ? Math.round((approvedCount / checklistItems.length) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Teacher Profile Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 md:p-8 text-white shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <img
              src="/assets/aistudio/logo_sekolah_transparan.png"
              alt="Logo Sekolah"
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-lg shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs font-semibold border border-emerald-500/30">
                  Portal Guru Pengampu
                </span>
                {hasHomeroomRole && (
                  <span className="px-3 py-1 bg-sky-500/20 text-sky-300 rounded-full text-xs font-semibold border border-sky-400/30 inline-flex items-center gap-1">
                    <GraduationCap className="w-3.5 h-3.5" />
                    Wali Kelas {homeroomClass}
                  </span>
                )}
                <span className="text-xs text-slate-400">NIP: {teacher.nip}</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                {teacher.name}
              </h2>
              <p className="text-slate-300 text-sm mt-1">
                Jabatan:{' '}
                <span className="text-emerald-300 font-semibold">
                  {teacherPosition}
                  {hasHomeroomRole && homeroomClass ? ` (${homeroomClass})` : ''}
                </span>{' '}
                • Email: {teacher.email} • Tahun Ajaran {academicYear} Semester {semester}
              </p>
            </div>
          </div>

          <div className="bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700/80 text-xs text-slate-300 shrink-0">
            <span className="text-slate-400 block mb-0.5">Mata Pelajaran Diampu:</span>
            <span className="font-bold text-white text-sm">{teacher.subjects.length} Mata Pelajaran</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white/92 backdrop-blur-md p-2 rounded-2xl shadow-sm border border-white/80 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('checklist')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'checklist'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Perangkat &amp; Checklist</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('journal')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'journal'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <NotebookPen className="w-4 h-4" />
          <span>Jurnal Guru</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'students'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Data Siswa</span>
        </button>
        {hasHomeroomRole && (
          <button
            type="button"
            onClick={() => setActiveTab('leger')}
            className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'leger'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Table2 className="w-4 h-4" />
            <span>Leger Nilai ({homeroomClass})</span>
          </button>
        )}
      </div>

      {activeTab === 'journal' ? (
        <TeacherJournalPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          schoolStudents={students}
          studentGrades={studentGrades}
          attendanceSessions={attendanceSessions}
          teachingAgendas={teachingAgendas}
          requestedSubTab={requestedJournalSubTab}
          onConsumeRequestedSubTab={() => setRequestedJournalSubTab(null)}
          onSaveStudentGrade={onSaveStudentGrade}
          onBulkSaveStudentGrades={onBulkSaveStudentGrades}
          onDeleteStudentGrade={onDeleteStudentGrade}
          onSaveAttendanceSession={onSaveAttendanceSession}
          onDeleteAttendanceSession={onDeleteAttendanceSession}
          onSaveTeachingAgenda={onSaveTeachingAgenda}
          onDeleteTeachingAgenda={onDeleteTeachingAgenda}
          onOpenStudentsTab={() => setActiveTab('students')}
        />
      ) : activeTab === 'students' ? (
        <StudentDataPanel
          isAdmin={false}
          currentUid={currentUid}
          teacher={teacher}
          teachers={allTeachers}
          students={students}
          academicYear={academicYear}
          semester={semester}
          studentGrades={studentGrades}
          onSaveStudent={onSaveStudent}
          onBulkSaveStudents={onBulkSaveStudents}
          onDeleteStudent={onDeleteStudent}
          onSaveStudentGrade={onSaveStudentGrade}
          onOpenGradesTab={() => {
            setRequestedJournalSubTab('grades');
            setActiveTab('journal');
          }}
        />
      ) : hasHomeroomRole && activeTab === 'leger' ? (
        <HomeroomLedgerPanel
          teacher={teacher}
          academicYear={academicYear}
          semester={semester}
          subjectCatalog={subjectCatalog}
          schoolStudents={students}
          homeroomStudents={homeroomStudents}
          classGrades={mergedLedgerGrades}
        />
      ) : (
        <>
          {/* Subject Selector & Progress Card */}
          <div className="bg-white/92 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-white/80 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full lg:w-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Pilih Mata Pelajaran & Kelas</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 w-full sm:w-80"
            >
              {teacher.subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.classes.join(', ')})
                </option>
              ))}
            </select>
          </div>

          <div className="hidden sm:block h-10 w-px bg-slate-200 self-center"></div>

          <div>
            <span className="text-xs text-slate-500 font-medium">Kelas Diampu:</span>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {currentSubject?.classes.map(cls => (
                <span key={cls} className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200">
                  {cls}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Progress bar info */}
        <div className="w-full lg:w-72 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="flex justify-between items-center text-xs font-bold mb-1.5">
            <span className="text-slate-700">Kelengkapan Administrasi</span>
            <span className={percent === 100 ? 'text-emerald-600' : 'text-slate-900'}>{percent}% Disetujui</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 rounded-full ${
                percent === 100 ? 'bg-emerald-500' : percent > 50 ? 'bg-teal-500' : 'bg-amber-500'
              }`}
              style={{ width: `${percent}%` }}
            ></div>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 text-right">{approvedCount} dari {checklistItems.length} item disetujui</p>
        </div>

      </div>

      {/* Checklist Items Table / List */}
      <div className="space-y-4">
        <div className="bg-white/90 backdrop-blur-md px-5 py-3.5 rounded-2xl border border-white/80 shadow-sm flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <span>Checklist Perangkat Administrasi Pembelajaran</span>
          </h3>
          <span className="text-xs text-slate-600 font-semibold">Semester {semester} • {academicYear}</span>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {checklistItems.map((item, index) => {
            const submission = teacherSubmissions.find(s => s.checklistItemId === item.id);
            const uploadedFiles = getSubmissionFiles(submission);
            const status: VerificationStatus = submission ? submission.status : 'Belum Upload';

            // Status badge styling
            let statusBadge = null;
            if (status === 'Disetujui') {
              statusBadge = (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Disetujui
                </span>
              );
            } else if (status === 'Menunggu Verifikasi') {
              statusBadge = (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  <Clock className="w-3.5 h-3.5 mr-1 text-amber-600" /> Menunggu Verifikasi
                </span>
              );
            } else if (status === 'Perlu Revisi') {
              statusBadge = (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1 text-rose-600" /> Perlu Revisi
                </span>
              );
            } else {
              statusBadge = (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  <AlertCircle className="w-3.5 h-3.5 mr-1 text-slate-400" /> Belum Upload
                </span>
              );
            }

            return (
              <div 
                key={item.id} 
                className={`bg-white/92 backdrop-blur-md rounded-2xl p-5 shadow-sm border transition-all ${
                  status === 'Perlu Revisi' 
                    ? 'border-rose-300 ring-2 ring-rose-100' 
                    : status === 'Disetujui' 
                    ? 'border-emerald-200' 
                    : 'border-white/80 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  
                  {/* Left: Title & Description */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
                        #{index + 1}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                        {item.category}
                      </span>
                      {statusBadge}
                    </div>

                    <h4 className="font-bold text-slate-900 text-base">{item.title}</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>

                    {/* Files Uploaded Info */}
                    {uploadedFiles.length > 0 && (
                      <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-slate-700">
                              {uploadedFiles.length} Berkas Diunggah
                            </span>
                            {submission && status !== 'Disetujui' && (
                              confirmDeleteKey === `clear-${submission.id}` ? (
                                <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
                                  <span className="text-[11px] text-rose-700 font-semibold">
                                    Hapus semua?
                                  </span>
                                  <button
                                    type="button"
                                    disabled={deletingKey === `clear-${submission.id}`}
                                    onClick={async () => {
                                      setDeletingKey(`clear-${submission.id}`);
                                      try {
                                        await onClearFiles(submission);
                                      } finally {
                                        setDeletingKey(null);
                                        setConfirmDeleteKey(null);
                                      }
                                    }}
                                    className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-[11px] font-bold transition"
                                  >
                                    Ya
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[11px] font-semibold hover:bg-slate-100 transition"
                                  >
                                    Batal
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`clear-${submission.id}`)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Hapus Semua</span>
                                </button>
                              )
                            )}
                          </div>
                          {submission?.notes && (
                            <div className="text-slate-600 italic bg-white px-2.5 py-1 rounded-lg border border-slate-200 max-w-xs truncate">
                              Catatan: "{submission.notes}"
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          {uploadedFiles.map((file) => {
                            const rowKey = `${submission?.id}-${file.id}`;
                            return (
                              <div
                                key={file.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-2.5 rounded-lg border border-slate-200/80"
                              >
                                <div className="flex items-center space-x-2.5 overflow-hidden">
                                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold uppercase text-[10px] shrink-0">
                                    {file.fileType || 'file'}
                                  </div>
                                  <div className="truncate">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        submission &&
                                        setPreviewTarget({
                                          file,
                                          submission,
                                          title: item.title,
                                        })
                                      }
                                      className="font-semibold text-slate-800 hover:text-emerald-600 underline flex items-center gap-1 truncate text-left max-w-full"
                                    >
                                      <span className="truncate">{file.fileName}</span>
                                    </button>
                                    <p className="text-slate-400 text-[11px] mt-0.5">
                                      Diunggah: {file.uploadedAt || submission?.uploadedAt || 'Baru saja'}{' '}
                                      {file.fileSize ? `• ${file.fileSize}` : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                  {submission && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewTarget({
                                          file,
                                          submission,
                                          title: item.title,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-emerald-600 text-white rounded-lg text-[11px] font-semibold transition"
                                      title="Buka & pratinjau berkas"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Buka</span>
                                    </button>
                                  )}

                                  {submission && status !== 'Disetujui' && (
                                    confirmDeleteKey === rowKey ? (
                                      <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                                        <span className="text-[11px] text-rose-700 font-semibold">
                                          Hapus berkas?
                                        </span>
                                        <button
                                          type="button"
                                          disabled={deletingKey === rowKey}
                                          onClick={async () => {
                                            setDeletingKey(rowKey);
                                            try {
                                              await onDeleteFile(submission, file.id);
                                            } finally {
                                              setDeletingKey(null);
                                              setConfirmDeleteKey(null);
                                            }
                                          }}
                                          className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-[11px] font-bold transition"
                                        >
                                          Ya
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[11px] font-semibold hover:bg-slate-100 transition"
                                        >
                                          Batal
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(rowKey)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg text-[11px] font-semibold border border-transparent hover:border-rose-200 transition"
                                        title="Hapus berkas ini"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Hapus</span>
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Wakasek Revision Notes (if any) */}
                    {submission && submission.wakasekNotes && (
                      <div className={`mt-3 p-3 rounded-xl border text-xs flex items-start space-x-2.5 ${
                        status === 'Perlu Revisi' 
                          ? 'bg-rose-50 border-rose-200 text-rose-900' 
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}>
                        <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold block mb-0.5">Catatan Wakasek Kurikulum:</span>
                          <p>{submission.wakasekNotes}</p>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Right: Upload / Re-upload / Detail Buttons */}
                  <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                    {status === 'Disetujui' ? (
                      <span
                        className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5"
                        title="Berkas sudah disetujui Wakasek. Hubungi Wakasek jika perlu revisi."
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Terkunci (Disetujui)</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenUploadModal(item, submission, currentSubject?.id)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 shadow-sm transition ${
                          status === 'Perlu Revisi'
                            ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20'
                            : status === 'Menunggu Verifikasi'
                            ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                        }`}
                      >
                        {status === 'Belum Upload' ? (
                          <Upload className="w-4 h-4" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        <span>{status === 'Belum Upload' ? 'Unggah Berkas' : 'Upload Ulang'}</span>
                      </button>
                    )}

                    {submission && uploadedFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenDetailModal(submission, item)}
                        className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                        title="Lihat Detail & Riwayat"
                      >
                        Detail
                      </button>
                    )}
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}

      {previewTarget && (
        <FilePreviewModal
          file={previewTarget.file}
          submission={previewTarget.submission}
          checklistTitle={previewTarget.title}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
};
