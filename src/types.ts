export type Role = 'wakasek' | 'guru';

export type VerificationStatus = 'Belum Upload' | 'Menunggu Verifikasi' | 'Perlu Revisi' | 'Disetujui';

export type FileType = 'pdf' | 'docx' | 'xlsx' | 'gdrive' | 'link';

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  category: 'Penilaian' | 'Perangkat Ajar' | 'Kurikulum' | 'Administrasi Guru';
  isRequired: boolean;
  order: number;
  visibility?: 'school';
}

export interface SubmissionFile {
  id: string;
  fileName: string;
  fileUrl?: string;
  fileType: FileType;
  fileSize?: string;
  uploadedAt?: string;
  storageDocId?: string;
  mimeType?: string;
}

export interface Submission {
  id: string;
  teacherId: string;
  teacherEmail?: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
  className: string;
  academicYear: string; // e.g. "2024/2025"
  semester: 'Ganjil' | 'Genap';
  checklistItemId: string;
  status: VerificationStatus;
  files?: SubmissionFile[];
  fileName?: string;
  fileUrl?: string;
  fileType?: FileType;
  fileSize?: string;
  uploadedAt?: string;
  notes?: string; // Teacher's notes
  wakasekNotes?: string; // Wakasek's feedback / revision note
  updatedAt?: string;
}

export function normalizeExternalUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(https?:|blob:|data:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getSubmissionFiles(submission?: Submission | null): SubmissionFile[] {
  if (!submission) return [];
  if (Array.isArray(submission.files) && submission.files.length > 0) {
    return submission.files.filter((f) => Boolean(f && f.fileName && f.fileName.trim()));
  }
  if (submission.fileName && submission.fileName.trim()) {
    return [
      {
        id: 'legacy-1',
        fileName: submission.fileName,
        fileUrl: submission.fileUrl,
        fileType: submission.fileType || 'pdf',
        fileSize: submission.fileSize,
        uploadedAt: submission.uploadedAt,
      },
    ];
  }
  return [];
}

export interface Teacher {
  id: string;
  name: string;
  nip: string;
  email: string;
  username: string;
  position?: string;
  homeroomClass?: string;
  password?: string;
  createdBy?: string;
  subjects: {
    id: string;
    name: string;
    classes: string[];
  }[];
}

export function getTeacherPosition(teacher?: Teacher | null): string {
  if (!teacher) return 'Guru Mata Pelajaran';
  if (teacher.position && teacher.position.trim()) {
    return teacher.position.trim();
  }
  return 'Guru Mata Pelajaran';
}

export function isHomeroomTeacher(teacher?: Teacher | null): boolean {
  return /wali\s*kelas/i.test(getTeacherPosition(teacher));
}

export function getTeacherHomeroomClass(teacher?: Teacher | null): string {
  if (!teacher) return '';
  if (teacher.homeroomClass && teacher.homeroomClass.trim()) {
    return teacher.homeroomClass.trim();
  }
  return teacher.subjects[0]?.classes[0] || 'X-A';
}

export type StudentAttitude = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';

export interface HomeroomStudent {
  id: string;
  teacherId: string;
  teacherEmail: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  nis: string;
  name: string;
  gender: 'L' | 'P';
  sickDays: number;
  permitDays: number;
  alphaDays: number;
  formativeScore: number;
  midtermScore: number;
  finalScore: number;
  finalGrade: number;
  attitude: StudentAttitude;
  notes: string;
  createdBy?: string;
}

export type HomeroomLogCategory = 'Prestasi' | 'Akademik' | 'Kedisiplinan' | 'Konseling' | 'Umum';

export interface HomeroomLog {
  id: string;
  teacherId: string;
  teacherEmail: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  date: string;
  studentName: string;
  category: HomeroomLogCategory;
  description: string;
  followUp: string;
  createdBy?: string;
}

export interface HomeroomProfile {
  id: string;
  teacherId: string;
  teacherEmail: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  classLeader: string;
  viceLeader: string;
  secretary: string;
  treasurer: string;
  homeroomGoal: string;
  createdBy?: string;
}

export interface StudentGrade {
  id: string;
  teacherId: string;
  teacherEmail: string;
  subjectId: string;
  subjectName: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  nis: string;
  studentName: string;
  dailyScore: number;
  formativeScore: number;
  midtermScore: number;
  finalScore: number;
  finalGrade: number;
  kkm: number;
  notes: string;
  createdBy?: string;
}

export type StudentStatus = 'Aktif' | 'Pindah' | 'Lulus';

export interface Student {
  id: string;
  teacherId: string;
  nis: string;
  nisn: string;
  name: string;
  gender: 'L' | 'P';
  className: string;
  academicYear: string;
  status: StudentStatus;
  notes: string;
  visibility?: 'school';
  createdBy?: string;
}

export interface SubjectCatalogEntry {
  teacherId: string;
  teacherName: string;
  position: string;
  homeroomClass: string;
  subjects: {
    id: string;
    name: string;
    classes: string[];
  }[];
  visibility?: 'school';
}

export interface AdminUser {
  id: string;
  name: string;
  nip: string;
  email: string;
  roleTitle: string;
  createdBy?: string;
}

export interface AppSettings {
  schoolName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
}

export type AttendanceStatus = 'Hadir' | 'Sakit' | 'Izin' | 'Alpha' | 'Terlambat';

export interface AttendanceRecord {
  studentId: string;
  nis: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
}

export interface AttendanceSession {
  id: string;
  teacherId: string;
  teacherEmail: string;
  subjectId: string;
  subjectName: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  date: string; // YYYY-MM-DD
  meetingNumber: number;
  timeSlot: string;
  topic: string;
  records: AttendanceRecord[];
  presentCount: number;
  sickCount: number;
  permitCount: number;
  alphaCount: number;
  lateCount: number;
  totalStudents: number;
  createdBy?: string;
}

export type TeachingAgendaStatus = 'Terlaksana' | 'Tugas Mandiri' | 'Tertunda';

export interface TeachingAgenda {
  id: string;
  teacherId: string;
  teacherEmail: string;
  subjectId: string;
  subjectName: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  date: string; // YYYY-MM-DD
  timeSlot: string;
  meetingNumber: number;
  topic: string;
  learningObjective: string;
  learningMethod: string;
  attendanceSummary: string;
  presentCount: number;
  absentCount: number;
  reflection: string;
  status: TeachingAgendaStatus;
  createdBy?: string;
}

export type GuruWaliAspect =
  | 'Akademik'
  | 'Karakter & Sikap'
  | 'Kedisiplinan'
  | 'Minat & Bakat'
  | 'Konseling & Sosial'
  | 'Komunikasi Orang Tua';

export type GuruWaliProgressStatus =
  | 'Baik / Berkembang'
  | 'Perlu Pendampingan'
  | 'Prioritas Tindak Lanjut';

export interface GuruWaliAssignment {
  id: string;
  teacherId: string;
  teacherEmail: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  studentIds: string[];
  notes: string;
  createdBy?: string;
}

export interface GuruWaliRecord {
  id: string;
  teacherId: string;
  teacherEmail: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  date: string; // YYYY-MM-DD
  studentId: string;
  nis: string;
  studentName: string;
  className: string;
  aspect: GuruWaliAspect;
  progressStatus: GuruWaliProgressStatus;
  topic: string;
  followUp: string;
  parentContacted: boolean;
  createdBy?: string;
}

