import React, { useState } from 'react';
import { ChecklistItem, Submission, SubmissionFile, Teacher, VerificationStatus, getSubmissionFiles } from '../types';
import { FilePreviewModal } from './FilePreviewModal';
import {
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  FileText,
  ChevronRight,
  Eye,
} from 'lucide-react';

interface TeacherChecklistReviewModalProps {
  teacher: Teacher;
  subject: { id: string; name: string; classes: string[] };
  checklistItems: ChecklistItem[];
  submissions: Submission[];
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  onClose: () => void;
  onUpdateStatus: (
    submissionId: string,
    newStatus: VerificationStatus,
    wakasekNotes: string,
    fallbackContext?: {
      teacherId: string;
      teacherEmail: string;
      teacherName: string;
      subjectId: string;
      subjectName: string;
      className: string;
      checklistItemId: string;
      academicYear: string;
      semester: 'Ganjil' | 'Genap';
    }
  ) => void;
}

export const TeacherChecklistReviewModal: React.FC<TeacherChecklistReviewModalProps> = ({
  teacher,
  subject,
  checklistItems,
  submissions,
  academicYear,
  semester,
  onClose,
  onUpdateStatus,
}) => {
  const subjectSubmissions = submissions.filter(
    (s) =>
      s.teacherId === teacher.id &&
      s.subjectId === subject.id &&
      s.academicYear === academicYear &&
      s.semester === semester
  );

  const [activeItemId, setActiveItemId] = useState<string>(checklistItems[0]?.id || '');

  const activeItem = checklistItems.find((i) => i.id === activeItemId) || checklistItems[0];
  const activeSubmission = subjectSubmissions.find((s) => s.checklistItemId === activeItem?.id);
  const activeFiles = getSubmissionFiles(activeSubmission);

  const [status, setStatus] = useState<VerificationStatus>(
    activeSubmission?.status || 'Belum Upload'
  );
  const [wakasekNotes, setWakasekNotes] = useState<string>(
    activeSubmission?.wakasekNotes || ''
  );
  const [previewFile, setPreviewFile] = useState<SubmissionFile | null>(null);

  const handleSelectItem = (item: ChecklistItem) => {
    setActiveItemId(item.id);
    const sub = subjectSubmissions.find((s) => s.checklistItemId === item.id);
    setStatus(sub?.status || 'Belum Upload');
    setWakasekNotes(sub?.wakasekNotes || '');
  };

  const handleSaveItemReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;

    const submissionId =
      activeSubmission?.id ||
      `sub-${teacher.id}-${subject.id}-${activeItem.id}-${semester}-${academicYear.replace(/\//g, '-')}`;

    onUpdateStatus(submissionId, status, wakasekNotes, {
      teacherId: teacher.id,
      teacherEmail: teacher.email,
      teacherName: teacher.name,
      subjectId: subject.id,
      subjectName: `${subject.name} (${subject.classes.join(', ')})`,
      className: subject.classes[0] || '-',
      checklistItemId: activeItem.id,
      academicYear,
      semester,
    });
  };

  let approvedCount = 0;
  checklistItems.forEach((item) => {
    const sub = subjectSubmissions.find((s) => s.checklistItemId === item.id);
    if (sub && sub.status === 'Disetujui') approvedCount++;
  });
  const percent =
    checklistItems.length > 0 ? Math.round((approvedCount / checklistItems.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full font-semibold border border-emerald-500/30">
                Peninjauan Administrasi Guru
              </span>
              <span className="text-xs text-slate-400">
                Semester {semester} ({academicYear})
              </span>
            </div>
            <h3 className="text-lg font-bold">
              {teacher.name} — {subject.name} ({subject.classes.join(', ')})
            </h3>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <span className="text-xs text-slate-400 block">Kelengkapan Disetujui</span>
              <span className="text-sm font-bold text-emerald-400">
                {approvedCount}/{checklistItems.length} ({percent}%)
              </span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Two-column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Left: Ordered Checklist Items (5, 6, 4, 7, 2, 3, 1) */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50 overflow-y-auto p-4 space-y-2 max-h-64 lg:max-h-full">
            <div className="px-2 pb-1 text-xs font-bold text-slate-500 uppercase tracking-wider">
              Daftar Checklist ({checklistItems.length} Item)
            </div>
            {checklistItems.map((item, idx) => {
              const sub = subjectSubmissions.find((s) => s.checklistItemId === item.id);
              const subFilesCount = getSubmissionFiles(sub).length;
              const itemStatus: VerificationStatus = sub ? sub.status : 'Belum Upload';
              const isSelected = activeItem?.id === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/15 shadow-sm'
                      : 'bg-white/70 border-slate-200 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">
                        #{idx + 1}
                      </span>
                      {itemStatus === 'Disetujui' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Disetujui
                        </span>
                      )}
                      {itemStatus === 'Menunggu Verifikasi' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3 mr-1" /> Menunggu
                        </span>
                      )}
                      {itemStatus === 'Perlu Revisi' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="w-3 h-3 mr-1" /> Revisi
                        </span>
                      )}
                      {itemStatus === 'Belum Upload' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                          <AlertCircle className="w-3 h-3 mr-1" /> Belum Upload
                        </span>
                      )}
                      {subFilesCount > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                          {subFilesCount} berkas
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900 leading-snug">{item.title}</p>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 mt-1 ${
                      isSelected ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: Active Item Detail & Verification Form */}
          <div className="lg:col-span-7 overflow-y-auto p-6 space-y-5 bg-white">
            {activeItem && (
              <>
                <div>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                    {activeItem.category}
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-2">{activeItem.title}</h4>
                  <p className="text-xs text-slate-500 mt-1">{activeItem.description}</p>
                </div>

                {/* Uploaded File Info */}
                {activeFiles.length > 0 ? (
                  <div className="space-y-3">
                    <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <span>Berkas Unggahan Guru ({activeFiles.length} Berkas)</span>
                    </h5>
                    <div className="space-y-2.5">
                      {activeFiles.map((file) => (
                        <div
                          key={file.id}
                          className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center space-x-3 overflow-hidden">
                            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold uppercase text-xs shrink-0">
                              {file.fileType || 'file'}
                            </div>
                            <div className="truncate">
                              <span className="font-bold text-slate-900 block text-sm truncate">
                                {file.fileName}
                              </span>
                              <span className="text-slate-500 text-xs">
                                Diunggah: {file.uploadedAt || activeSubmission?.uploadedAt || '-'}{' '}
                                {file.fileSize ? `• ${file.fileSize}` : ''}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold transition shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Buka Berkas</span>
                          </button>
                        </div>
                      ))}
                    </div>
                    {activeSubmission?.notes && (
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                        <span className="font-bold text-slate-900 block mb-0.5">Catatan Guru:</span>
                        <span className="italic">"{activeSubmission.notes}"</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-5 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-400 text-xs">
                    Guru belum mengunggah berkas untuk dokumen ini.
                  </div>
                )}

                {/* Wakasek Verification Form */}
                <form onSubmit={handleSaveItemReview} className="space-y-4 pt-4 border-t border-slate-100">
                  <h5 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Verifikasi Wakasek Kurikulum</span>
                  </h5>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Keputusan Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as VerificationStatus)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="Disetujui">Disetujui (Lengkap & Valid)</option>
                      <option value="Perlu Revisi">Perlu Revisi (Ada Catatan Perbaikan)</option>
                      <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                      <option value="Belum Upload">Belum Upload</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                      <span>Catatan / Komentar untuk Guru</span>
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Tuliskan catatan revisi atau apresiasi..."
                      value={wakasekNotes}
                      onChange={(e) => setWakasekNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition"
                    >
                      Tutup
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-emerald-600/20 flex items-center gap-2 transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan Verifikasi Item</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          submission={activeSubmission}
          checklistTitle={activeItem?.title}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
