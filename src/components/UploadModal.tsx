import React, { useRef, useState } from 'react';
import {
  ChecklistItem,
  Submission,
  SubmissionFile,
  FileType,
  getSubmissionFiles,
} from '../types';
import { uploadLocalSubmissionFileToFirestore } from '../services/firestoreService';
import { FilePreviewModal } from './FilePreviewModal';
import {
  X,
  Upload,
  Sparkles,
  Trash2,
  FileText,
  FolderUp,
  Eye,
  Loader2,
} from 'lucide-react';

interface UploadModalProps {
  checklistItem: ChecklistItem;
  existingSubmission?: Submission;
  teacherId: string;
  teacherEmail: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  onClose: () => void;
  onSave: (submissionData: Partial<Submission>) => Promise<void> | void;
}

const MAX_FILES_PER_CHECKLIST = 20;
const MAX_LOCAL_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file

function detectFileTypeFromName(name: string): FileType {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.xls') || lower.endsWith('.xlsx') || lower.endsWith('.csv')) return 'xlsx';
  return 'pdf';
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '1.0 MB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Format baca file tidak valid.'));
      }
    };
    reader.onerror = () => reject(new Error(`Gagal membaca file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export const UploadModal: React.FC<UploadModalProps> = ({
  checklistItem,
  existingSubmission,
  teacherId,
  teacherEmail,
  teacherName,
  subjectId,
  subjectName,
  className,
  academicYear,
  semester,
  onClose,
  onSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<SubmissionFile[]>(() =>
    getSubmissionFiles(existingSubmission)
  );
  const [localDataMap, setLocalDataMap] = useState<
    Record<string, { mimeType: string; dataUrl: string }>
  >({});
  const [previewFile, setPreviewFile] = useState<SubmissionFile | null>(null);
  const [notes, setNotes] = useState(existingSubmission?.notes || '');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nowTimestamp = () => new Date().toISOString().replace('T', ' ').substring(0, 16);

  const submissionId =
    existingSubmission?.id ||
    `sub-${teacherId}-${subjectId}-${checklistItem.id}-${semester}-${academicYear.replace('/', '-')}`;

  const handleLocalFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedList = e.target.files;
    if (!selectedList || selectedList.length === 0) return;

    setFormError('');
    const remainingSlots = MAX_FILES_PER_CHECKLIST - files.length;
    if (remainingSlots <= 0) {
      setFormError(`Maksimal ${MAX_FILES_PER_CHECKLIST} berkas per item checklist.`);
      e.target.value = '';
      return;
    }

    const picked = Array.from(selectedList).slice(0, remainingSlots);
    const oversizedNames: string[] = [];
    const addedFiles: SubmissionFile[] = [];
    const addedLocalData: Record<string, { mimeType: string; dataUrl: string }> = {};

    for (let idx = 0; idx < picked.length; idx++) {
      const file = picked[idx];
      if (file.size > MAX_LOCAL_FILE_BYTES) {
        oversizedNames.push(file.name);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const fileId = `file-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        const mimeType = file.type || 'application/octet-stream';
        addedFiles.push({
          id: fileId,
          fileName: file.name.slice(0, 255),
          fileUrl: '',
          fileType: detectFileTypeFromName(file.name),
          fileSize: formatFileSize(file.size),
          uploadedAt: nowTimestamp(),
          mimeType,
        });
        addedLocalData[fileId] = { mimeType, dataUrl };
      } catch {
        oversizedNames.push(file.name);
      }
    }

    if (oversizedNames.length > 0) {
      setFormError(
        `Berkas berikut melebihi batas maksimal 4 MB atau gagal dibaca: ${oversizedNames.join(', ')}.`
      );
    } else if (selectedList.length > remainingSlots) {
      setFormError(
        `Hanya ${remainingSlots} berkas pertama yang ditambahkan karena batas maksimal ${MAX_FILES_PER_CHECKLIST} berkas.`
      );
    }

    if (addedFiles.length > 0) {
      setFiles((prev) => [...prev, ...addedFiles]);
      setLocalDataMap((prev) => ({ ...prev, ...addedLocalData }));
    }
    e.target.value = '';
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setLocalDataMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setFormError('');
  };

  const handleUpdateFileName = (id: string, value: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, fileName: value.slice(0, 255) } : f))
    );
  };

  const handleQuickTemplate = () => {
    setFormError('');
    const titleSlug = checklistItem.title.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 22);
    const teacherSlug = teacherName.split(',')[0].replace(/\s+/g, '_');
    const available = MAX_FILES_PER_CHECKLIST - files.length;
    if (available <= 0) {
      setFormError(`Daftar sudah mencapai batas maksimal ${MAX_FILES_PER_CHECKLIST} berkas.`);
      return;
    }

    const sampleCandidates: SubmissionFile[] = [
      {
        id: `file-${Date.now()}-1`,
        fileName: `${titleSlug}_Utama_${teacherSlug}.pdf`.slice(0, 255),
        fileUrl: '',
        fileType: 'pdf',
        fileSize: '1.8 MB',
        uploadedAt: nowTimestamp(),
      },
      {
        id: `file-${Date.now()}-2`,
        fileName: `${titleSlug}_Lampiran_${teacherSlug}.docx`.slice(0, 255),
        fileUrl: '',
        fileType: 'docx',
        fileSize: '940 KB',
        uploadedAt: nowTimestamp(),
      },
    ];

    const toAdd = files.length === 0 ? sampleCandidates.slice(0, available) : [sampleCandidates[0]];
    setFiles((prev) => [...prev, ...toAdd]);
    if (!notes.trim()) {
      setNotes(`Dokumen lengkap beserta lampiran disusun sesuai kurikulum tahun ${academicYear}.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const combinedFiles: SubmissionFile[] = files
      .map((f) => ({
        ...f,
        fileName: f.fileName.trim().slice(0, 255),
        fileUrl: (f.fileUrl || '').trim().slice(0, 1000),
      }))
      .filter((f) => f.fileName.length > 0);

    if (combinedFiles.length === 0) {
      setFormError('Mohon pilih minimal 1 berkas dari perangkat sebelum menyimpan.');
      return;
    }

    setIsSubmitting(true);
    try {
      const finalizedFiles: SubmissionFile[] = [];
      for (const fileItem of combinedFiles) {
        const localPayload = localDataMap[fileItem.id];
        if (localPayload) {
          const storageDocId = await uploadLocalSubmissionFileToFirestore({
            submissionId,
            teacherId,
            teacherEmail,
            fileName: fileItem.fileName,
            mimeType: localPayload.mimeType,
            base64Data: localPayload.dataUrl,
          });
          finalizedFiles.push({
            ...fileItem,
            storageDocId,
            mimeType: localPayload.mimeType,
          });
        } else {
          finalizedFiles.push(fileItem);
        }
      }

      const primaryFile = finalizedFiles[0];
      const timestamp = nowTimestamp();

      await onSave({
        id: submissionId,
        teacherId,
        teacherEmail,
        teacherName,
        subjectId,
        subjectName,
        className,
        checklistItemId: checklistItem.id,
        academicYear,
        semester,
        status: 'Menunggu Verifikasi',
        files: finalizedFiles,
        fileName: primaryFile.fileName,
        fileUrl: primaryFile.fileUrl || '',
        fileType: primaryFile.fileType,
        fileSize: primaryFile.fileSize || '1.8 MB',
        uploadedAt: primaryFile.uploadedAt || timestamp,
        notes: notes.trim().slice(0, 1000),
        wakasekNotes: existingSubmission?.wakasekNotes || '',
        updatedAt: timestamp,
      });
    } catch {
      setFormError('Gagal menyimpan berkas ke server. Periksa koneksi lalu coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between shrink-0">
          <div>
            <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full font-semibold border border-emerald-500/30">
              {checklistItem.category}
            </span>
            <h3 className="text-lg font-bold mt-2">{checklistItem.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
              {formError}
            </div>
          )}

          {/* Guide & Quick Sample */}
          <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-emerald-900">
              <span className="font-bold block">Unggah Berkas (Multi-Berkas):</span>
              Pilih 1 atau lebih file dari perangkat Anda (PDF, Word, Excel, Gambar, maks. 4 MB per berkas) agar langsung tersimpan dan dapat dibuka oleh Wakasek.
            </div>
            <button
              type="button"
              onClick={handleQuickTemplate}
              disabled={isSubmitting}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shrink-0 shadow-sm transition flex items-center gap-1 self-start sm:self-center"
            >
              <Sparkles className="w-3.5 h-3.5" /> Auto Isi Contoh
            </button>
          </div>

          {/* Multi-file Picker from Device */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt,application/pdf"
              onChange={(e) => void handleLocalFilesSelected(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-5 border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50 rounded-xl flex items-center justify-center gap-3 text-emerald-800 transition group"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition shrink-0">
                <FolderUp className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className="block text-sm font-bold">
                  Pilih Berkas dari Perangkat
                </span>
                <span className="block text-xs text-emerald-700/80">
                  Klik untuk memilih 1 atau lebih file (PDF, Word, Excel, Gambar) maks. 4 MB/berkas
                </span>
              </div>
            </button>
          </div>

          {/* Attached Files List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <span>Daftar Berkas Terlampir ({files.length}/{MAX_FILES_PER_CHECKLIST})</span>
              </label>
              {files.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFiles([]);
                    setLocalDataMap({});
                    setFormError('');
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 hover:underline"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus Semua</span>
                </button>
              )}
            </div>

            {files.length === 0 ? (
              <div className="p-5 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                Belum ada berkas dipilih. Klik kotak di atas untuk memilih file dari perangkat Anda.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {files.map((file, idx) => (
                  <div
                    key={file.id}
                    className="p-3 bg-white rounded-xl border border-slate-200 shadow-sm space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-[11px] font-bold text-slate-400 w-5 shrink-0">
                          #{idx + 1}
                        </span>
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold uppercase shrink-0">
                          {file.fileType || 'file'}
                        </span>
                        <input
                          type="text"
                          maxLength={255}
                          value={file.fileName}
                          onChange={(e) => handleUpdateFileName(file.id, e.target.value)}
                          className="flex-1 min-w-0 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          placeholder="Nama berkas..."
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition shrink-0"
                        title="Pratinjau berkas"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(file.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
                        title="Hapus berkas dari daftar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-7">
                      <span className="inline-flex items-center px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[11px] font-semibold">
                        ✓ Berkas siap dibuka
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {file.fileSize || '1.8 MB'} • {file.uploadedAt || 'Baru'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Catatan Pengantar untuk Wakasek (Opsional)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              placeholder="Tuliskan catatan singkat mengenai berkas-berkas yang diunggah..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 rounded-xl text-sm font-semibold transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70 text-white rounded-xl text-sm font-semibold shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Berkas...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Simpan & Kirim ({files.length} Berkas)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          checklistTitle={checklistItem.title}
          localDataUrl={localDataMap[previewFile.id]?.dataUrl}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
