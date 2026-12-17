import React, { useState } from 'react';
import { Submission, SubmissionFile, ChecklistItem, Teacher, VerificationStatus, Role, getSubmissionFiles } from '../types';
import { FilePreviewModal } from './FilePreviewModal';
import { X, CheckCircle2, ShieldCheck, FileText, Eye } from 'lucide-react';

interface DetailReviewModalProps {
  submission: Submission;
  checklistItem: ChecklistItem;
  teacher: Teacher;
  currentRole: Role;
  onClose: () => void;
  onUpdateStatus: (submissionId: string, newStatus: VerificationStatus, wakasekNotes: string) => void;
}

export const DetailReviewModal: React.FC<DetailReviewModalProps> = ({
  submission,
  checklistItem,
  teacher,
  currentRole,
  onClose,
  onUpdateStatus,
}) => {
  const [status, setStatus] = useState<VerificationStatus>(submission.status || 'Menunggu Verifikasi');
  const [wakasekNotes, setWakasekNotes] = useState(submission.wakasekNotes || '');
  const [previewFile, setPreviewFile] = useState<SubmissionFile | null>(null);
  const uploadedFiles = getSubmissionFiles(submission);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStatus(submission.id, status, wakasekNotes);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-semibold border border-emerald-500/30">
                {checklistItem.category}
              </span>
              <span className="text-xs text-slate-400">Semester {submission.semester} ({submission.academicYear})</span>
            </div>
            <h3 className="text-lg font-bold">{checklistItem.title}</h3>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          
          {/* Teacher & Subject Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block mb-0.5 font-medium">Guru Pengampu:</span>
              <span className="font-bold text-slate-900 text-sm">{teacher.name}</span>
              <span className="block text-slate-500">NIP: {teacher.nip}</span>
            </div>
            <div>
              <span className="text-slate-500 block mb-0.5 font-medium">Mata Pelajaran & Kelas:</span>
              <span className="font-bold text-slate-900 text-sm">{submission.subjectName || 'Mata Pelajaran'}</span>
              <span className="block text-slate-500">Kelas: {submission.className}</span>
            </div>
          </div>

          {/* Uploaded File Details */}
          {uploadedFiles.length > 0 ? (
            <div className="space-y-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Dokumen yang Diunggah ({uploadedFiles.length} Berkas)</span>
              </h4>

              <div className="space-y-2.5">
                {uploadedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="p-4 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold uppercase text-xs shrink-0">
                        {file.fileType || 'file'}
                      </div>
                      <div className="truncate">
                        <span className="font-bold text-slate-800 block text-sm truncate">
                          {file.fileName}
                        </span>
                        <span className="text-slate-500 text-xs">
                          Diunggah: {file.uploadedAt || submission.uploadedAt || 'Baru saja'}{' '}
                          {file.fileSize ? `• ${file.fileSize}` : ''}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewFile(file)}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-900 hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold shadow-sm transition shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Buka Berkas</span>
                    </button>
                  </div>
                ))}
              </div>

              {submission.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <span className="font-bold block mb-0.5 text-slate-900">Catatan Pengantar Guru:</span>
                  <p className="italic">"{submission.notes}"</p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-400">
              Guru belum mengunggah berkas untuk item checklist ini.
            </div>
          )}

          {/* Review form for Wakasek or View for Guru */}
          {currentRole === 'wakasek' ? (
            <form onSubmit={handleSubmitReview} className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Panel Verifikasi Wakasek Kurikulum</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Status Verifikasi Dokumen
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as VerificationStatus)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Disetujui">Disetujui (Lengkap & Valid)</option>
                    <option value="Perlu Revisi">Perlu Revisi (Ada Catatan)</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <div className="text-xs text-slate-500 pb-1">
                    {status === 'Disetujui' && <span className="text-emerald-600 font-semibold">✓ Dokumen dinyatakan tuntas.</span>}
                    {status === 'Perlu Revisi' && <span className="text-rose-600 font-semibold">⚠ Guru akan diminta memperbaiki dokumen.</span>}
                    {status === 'Menunggu Verifikasi' && <span className="text-amber-600 font-semibold">⏱ Dokumen dalam antrean peninjauan.</span>}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Catatan / Komentar Perbaikan untuk Guru
                </label>
                <textarea
                  rows={3}
                  placeholder="Tuliskan catatan revisi atau apresiasi kelengkapan dokumen..."
                  value={wakasekNotes}
                  onChange={(e) => setWakasekNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                ></textarea>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Simpan Hasil Verifikasi</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Status Saat Ini:</h4>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800">{status}</span>
                  {submission.wakasekNotes && (
                    <p className="text-xs text-slate-600 mt-1">Catatan Wakasek: "{submission.wakasekNotes}"</p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

        </div>

      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          submission={submission}
          checklistTitle={checklistItem.title}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
