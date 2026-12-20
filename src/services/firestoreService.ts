import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  writeBatch,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError, isOfflineOrNetworkError } from '../firebase';
import {
  AdminUser,
  AppSettings,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ChecklistItem,
  FileType,
  GuruWaliAspect,
  GuruWaliAssignment,
  GuruWaliProgressStatus,
  GuruWaliRecord,
  HomeroomLog,
  HomeroomLogCategory,
  HomeroomProfile,
  HomeroomStudent,
  Student,
  StudentAttitude,
  StudentGrade,
  StudentStatus,
  SubjectCatalogEntry,
  Submission,
  SubmissionFile,
  Teacher,
  TeachingAgenda,
  TeachingAgendaStatus,
  VerificationStatus,
  getTeacherHomeroomClass,
  getTeacherPosition,
  isHomeroomTeacher,
} from '../types';
import {
  INITIAL_CHECKLIST_ITEMS,
  INITIAL_SETTINGS,
  INITIAL_SUBMISSIONS,
  INITIAL_TEACHERS,
} from '../data/initialData';

export const ADMIN_EMAIL = 'l93571545@gmail.com';
const SETTINGS_DOC_ID = 'school';
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!cleaned || !ID_REGEX.test(cleaned)) {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  return cleaned;
}

function clampStr(value: string | undefined, maxLen: number, fallback = ''): string {
  return (value ?? fallback).trim().slice(0, maxLen);
}

const VALID_FILE_TYPES: FileType[] = ['pdf', 'docx', 'xlsx', 'gdrive', 'link'];

function sanitizeSubmissionFiles(files?: SubmissionFile[]): SubmissionFile[] {
  if (!Array.isArray(files)) return [];
  return files
    .filter((f) => Boolean(f && typeof f.fileName === 'string' && f.fileName.trim()))
    .slice(0, 20)
    .map((f, index) => {
      const item: SubmissionFile = {
        id: clampStr(f.id, 64, `file-${index + 1}`),
        fileName: clampStr(f.fileName, 255),
        fileUrl: clampStr(f.fileUrl, 1000),
        fileType: VALID_FILE_TYPES.includes(f.fileType) ? f.fileType : 'pdf',
        fileSize: clampStr(f.fileSize, 40, '1.8 MB'),
        uploadedAt: clampStr(f.uploadedAt, 40),
      };
      if (typeof f.storageDocId === 'string' && f.storageDocId.trim()) {
        item.storageDocId = sanitizeId(f.storageDocId.trim(), 'sf');
      }
      if (typeof f.mimeType === 'string' && f.mimeType.trim()) {
        item.mimeType = clampStr(f.mimeType, 150);
      }
      return item;
    });
}

export async function checkIsAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const uidSnap = await getDoc(doc(db, 'admins', uid));
    if (uidSnap.exists()) return true;
    if (email) {
      const emailSnap = await getDoc(doc(db, 'admins', email.toLowerCase()));
      if (emailSnap.exists()) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function seedInitialDataIfEmpty(
  adminUid: string
): Promise<{ ok: boolean; offline?: boolean }> {
  const attemptSeed = async (): Promise<void> => {
    // Check primary admin record first
    const primaryAdminId = ADMIN_EMAIL.toLowerCase();
    const primaryAdminRef = doc(db, 'admins', primaryAdminId);
    try {
      const primaryAdminSnap = await getDoc(primaryAdminRef);
      if (!primaryAdminSnap.exists()) {
        await setDoc(primaryAdminRef, {
          name: clampStr(INITIAL_SETTINGS.wakasekName, 150),
          nip: clampStr(INITIAL_SETTINGS.wakasekNip, 40, '-'),
          email: primaryAdminId,
          roleTitle: 'Wakasek Kurikulum',
          createdBy: sanitizeId(adminUid, 'admin'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.WRITE, `admins/${primaryAdminId}`);
    }

    // Check settings/school
    const settingsRef = doc(db, 'settings', SETTINGS_DOC_ID);
    try {
      const settingsSnap = await getDoc(settingsRef);
      if (!settingsSnap.exists()) {
        await setDoc(settingsRef, {
          schoolName: clampStr(INITIAL_SETTINGS.schoolName, 150),
          academicYear: clampStr(INITIAL_SETTINGS.academicYear, 30),
          semester: INITIAL_SETTINGS.semester,
          wakasekName: clampStr(INITIAL_SETTINGS.wakasekName, 150),
          wakasekNip: clampStr(INITIAL_SETTINGS.wakasekNip, 40),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.WRITE, `settings/${SETTINGS_DOC_ID}`);
    }

    // Check checklistItems
    try {
      const checklistQuery = query(
        collection(db, 'checklistItems'),
        where('visibility', '==', 'school')
      );
      const checklistSnap = await getDocs(checklistQuery);
      if (checklistSnap.empty) {
        const batch = writeBatch(db);
        INITIAL_CHECKLIST_ITEMS.forEach((item) => {
          const safeId = sanitizeId(item.id, 'item');
          batch.set(doc(db, 'checklistItems', safeId), {
            title: clampStr(item.title, 200),
            description: clampStr(item.description, 500),
            category: item.category,
            isRequired: Boolean(item.isRequired),
            order: item.order,
            visibility: 'school',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.WRITE, 'checklistItems');
    }

    // Check teachers
    try {
      const teachersSnap = await getDocs(collection(db, 'teachers'));
      if (teachersSnap.empty) {
        const batch = writeBatch(db);
        INITIAL_TEACHERS.forEach((t) => {
          const safeId = sanitizeId(t.id, 'guru');
          batch.set(doc(db, 'teachers', safeId), {
            name: clampStr(t.name, 150),
            nip: clampStr(t.nip, 40, '-'),
            email: clampStr(t.email.toLowerCase(), 150),
            username: clampStr(t.username, 80, t.email.split('@')[0] || 'guru'),
            position: clampStr(t.position, 80, 'Guru Mata Pelajaran'),
            homeroomClass: clampStr(t.homeroomClass, 60, ''),
            subjects: t.subjects.slice(0, 20),
            createdBy: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.WRITE, 'teachers');
    }

    // Ensure subjectCatalog & homeroomAssignments exist for initial teachers
    let catSnap;
    try {
      const catQuery = query(
        collection(db, 'subjectCatalog'),
        where('visibility', '==', 'school')
      );
      catSnap = await getDocs(catQuery);
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.LIST, 'subjectCatalog');
      return;
    }

    if (catSnap.empty) {
      try {
        const batch = writeBatch(db);
        let hasWrites = false;
        INITIAL_TEACHERS.forEach((t) => {
          const safeId = sanitizeId(t.id, 'guru');
          if (Array.isArray(t.subjects) && t.subjects.length > 0) {
            batch.set(doc(db, 'subjectCatalog', safeId), {
              teacherId: safeId,
              teacherName: clampStr(t.name, 150, 'Guru'),
              position: clampStr(getTeacherPosition(t), 80, 'Guru Mata Pelajaran'),
              homeroomClass: clampStr(t.homeroomClass, 60, ''),
              subjects: t.subjects.slice(0, 20),
              visibility: 'school',
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          }
          if (isHomeroomTeacher(t)) {
            const emailId = clampStr(t.email.toLowerCase(), 150);
            const cls = clampStr(getTeacherHomeroomClass(t), 60, 'X-A');
            if (emailId && cls) {
              batch.set(doc(db, 'homeroomAssignments', emailId), {
                teacherId: safeId,
                email: emailId,
                homeroomClass: cls,
                updatedAt: serverTimestamp(),
              });
              hasWrites = true;
            }
          }
        });
        if (hasWrites) {
          await batch.commit();
        }
      } catch (error) {
        if (isOfflineOrNetworkError(error)) throw error;
        handleFirestoreError(error, OperationType.WRITE, 'subjectCatalog');
      }
    }

    // Check submissions
    try {
      const subSnap = await getDocs(collection(db, 'submissions'));
      if (subSnap.empty) {
        const batch = writeBatch(db);
        INITIAL_SUBMISSIONS.forEach((s) => {
          const teacher = INITIAL_TEACHERS.find((t) => t.id === s.teacherId);
          const safeId = sanitizeId(s.id, 'sub');
          const payload: Record<string, unknown> = {
            teacherId: sanitizeId(s.teacherId, 'guru'),
            teacherEmail: clampStr((teacher?.email || s.teacherEmail || 'guru@sekolah.sch.id').toLowerCase(), 150),
            teacherName: clampStr(s.teacherName, 150),
            subjectId: sanitizeId(s.subjectId, 'sub'),
            subjectName: clampStr(s.subjectName, 150),
            className: clampStr(s.className, 80, '-'),
            academicYear: clampStr(s.academicYear, 30),
            semester: s.semester,
            checklistItemId: sanitizeId(s.checklistItemId, 'item'),
            status: s.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (s.fileName !== undefined) payload.fileName = clampStr(s.fileName, 255);
          if (s.fileUrl !== undefined) payload.fileUrl = clampStr(s.fileUrl, 1000);
          if (s.fileType !== undefined) payload.fileType = s.fileType;
          if (s.fileSize !== undefined) payload.fileSize = clampStr(s.fileSize, 40);
          if (s.uploadedAt !== undefined) payload.uploadedAt = clampStr(s.uploadedAt, 40);
          if (s.notes !== undefined) payload.notes = clampStr(s.notes, 1000);
          if (s.wakasekNotes !== undefined) payload.wakasekNotes = clampStr(s.wakasekNotes, 1000);
          batch.set(doc(db, 'submissions', safeId), payload);
        });
        await batch.commit();
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) throw error;
      handleFirestoreError(error, OperationType.WRITE, 'submissions');
    }
  };

  try {
    await attemptSeed();
    return { ok: true };
  } catch (firstErr) {
    if (isOfflineOrNetworkError(firstErr)) {
      await sleep(1500);
      try {
        await attemptSeed();
        return { ok: true };
      } catch (secondErr) {
        if (isOfflineOrNetworkError(secondErr)) {
          return { ok: false, offline: true };
        }
        throw secondErr;
      }
    }
    throw firstErr;
  }
}

function handleSnapshotError(
  error: unknown,
  operationType: OperationType,
  path: string,
  onOffline?: () => void,
  onError?: (err: Error) => void
) {
  if (isOfflineOrNetworkError(error)) {
    console.warn(`Firestore listener (${path}) offline/network error:`, error);
    onOffline?.();
    return;
  }
  try {
    handleFirestoreError(error, operationType, path);
  } catch (structuredError) {
    if (onError && structuredError instanceof Error) {
      onError(structuredError);
    } else {
      throw structuredError;
    }
  }
}

export function subscribeSettings(
  onData: (settings: AppSettings) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = `settings/${SETTINGS_DOC_ID}`;
  return onSnapshot(
    doc(db, 'settings', SETTINGS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onData({
          schoolName: d.schoolName || INITIAL_SETTINGS.schoolName,
          academicYear: d.academicYear || INITIAL_SETTINGS.academicYear,
          semester: d.semester === 'Genap' ? 'Genap' : 'Ganjil',
          wakasekName: d.wakasekName || INITIAL_SETTINGS.wakasekName,
          wakasekNip: d.wakasekNip || INITIAL_SETTINGS.wakasekNip,
        });
      }
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.GET,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export function subscribeChecklistItems(
  onData: (items: ChecklistItem[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'checklistItems';
  const q = query(collection(db, path), where('visibility', '==', 'school'));
  return onSnapshot(
    q,
    (snap) => {
      const items: ChecklistItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: data.title,
          description: data.description || '',
          category: data.category,
          isRequired: Boolean(data.isRequired),
          order: typeof data.order === 'number' ? data.order : 999,
          visibility: 'school',
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export function subscribeTeachers(
  isAdminUser: boolean,
  userEmail: string,
  onData: (teachers: Teacher[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'teachers';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('email', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: Teacher[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name,
          nip: data.nip,
          email: data.email,
          username: data.username,
          position: typeof data.position === 'string' && data.position.trim() ? data.position : 'Guru Mata Pelajaran',
          homeroomClass: typeof data.homeroomClass === 'string' ? data.homeroomClass : '',
          createdBy: data.createdBy,
          subjects: Array.isArray(data.subjects) ? data.subjects : [],
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export function subscribeSubmissions(
  isAdminUser: boolean,
  userEmail: string,
  onData: (submissions: Submission[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'submissions';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('teacherEmail', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: Submission[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          teacherName: data.teacherName,
          subjectId: data.subjectId,
          subjectName: data.subjectName,
          className: data.className,
          academicYear: data.academicYear,
          semester: data.semester,
          checklistItemId: data.checklistItemId,
          status: data.status,
          files: Array.isArray(data.files) ? sanitizeSubmissionFiles(data.files as SubmissionFile[]) : undefined,
          fileName: data.fileName,
          fileUrl: data.fileUrl,
          fileType: data.fileType,
          fileSize: data.fileSize,
          uploadedAt: data.uploadedAt,
          notes: data.notes,
          wakasekNotes: data.wakasekNotes,
          updatedAt: data.uploadedAt || '',
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveSettingsToFirestore(newSettings: AppSettings): Promise<void> {
  const path = `settings/${SETTINGS_DOC_ID}`;
  try {
    await setDoc(
      doc(db, 'settings', SETTINGS_DOC_ID),
      {
        schoolName: clampStr(newSettings.schoolName, 150, 'SMA Negeri 1 Unggulan'),
        academicYear: clampStr(newSettings.academicYear, 30, '2024/2025'),
        semester: newSettings.semester,
        wakasekName: clampStr(newSettings.wakasekName, 150, 'Wakasek Kurikulum'),
        wakasekNip: clampStr(newSettings.wakasekNip, 40, '-'),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addChecklistItemToFirestore(item: ChecklistItem): Promise<void> {
  const safeId = sanitizeId(item.id, 'item');
  const path = `checklistItems/${safeId}`;
  try {
    await setDoc(doc(db, 'checklistItems', safeId), {
      title: clampStr(item.title, 200),
      description: clampStr(item.description, 500),
      category: item.category,
      isRequired: Boolean(item.isRequired),
      order: item.order,
      visibility: 'school',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChecklistItemFromFirestore(id: string): Promise<void> {
  const path = `checklistItems/${id}`;
  try {
    await deleteDoc(doc(db, 'checklistItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function syncTeacherCatalogAndAssignment(teacher: Teacher, safeId: string): Promise<void> {
  const emailId = clampStr(teacher.email.toLowerCase(), 150);
  await setDoc(doc(db, 'subjectCatalog', safeId), {
    teacherId: safeId,
    teacherName: clampStr(teacher.name, 150, 'Guru'),
    position: clampStr(getTeacherPosition(teacher), 80, 'Guru Mata Pelajaran'),
    homeroomClass: clampStr(teacher.homeroomClass, 60, ''),
    subjects: teacher.subjects.slice(0, 20),
    visibility: 'school',
    updatedAt: serverTimestamp(),
  });

  if (isHomeroomTeacher(teacher) && emailId) {
    const cls = clampStr(getTeacherHomeroomClass(teacher), 60, 'X-A');
    await setDoc(doc(db, 'homeroomAssignments', emailId), {
      teacherId: safeId,
      email: emailId,
      homeroomClass: cls,
      updatedAt: serverTimestamp(),
    });
  } else if (emailId) {
    try {
      await deleteDoc(doc(db, 'homeroomAssignments', emailId));
    } catch {
      // ignore if doc does not exist
    }
  }
}

export async function syncAllTeachersCatalogAndHomeroom(teachers: Teacher[]): Promise<void> {
  if (teachers.length === 0) return;
  try {
    const [catSnap, assignSnap] = await Promise.all([
      getDocs(query(collection(db, 'subjectCatalog'), where('visibility', '==', 'school'))),
      getDocs(collection(db, 'homeroomAssignments')),
    ]);
    const existingCatalog = new Map<string, Record<string, unknown>>();
    catSnap.docs.forEach((d) => existingCatalog.set(d.id, d.data()));
    const existingAssignments = new Map<string, Record<string, unknown>>();
    assignSnap.docs.forEach((d) => existingAssignments.set(d.id, d.data()));

    const batch = writeBatch(db);
    let hasWrites = false;

    for (const t of teachers) {
      const safeId = sanitizeId(t.id, 'guru');
      const pos = clampStr(getTeacherPosition(t), 80, 'Guru Mata Pelajaran');
      const hc = clampStr(t.homeroomClass, 60, '');
      const tName = clampStr(t.name, 150, 'Guru');
      const subs = Array.isArray(t.subjects) ? t.subjects.slice(0, 20) : [];
      const prevCat = existingCatalog.get(safeId);

      const catOutOfSync =
        subs.length > 0 &&
        (!prevCat ||
          prevCat.teacherName !== tName ||
          prevCat.position !== pos ||
          (prevCat.homeroomClass || '') !== hc ||
          JSON.stringify(prevCat.subjects || []) !== JSON.stringify(subs));

      if (catOutOfSync) {
        batch.set(doc(db, 'subjectCatalog', safeId), {
          teacherId: safeId,
          teacherName: tName,
          position: pos,
          homeroomClass: hc,
          subjects: subs,
          visibility: 'school',
          updatedAt: serverTimestamp(),
        });
        hasWrites = true;
      }

      const emailId = clampStr(t.email.toLowerCase(), 150);
      if (emailId) {
        const prevAssign = existingAssignments.get(emailId);
        if (isHomeroomTeacher(t)) {
          const targetClass = clampStr(getTeacherHomeroomClass(t), 60, 'X-A');
          if (!prevAssign || prevAssign.homeroomClass !== targetClass || prevAssign.teacherId !== safeId) {
            batch.set(doc(db, 'homeroomAssignments', emailId), {
              teacherId: safeId,
              email: emailId,
              homeroomClass: targetClass,
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          }
        } else if (prevAssign) {
          batch.delete(doc(db, 'homeroomAssignments', emailId));
          hasWrites = true;
        }
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    if (!isOfflineOrNetworkError(error)) {
      console.warn('Background syncAllTeachersCatalogAndHomeroom failed:', error);
    }
  }
}

export async function addTeacherToFirestore(teacher: Teacher, adminUid: string): Promise<void> {
  const safeId = sanitizeId(teacher.id, 'guru');
  const path = `teachers/${safeId}`;
  try {
    await setDoc(doc(db, 'teachers', safeId), {
      name: clampStr(teacher.name, 150),
      nip: clampStr(teacher.nip, 40, '-'),
      email: clampStr(teacher.email.toLowerCase(), 150),
      username: clampStr(teacher.username, 80, teacher.email.split('@')[0] || 'guru'),
      position: clampStr(teacher.position, 80, 'Guru Mata Pelajaran'),
      homeroomClass: clampStr(teacher.homeroomClass, 60, ''),
      subjects: teacher.subjects.slice(0, 20),
      createdBy: sanitizeId(adminUid, 'admin'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await syncTeacherCatalogAndAssignment(teacher, safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeacherProfileInFirestore(
  teacherId: string,
  profile: { name: string; nip: string; username: string }
): Promise<void> {
  const safeId = sanitizeId(teacherId, 'guru');
  const path = `teachers/${safeId}`;
  try {
    await updateDoc(doc(db, 'teachers', safeId), {
      name: clampStr(profile.name, 150),
      nip: clampStr(profile.nip, 40, '-'),
      username: clampStr(profile.username, 80, 'guru'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTeacherInFirestore(teacher: Teacher): Promise<void> {
  const safeId = sanitizeId(teacher.id, 'guru');
  const path = `teachers/${safeId}`;
  try {
    await updateDoc(doc(db, 'teachers', safeId), {
      name: clampStr(teacher.name, 150),
      nip: clampStr(teacher.nip, 40, '-'),
      email: clampStr(teacher.email.toLowerCase(), 150),
      username: clampStr(teacher.username, 80, teacher.email.split('@')[0] || 'guru'),
      position: clampStr(teacher.position, 80, 'Guru Mata Pelajaran'),
      homeroomClass: clampStr(teacher.homeroomClass, 60, ''),
      subjects: teacher.subjects.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
    await syncTeacherCatalogAndAssignment(teacher, safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'guru');
  const path = `teachers/${safeId}`;
  try {
    let existingEmail = '';
    try {
      const snap = await getDoc(doc(db, 'teachers', safeId));
      if (snap.exists() && typeof snap.data().email === 'string') {
        existingEmail = snap.data().email.toLowerCase();
      }
    } catch {
      // ignore read failure before delete
    }
    await deleteDoc(doc(db, 'teachers', safeId));
    try {
      await deleteDoc(doc(db, 'subjectCatalog', safeId));
      if (existingEmail) {
        await deleteDoc(doc(db, 'homeroomAssignments', existingEmail));
      }
    } catch {
      // best effort cleanup of catalog/assignment
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAdmins(
  onData: (admins: AdminUser[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'admins';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list: AdminUser[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name || 'Admin Kurikulum',
          nip: data.nip || '-',
          email: (data.email || d.id).toLowerCase(),
          roleTitle: data.roleTitle || 'Wakasek Kurikulum',
          createdBy: data.createdBy,
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function addAdminToFirestore(
  admin: Omit<AdminUser, 'id'>,
  creatorUid: string
): Promise<void> {
  const docId = clampStr(admin.email.toLowerCase(), 150);
  const path = `admins/${docId}`;
  try {
    await setDoc(doc(db, 'admins', docId), {
      name: clampStr(admin.name, 150),
      nip: clampStr(admin.nip, 40, '-'),
      email: docId,
      roleTitle: clampStr(admin.roleTitle, 100, 'Admin Kurikulum'),
      createdBy: sanitizeId(creatorUid, 'admin'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminInFirestore(admin: AdminUser): Promise<void> {
  const path = `admins/${admin.id}`;
  try {
    await updateDoc(doc(db, 'admins', admin.id), {
      name: clampStr(admin.name, 150),
      nip: clampStr(admin.nip, 40, '-'),
      roleTitle: clampStr(admin.roleTitle, 100, 'Admin Kurikulum'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminFromFirestore(id: string): Promise<void> {
  const path = `admins/${id}`;
  try {
    await deleteDoc(doc(db, 'admins', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSubmissionToFirestore(
  submissionId: string,
  data: {
    teacherId: string;
    teacherEmail: string;
    teacherName: string;
    subjectId: string;
    subjectName: string;
    className: string;
    academicYear: string;
    semester: 'Ganjil' | 'Genap';
    checklistItemId: string;
    files?: SubmissionFile[];
    fileName: string;
    fileUrl: string;
    fileType: FileType;
    fileSize: string;
    uploadedAt: string;
    notes: string;
    wakasekNotes?: string;
  },
  isExisting: boolean
): Promise<void> {
  const safeId = sanitizeId(submissionId, 'sub');
  const path = `submissions/${safeId}`;
  const sanitizedFiles = sanitizeSubmissionFiles(data.files);
  const effectiveFiles =
    sanitizedFiles.length > 0
      ? sanitizedFiles
      : data.fileName.trim()
      ? sanitizeSubmissionFiles([
          {
            id: 'file-1',
            fileName: data.fileName,
            fileUrl: data.fileUrl,
            fileType: data.fileType,
            fileSize: data.fileSize,
            uploadedAt: data.uploadedAt,
          },
        ])
      : [];
  const primaryFile = effectiveFiles[0];

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'submissions', safeId), {
        files: effectiveFiles,
        fileName: clampStr(primaryFile?.fileName ?? data.fileName, 255),
        fileUrl: clampStr(primaryFile?.fileUrl ?? data.fileUrl, 1000),
        fileType: primaryFile?.fileType ?? data.fileType,
        fileSize: clampStr(primaryFile?.fileSize ?? data.fileSize, 40, '1.8 MB'),
        uploadedAt: clampStr(primaryFile?.uploadedAt ?? data.uploadedAt, 40),
        notes: clampStr(data.notes, 1000),
        status: 'Menunggu Verifikasi',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'submissions', safeId), {
        teacherId: sanitizeId(data.teacherId, 'guru'),
        teacherEmail: clampStr(data.teacherEmail.toLowerCase(), 150),
        teacherName: clampStr(data.teacherName, 150),
        subjectId: sanitizeId(data.subjectId, 'sub'),
        subjectName: clampStr(data.subjectName, 150),
        className: clampStr(data.className, 80, '-'),
        academicYear: clampStr(data.academicYear, 30),
        semester: data.semester,
        checklistItemId: sanitizeId(data.checklistItemId, 'item'),
        status: 'Menunggu Verifikasi',
        files: effectiveFiles,
        fileName: clampStr(primaryFile?.fileName ?? data.fileName, 255),
        fileUrl: clampStr(primaryFile?.fileUrl ?? data.fileUrl, 1000),
        fileType: primaryFile?.fileType ?? data.fileType,
        fileSize: clampStr(primaryFile?.fileSize ?? data.fileSize, 40, '1.8 MB'),
        uploadedAt: clampStr(primaryFile?.uploadedAt ?? data.uploadedAt, 40),
        notes: clampStr(data.notes, 1000),
        wakasekNotes: clampStr(data.wakasekNotes, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateSubmissionFilesInFirestore(
  submissionId: string,
  remainingFiles: SubmissionFile[],
  fallbackUploadedAt = ''
): Promise<void> {
  const safeId = sanitizeId(submissionId, 'sub');
  const path = `submissions/${safeId}`;
  const sanitizedFiles = sanitizeSubmissionFiles(remainingFiles);
  const primaryFile = sanitizedFiles[0];

  try {
    if (sanitizedFiles.length === 0) {
      await updateDoc(doc(db, 'submissions', safeId), {
        files: [],
        fileName: '',
        fileUrl: '',
        fileType: 'pdf',
        fileSize: '',
        uploadedAt: '',
        status: 'Belum Upload',
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'submissions', safeId), {
        files: sanitizedFiles,
        fileName: clampStr(primaryFile.fileName, 255),
        fileUrl: clampStr(primaryFile.fileUrl, 1000),
        fileType: primaryFile.fileType,
        fileSize: clampStr(primaryFile.fileSize, 40, '1.8 MB'),
        uploadedAt: clampStr(primaryFile.uploadedAt || fallbackUploadedAt, 40),
        status: 'Menunggu Verifikasi',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const FILE_CHUNK_CHAR_LIMIT = 650000;

export async function uploadLocalSubmissionFileToFirestore(params: {
  submissionId: string;
  teacherId: string;
  teacherEmail: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Pengguna belum terautentikasi.');
  }

  const base64Clean = params.base64Data.includes(',')
    ? params.base64Data.split(',')[1]
    : params.base64Data;

  const chunks: string[] = [];
  for (let i = 0; i < base64Clean.length; i += FILE_CHUNK_CHAR_LIMIT) {
    chunks.push(base64Clean.slice(i, i + FILE_CHUNK_CHAR_LIMIT));
  }
  if (chunks.length === 0) {
    chunks.push('');
  }
  if (chunks.length > 20) {
    throw new Error('Ukuran berkas melebihi batas maksimal penyimpanan.');
  }

  const baseDocId = sanitizeId(
    `sf-${params.teacherId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    'sf'
  );
  const safeSubmissionId = sanitizeId(params.submissionId, 'sub');
  const safeTeacherId = sanitizeId(params.teacherId, 'guru');
  const safeTeacherEmail = clampStr(params.teacherEmail.toLowerCase(), 150);
  const safeFileName = clampStr(params.fileName, 255, 'dokumen.pdf');
  const safeMimeType = clampStr(params.mimeType, 150, 'application/octet-stream');

  try {
    const batch = writeBatch(db);
    chunks.forEach((chunkStr, idx) => {
      const docId = idx === 0 ? baseDocId : `${baseDocId}_c${idx}`;
      batch.set(doc(db, 'submissionFiles', docId), {
        fileId: baseDocId,
        submissionId: safeSubmissionId,
        teacherId: safeTeacherId,
        teacherEmail: safeTeacherEmail,
        fileName: safeFileName,
        mimeType: safeMimeType,
        chunkIndex: idx,
        totalChunks: chunks.length,
        data: chunkStr,
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return baseDocId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `submissionFiles/${baseDocId}`);
  }
}

export async function fetchSubmissionFileBlobFromFirestore(
  storageDocId: string
): Promise<{ blob: Blob; fileName: string; mimeType: string } | null> {
  const safeId = sanitizeId(storageDocId, 'sf');
  const path = `submissionFiles/${safeId}`;
  try {
    const firstSnap = await getDoc(doc(db, 'submissionFiles', safeId));
    if (!firstSnap.exists()) return null;

    const firstData = firstSnap.data();
    const totalChunks = typeof firstData.totalChunks === 'number' ? firstData.totalChunks : 1;
    const mimeType =
      typeof firstData.mimeType === 'string' && firstData.mimeType
        ? firstData.mimeType
        : 'application/octet-stream';
    const fileName =
      typeof firstData.fileName === 'string' && firstData.fileName
        ? firstData.fileName
        : 'dokumen';

    const chunkStrings: string[] = [String(firstData.data || '')];
    if (totalChunks > 1) {
      const extraPromises = [];
      for (let i = 1; i < totalChunks; i++) {
        extraPromises.push(getDoc(doc(db, 'submissionFiles', `${safeId}_c${i}`)));
      }
      const extraSnaps = await Promise.all(extraPromises);
      for (const snap of extraSnaps) {
        if (snap.exists()) {
          chunkStrings.push(String(snap.data().data || ''));
        }
      }
    }

    const fullBase64 = chunkStrings.join('');
    const binaryStr = atob(fullBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    return {
      blob: new Blob([bytes], { type: mimeType }),
      fileName,
      mimeType,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteStoredSubmissionFileFromFirestore(
  storageDocId?: string
): Promise<void> {
  if (!storageDocId) return;
  const safeId = sanitizeId(storageDocId, 'sf');
  try {
    const firstSnap = await getDoc(doc(db, 'submissionFiles', safeId));
    if (!firstSnap.exists()) return;
    const totalChunks =
      typeof firstSnap.data().totalChunks === 'number' ? firstSnap.data().totalChunks : 1;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'submissionFiles', safeId));
    for (let i = 1; i < totalChunks; i++) {
      batch.delete(doc(db, 'submissionFiles', `${safeId}_c${i}`));
    }
    await batch.commit();
  } catch (error) {
    console.warn('Best-effort cleanup submissionFiles failed:', error);
  }
}

export async function updateSubmissionStatusInFirestore(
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
): Promise<void> {
  const safeId = sanitizeId(submissionId, 'sub');
  const path = `submissions/${safeId}`;
  try {
    const ref = doc(db, 'submissions', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: newStatus,
        wakasekNotes: clampStr(wakasekNotes, 1000),
        updatedAt: serverTimestamp(),
      });
    } else if (fallbackContext) {
      await setDoc(ref, {
        teacherId: sanitizeId(fallbackContext.teacherId, 'guru'),
        teacherEmail: clampStr(fallbackContext.teacherEmail.toLowerCase(), 150),
        teacherName: clampStr(fallbackContext.teacherName, 150),
        subjectId: sanitizeId(fallbackContext.subjectId, 'sub'),
        subjectName: clampStr(fallbackContext.subjectName, 150),
        className: clampStr(fallbackContext.className, 80, '-'),
        academicYear: clampStr(fallbackContext.academicYear, 30),
        semester: fallbackContext.semester,
        checklistItemId: sanitizeId(fallbackContext.checklistItemId, 'item'),
        status: newStatus,
        wakasekNotes: clampStr(wakasekNotes, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================
// Homeroom / Wali Kelas Operations
// =========================================================

function clampNum(value: number | undefined, min: number, max: number, fallback = 0): number {
  const parsed = typeof value === 'number' && !Number.isNaN(value) ? value : fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

const VALID_ATTITUDES: StudentAttitude[] = ['Sangat Baik', 'Baik', 'Cukup', 'Perlu Bimbingan'];
const VALID_LOG_CATEGORIES: HomeroomLogCategory[] = [
  'Prestasi',
  'Akademik',
  'Kedisiplinan',
  'Konseling',
  'Umum',
];

export function subscribeHomeroomStudents(
  isAdminUser: boolean,
  userEmail: string,
  onData: (students: HomeroomStudent[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'homeroomStudents';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('teacherEmail', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: HomeroomStudent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          nis: data.nis || '',
          name: data.name || '',
          gender: data.gender === 'P' ? 'P' : 'L',
          sickDays: typeof data.sickDays === 'number' ? data.sickDays : 0,
          permitDays: typeof data.permitDays === 'number' ? data.permitDays : 0,
          alphaDays: typeof data.alphaDays === 'number' ? data.alphaDays : 0,
          formativeScore: typeof data.formativeScore === 'number' ? data.formativeScore : 0,
          midtermScore: typeof data.midtermScore === 'number' ? data.midtermScore : 0,
          finalScore: typeof data.finalScore === 'number' ? data.finalScore : 0,
          finalGrade: typeof data.finalGrade === 'number' ? data.finalGrade : 0,
          attitude: VALID_ATTITUDES.includes(data.attitude) ? data.attitude : 'Baik',
          notes: data.notes || '',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveHomeroomStudentToFirestore(
  student: Omit<HomeroomStudent, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(student.id, 'hs');
  const path = `homeroomStudents/${safeId}`;
  const formativeScore = clampNum(student.formativeScore, 0, 100, 0);
  const midtermScore = clampNum(student.midtermScore, 0, 100, 0);
  const finalScore = clampNum(student.finalScore, 0, 100, 0);
  const computedFinal = Math.round((formativeScore + midtermScore + finalScore) / 3);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'homeroomStudents', safeId), {
        nis: clampStr(student.nis, 30),
        name: clampStr(student.name, 150),
        gender: student.gender === 'P' ? 'P' : 'L',
        sickDays: clampNum(student.sickDays, 0, 365, 0),
        permitDays: clampNum(student.permitDays, 0, 365, 0),
        alphaDays: clampNum(student.alphaDays, 0, 365, 0),
        formativeScore,
        midtermScore,
        finalScore,
        finalGrade: clampNum(student.finalGrade ?? computedFinal, 0, 100, computedFinal),
        attitude: VALID_ATTITUDES.includes(student.attitude) ? student.attitude : 'Baik',
        notes: clampStr(student.notes, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'homeroomStudents', safeId), {
        teacherId: sanitizeId(student.teacherId, 'guru'),
        teacherEmail: clampStr(student.teacherEmail.toLowerCase(), 150),
        className: clampStr(student.className, 60, '-'),
        academicYear: clampStr(student.academicYear, 30),
        semester: student.semester === 'Genap' ? 'Genap' : 'Ganjil',
        nis: clampStr(student.nis, 30),
        name: clampStr(student.name, 150),
        gender: student.gender === 'P' ? 'P' : 'L',
        sickDays: clampNum(student.sickDays, 0, 365, 0),
        permitDays: clampNum(student.permitDays, 0, 365, 0),
        alphaDays: clampNum(student.alphaDays, 0, 365, 0),
        formativeScore,
        midtermScore,
        finalScore,
        finalGrade: clampNum(student.finalGrade ?? computedFinal, 0, 100, computedFinal),
        attitude: VALID_ATTITUDES.includes(student.attitude) ? student.attitude : 'Baik',
        notes: clampStr(student.notes, 500),
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteHomeroomStudentFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'hs');
  const path = `homeroomStudents/${safeId}`;
  try {
    await deleteDoc(doc(db, 'homeroomStudents', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeHomeroomLogs(
  isAdminUser: boolean,
  userEmail: string,
  onData: (logs: HomeroomLog[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'homeroomLogs';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('teacherEmail', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: HomeroomLog[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          date: data.date || '',
          studentName: data.studentName || '',
          category: VALID_LOG_CATEGORIES.includes(data.category) ? data.category : 'Umum',
          description: data.description || '',
          followUp: data.followUp || '',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function addHomeroomLogToFirestore(
  log: Omit<HomeroomLog, 'createdBy'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(log.id, 'hl');
  const path = `homeroomLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'homeroomLogs', safeId), {
      teacherId: sanitizeId(log.teacherId, 'guru'),
      teacherEmail: clampStr(log.teacherEmail.toLowerCase(), 150),
      className: clampStr(log.className, 60, '-'),
      academicYear: clampStr(log.academicYear, 30),
      semester: log.semester === 'Genap' ? 'Genap' : 'Ganjil',
      date: clampStr(log.date, 30),
      studentName: clampStr(log.studentName, 150),
      category: VALID_LOG_CATEGORIES.includes(log.category) ? log.category : 'Umum',
      description: clampStr(log.description, 1000),
      followUp: clampStr(log.followUp, 500),
      createdBy: sanitizeId(uid, 'user'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteHomeroomLogFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'hl');
  const path = `homeroomLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'homeroomLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeHomeroomProfiles(
  isAdminUser: boolean,
  userEmail: string,
  onData: (profiles: HomeroomProfile[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'homeroomProfiles';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('teacherEmail', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: HomeroomProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          classLeader: data.classLeader || '',
          viceLeader: data.viceLeader || '',
          secretary: data.secretary || '',
          treasurer: data.treasurer || '',
          homeroomGoal: data.homeroomGoal || '',
          createdBy: data.createdBy,
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveHomeroomProfileToFirestore(
  profile: Omit<HomeroomProfile, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(profile.id, 'hp');
  const path = `homeroomProfiles/${safeId}`;
  try {
    if (isExisting) {
      await updateDoc(doc(db, 'homeroomProfiles', safeId), {
        classLeader: clampStr(profile.classLeader, 120),
        viceLeader: clampStr(profile.viceLeader, 120),
        secretary: clampStr(profile.secretary, 120),
        treasurer: clampStr(profile.treasurer, 120),
        homeroomGoal: clampStr(profile.homeroomGoal, 1000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'homeroomProfiles', safeId), {
        teacherId: sanitizeId(profile.teacherId, 'guru'),
        teacherEmail: clampStr(profile.teacherEmail.toLowerCase(), 150),
        className: clampStr(profile.className, 60, '-'),
        academicYear: clampStr(profile.academicYear, 30),
        semester: profile.semester === 'Genap' ? 'Genap' : 'Ganjil',
        classLeader: clampStr(profile.classLeader, 120),
        viceLeader: clampStr(profile.viceLeader, 120),
        secretary: clampStr(profile.secretary, 120),
        treasurer: clampStr(profile.treasurer, 120),
        homeroomGoal: clampStr(profile.homeroomGoal, 1000),
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// =========================================================
// Subject Teacher Student Grades (Data Nilai Guru)
// =========================================================

export function subscribeStudentGrades(
  isAdminUser: boolean,
  userEmail: string,
  onData: (grades: StudentGrade[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'studentGrades';
  const q = isAdminUser
    ? collection(db, path)
    : query(collection(db, path), where('teacherEmail', '==', userEmail.toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const list: StudentGrade[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          subjectId: data.subjectId,
          subjectName: data.subjectName || '',
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          nis: data.nis || '',
          studentName: data.studentName || '',
          dailyScore: typeof data.dailyScore === 'number' ? data.dailyScore : 0,
          formativeScore: typeof data.formativeScore === 'number' ? data.formativeScore : 0,
          midtermScore: typeof data.midtermScore === 'number' ? data.midtermScore : 0,
          finalScore: typeof data.finalScore === 'number' ? data.finalScore : 0,
          finalGrade: typeof data.finalGrade === 'number' ? data.finalGrade : 0,
          kkm: typeof data.kkm === 'number' ? data.kkm : 75,
          notes: data.notes || '',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => a.studentName.localeCompare(b.studentName));
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveStudentGradeToFirestore(
  grade: Omit<StudentGrade, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(grade.id, 'sg');
  const path = `studentGrades/${safeId}`;
  const dailyScore = clampNum(grade.dailyScore, 0, 100, 0);
  const formativeScore = clampNum(grade.formativeScore, 0, 100, 0);
  const midtermScore = clampNum(grade.midtermScore, 0, 100, 0);
  const finalScore = clampNum(grade.finalScore, 0, 100, 0);
  const computedFinal = Math.round((dailyScore + formativeScore + midtermScore + finalScore) / 4);
  const finalGrade = clampNum(grade.finalGrade ?? computedFinal, 0, 100, computedFinal);
  const kkm = clampNum(grade.kkm, 0, 100, 75);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'studentGrades', safeId), {
        nis: clampStr(grade.nis, 30),
        studentName: clampStr(grade.studentName, 150),
        dailyScore,
        formativeScore,
        midtermScore,
        finalScore,
        finalGrade,
        kkm,
        notes: clampStr(grade.notes, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'studentGrades', safeId), {
        teacherId: sanitizeId(grade.teacherId, 'guru'),
        teacherEmail: clampStr(grade.teacherEmail.toLowerCase(), 150),
        subjectId: sanitizeId(grade.subjectId, 'sub'),
        subjectName: clampStr(grade.subjectName, 150, 'Mata Pelajaran'),
        className: clampStr(grade.className, 60, '-'),
        academicYear: clampStr(grade.academicYear, 30),
        semester: grade.semester === 'Genap' ? 'Genap' : 'Ganjil',
        nis: clampStr(grade.nis, 30),
        studentName: clampStr(grade.studentName, 150),
        dailyScore,
        formativeScore,
        midtermScore,
        finalScore,
        finalGrade,
        kkm,
        notes: clampStr(grade.notes, 500),
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function bulkSaveStudentGradesToFirestore(
  grades: Omit<StudentGrade, 'createdBy'>[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');
  if (grades.length === 0) return;

  try {
    for (let i = 0; i < grades.length; i += 400) {
      const slice = grades.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const grade of slice) {
        const safeId = sanitizeId(grade.id, 'sg');
        const dailyScore = clampNum(grade.dailyScore, 0, 100, 0);
        const formativeScore = clampNum(grade.formativeScore, 0, 100, 0);
        const midtermScore = clampNum(grade.midtermScore, 0, 100, 0);
        const finalScore = clampNum(grade.finalScore, 0, 100, 0);
        const computedFinal = Math.round((dailyScore + formativeScore + midtermScore + finalScore) / 4);
        batch.set(doc(db, 'studentGrades', safeId), {
          teacherId: sanitizeId(grade.teacherId, 'guru'),
          teacherEmail: clampStr(grade.teacherEmail.toLowerCase(), 150),
          subjectId: sanitizeId(grade.subjectId, 'sub'),
          subjectName: clampStr(grade.subjectName, 150, 'Mata Pelajaran'),
          className: clampStr(grade.className, 60, '-'),
          academicYear: clampStr(grade.academicYear, 30),
          semester: grade.semester === 'Genap' ? 'Genap' : 'Ganjil',
          nis: clampStr(grade.nis, 30),
          studentName: clampStr(grade.studentName, 150),
          dailyScore,
          formativeScore,
          midtermScore,
          finalScore,
          finalGrade: clampNum(grade.finalGrade ?? computedFinal, 0, 100, computedFinal),
          kkm: clampNum(grade.kkm, 0, 100, 75),
          notes: clampStr(grade.notes, 500),
          createdBy: sanitizeId(uid, 'user'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'studentGrades');
  }
}

export async function deleteStudentGradeFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'sg');
  const path = `studentGrades/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studentGrades', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// School Student Roster (Data Siswa)
// =========================================================

const VALID_STUDENT_STATUSES: StudentStatus[] = ['Aktif', 'Pindah', 'Lulus'];

export function subscribeStudents(
  onData: (students: Student[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'students';
  const q = query(collection(db, path), where('visibility', '==', 'school'));

  return onSnapshot(
    q,
    (snap) => {
      const list: Student[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId || 'admin',
          nis: data.nis || '',
          nisn: data.nisn || '',
          name: data.name || '',
          gender: data.gender === 'P' ? 'P' : 'L',
          className: data.className || '-',
          academicYear: data.academicYear || '',
          status: VALID_STUDENT_STATUSES.includes(data.status) ? data.status : 'Aktif',
          notes: data.notes || '',
          visibility: 'school',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => {
        const clsCmp = a.className.localeCompare(b.className);
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name);
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

function safeTrimStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeAcademicYear(raw: unknown): string {
  const cleaned = safeTrimStr(raw, 30);
  if (cleaned.length >= 4) return cleaned;
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
}

function sanitizeClassName(raw: unknown): string {
  const cleaned = safeTrimStr(raw, 60);
  return cleaned.length > 0 ? cleaned : '-';
}

export async function saveStudentToFirestore(
  student: Omit<Student, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const cleanName = safeTrimStr(student.name, 150);
  if (!cleanName) throw new Error('Nama lengkap siswa tidak boleh kosong.');

  const safeId = sanitizeId(student.id, 'st');
  const path = `students/${safeId}`;
  const status: StudentStatus = VALID_STUDENT_STATUSES.includes(student.status)
    ? student.status
    : 'Aktif';

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'students', safeId), {
        nis: safeTrimStr(student.nis, 30),
        nisn: safeTrimStr(student.nisn, 30),
        name: cleanName,
        gender: student.gender === 'P' ? 'P' : 'L',
        className: sanitizeClassName(student.className),
        academicYear: sanitizeAcademicYear(student.academicYear),
        status,
        notes: safeTrimStr(student.notes, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'students', safeId), {
        teacherId: sanitizeId(student.teacherId || 'admin', 'admin'),
        nis: safeTrimStr(student.nis, 30),
        nisn: safeTrimStr(student.nisn, 30),
        name: cleanName,
        gender: student.gender === 'P' ? 'P' : 'L',
        className: sanitizeClassName(student.className),
        academicYear: sanitizeAcademicYear(student.academicYear),
        status,
        notes: safeTrimStr(student.notes, 500),
        visibility: 'school',
        createdBy: ID_REGEX.test(uid) ? uid : sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function bulkSaveStudentsToFirestore(
  students: Omit<Student, 'createdBy'>[],
  onProgress?: (saved: number, total: number) => void
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi. Silakan login ulang.');

  const validStudents = students.filter((s) => safeTrimStr(s.name, 150).length > 0);
  if (validStudents.length === 0) {
    throw new Error('Tidak ada data siswa valid untuk disimpan (nama siswa kosong).');
  }

  const safeCreatorUid = ID_REGEX.test(uid) ? uid : sanitizeId(uid, 'user');
  const BATCH_SIZE = 100;
  let savedCount = 0;

  try {
    const usedIds = new Set<string>();
    for (let i = 0; i < validStudents.length; i += BATCH_SIZE) {
      const slice = validStudents.slice(i, i + BATCH_SIZE);
      const batch = writeBatch(db);
      for (let j = 0; j < slice.length; j++) {
        const student = slice[j];
        let safeId = sanitizeId(student.id, `st-${i + j}`);
        if (usedIds.has(safeId)) {
          safeId = sanitizeId(`${safeId}-${i + j}-${Math.random().toString(36).slice(2, 5)}`, 'st');
        }
        usedIds.add(safeId);

        const status: StudentStatus = VALID_STUDENT_STATUSES.includes(student.status)
          ? student.status
          : 'Aktif';

        batch.set(doc(db, 'students', safeId), {
          teacherId: sanitizeId(student.teacherId || 'admin', 'admin'),
          nis: safeTrimStr(student.nis, 30),
          nisn: safeTrimStr(student.nisn, 30),
          name: safeTrimStr(student.name, 150),
          gender: student.gender === 'P' ? 'P' : 'L',
          className: sanitizeClassName(student.className),
          academicYear: sanitizeAcademicYear(student.academicYear),
          status,
          notes: safeTrimStr(student.notes, 500),
          visibility: 'school',
          createdBy: safeCreatorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      savedCount += slice.length;
      onProgress?.(savedCount, validStudents.length);
    }
  } catch (error) {
    if (savedCount > 0) {
      const rawMsg = error instanceof Error ? error.message : String(error);
      throw new Error(
        JSON.stringify({
          error: rawMsg,
          operationType: OperationType.WRITE,
          path: 'students',
          savedCount,
          totalCount: validStudents.length,
          authInfo: {
            userId: auth.currentUser?.uid,
            email: auth.currentUser?.email,
            emailVerified: auth.currentUser?.emailVerified,
          },
        })
      );
    }
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function deleteStudentFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'st');
  const path = `students/${safeId}`;
  try {
    await deleteDoc(doc(db, 'students', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Subject Catalog & Wali Kelas Leger Nilai Subscriptions
// =========================================================

export function subscribeSubjectCatalog(
  onData: (entries: SubjectCatalogEntry[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'subjectCatalog';
  const q = query(collection(db, path), where('visibility', '==', 'school'));
  return onSnapshot(
    q,
    (snap) => {
      const list: SubjectCatalogEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          teacherId: data.teacherId || d.id,
          teacherName: data.teacherName || 'Guru',
          position: data.position || 'Guru Mata Pelajaran',
          homeroomClass: data.homeroomClass || '',
          subjects: Array.isArray(data.subjects) ? data.subjects : [],
          visibility: 'school',
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function checkHasHomeroomAssignment(userEmail: string): Promise<string | null> {
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const snap = await getDoc(doc(db, 'homeroomAssignments', cleanEmail));
    if (snap.exists() && typeof snap.data().homeroomClass === 'string') {
      return snap.data().homeroomClass;
    }
    return null;
  } catch {
    return null;
  }
}

export function subscribeHomeroomClassGrades(
  homeroomClass: string,
  onData: (grades: StudentGrade[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'studentGrades';
  const q = query(collection(db, path), where('className', '==', homeroomClass));
  return onSnapshot(
    q,
    (snap) => {
      const list: StudentGrade[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          subjectId: data.subjectId,
          subjectName: data.subjectName || '',
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          nis: data.nis || '',
          studentName: data.studentName || '',
          dailyScore: typeof data.dailyScore === 'number' ? data.dailyScore : 0,
          formativeScore: typeof data.formativeScore === 'number' ? data.formativeScore : 0,
          midtermScore: typeof data.midtermScore === 'number' ? data.midtermScore : 0,
          finalScore: typeof data.finalScore === 'number' ? data.finalScore : 0,
          finalGrade: typeof data.finalGrade === 'number' ? data.finalGrade : 0,
          kkm: typeof data.kkm === 'number' ? data.kkm : 75,
          notes: data.notes || '',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => a.studentName.localeCompare(b.studentName));
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

// =========================================================
// Subject Teacher Student Attendance & Teaching Agenda
// =========================================================

const VALID_ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Hadir',
  'Sakit',
  'Izin',
  'Alpha',
  'Terlambat',
];

const VALID_AGENDA_STATUSES: TeachingAgendaStatus[] = [
  'Terlaksana',
  'Tugas Mandiri',
  'Tertunda',
];

function sanitizeAttendanceRecords(records: AttendanceRecord[]): AttendanceRecord[] {
  if (!Array.isArray(records)) return [];
  return records
    .filter((r) => Boolean(r && typeof r.studentName === 'string' && r.studentName.trim()))
    .slice(0, 80)
    .map((r, idx) => ({
      studentId: sanitizeId(r.studentId || `st-${idx + 1}`, 'st'),
      nis: clampStr(r.nis, 30),
      studentName: clampStr(r.studentName, 150, 'Siswa'),
      status: VALID_ATTENDANCE_STATUSES.includes(r.status) ? r.status : 'Hadir',
      note: clampStr(r.note, 200),
    }));
}

export function subscribeAttendanceSessions(
  isAdminUser: boolean,
  userEmail: string,
  onData: (sessions: AttendanceSession[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'attendanceSessions';
  const q = isAdminUser
    ? query(collection(db, path), limit(1000))
    : query(
        collection(db, path),
        where('teacherEmail', '==', userEmail.toLowerCase()),
        limit(300)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: AttendanceSession[] = snap.docs.map((d) => {
        const data = d.data();
        const records = sanitizeAttendanceRecords(
          Array.isArray(data.records) ? (data.records as AttendanceRecord[]) : []
        );
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          subjectId: data.subjectId,
          subjectName: data.subjectName || '',
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          date: data.date || '',
          meetingNumber: typeof data.meetingNumber === 'number' ? data.meetingNumber : 1,
          timeSlot: data.timeSlot || '',
          topic: data.topic || '',
          records,
          presentCount: typeof data.presentCount === 'number' ? data.presentCount : 0,
          sickCount: typeof data.sickCount === 'number' ? data.sickCount : 0,
          permitCount: typeof data.permitCount === 'number' ? data.permitCount : 0,
          alphaCount: typeof data.alphaCount === 'number' ? data.alphaCount : 0,
          lateCount: typeof data.lateCount === 'number' ? data.lateCount : 0,
          totalStudents: typeof data.totalStudents === 'number' ? data.totalStudents : records.length,
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.meetingNumber - a.meetingNumber;
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveAttendanceSessionToFirestore(
  session: Omit<AttendanceSession, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(session.id, 'att');
  const path = `attendanceSessions/${safeId}`;
  const records = sanitizeAttendanceRecords(session.records);
  if (records.length === 0) {
    throw new Error('Minimal 1 data kehadiran siswa wajib diisi.');
  }

  let presentCount = 0;
  let sickCount = 0;
  let permitCount = 0;
  let alphaCount = 0;
  let lateCount = 0;
  for (const r of records) {
    if (r.status === 'Hadir') presentCount++;
    else if (r.status === 'Sakit') sickCount++;
    else if (r.status === 'Izin') permitCount++;
    else if (r.status === 'Alpha') alphaCount++;
    else if (r.status === 'Terlambat') lateCount++;
  }

  const meetingNumber = clampNum(session.meetingNumber, 1, 500, 1);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'attendanceSessions', safeId), {
        date: clampStr(session.date, 20),
        meetingNumber,
        timeSlot: clampStr(session.timeSlot, 60),
        topic: clampStr(session.topic, 200),
        records,
        presentCount,
        sickCount,
        permitCount,
        alphaCount,
        lateCount,
        totalStudents: records.length,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'attendanceSessions', safeId), {
        teacherId: sanitizeId(session.teacherId, 'guru'),
        teacherEmail: clampStr(session.teacherEmail.toLowerCase(), 150),
        subjectId: sanitizeId(session.subjectId, 'sub'),
        subjectName: clampStr(session.subjectName, 150, 'Mata Pelajaran'),
        className: clampStr(session.className, 60, '-'),
        academicYear: clampStr(session.academicYear, 30),
        semester: session.semester === 'Genap' ? 'Genap' : 'Ganjil',
        date: clampStr(session.date, 20),
        meetingNumber,
        timeSlot: clampStr(session.timeSlot, 60),
        topic: clampStr(session.topic, 200),
        records,
        presentCount,
        sickCount,
        permitCount,
        alphaCount,
        lateCount,
        totalStudents: records.length,
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAttendanceSessionFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'att');
  const path = `attendanceSessions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'attendanceSessions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTeachingAgendas(
  isAdminUser: boolean,
  userEmail: string,
  onData: (agendas: TeachingAgenda[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'teachingAgendas';
  const q = isAdminUser
    ? query(collection(db, path), limit(1000))
    : query(
        collection(db, path),
        where('teacherEmail', '==', userEmail.toLowerCase()),
        limit(300)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: TeachingAgenda[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          subjectId: data.subjectId,
          subjectName: data.subjectName || '',
          className: data.className || '-',
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          date: data.date || '',
          timeSlot: data.timeSlot || '',
          meetingNumber: typeof data.meetingNumber === 'number' ? data.meetingNumber : 1,
          topic: data.topic || '',
          learningObjective: data.learningObjective || '',
          learningMethod: data.learningMethod || '',
          attendanceSummary: data.attendanceSummary || '',
          presentCount: typeof data.presentCount === 'number' ? data.presentCount : 0,
          absentCount: typeof data.absentCount === 'number' ? data.absentCount : 0,
          reflection: data.reflection || '',
          status: VALID_AGENDA_STATUSES.includes(data.status) ? data.status : 'Terlaksana',
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.meetingNumber - a.meetingNumber;
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveTeachingAgendaToFirestore(
  agenda: Omit<TeachingAgenda, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(agenda.id, 'ag');
  const path = `teachingAgendas/${safeId}`;
  const meetingNumber = clampNum(agenda.meetingNumber, 1, 500, 1);
  const presentCount = clampNum(agenda.presentCount, 0, 100, 0);
  const absentCount = clampNum(agenda.absentCount, 0, 100, 0);
  const status: TeachingAgendaStatus = VALID_AGENDA_STATUSES.includes(agenda.status)
    ? agenda.status
    : 'Terlaksana';

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'teachingAgendas', safeId), {
        date: clampStr(agenda.date, 20),
        timeSlot: clampStr(agenda.timeSlot, 60),
        meetingNumber,
        topic: clampStr(agenda.topic, 200, 'Materi Pembelajaran'),
        learningObjective: clampStr(agenda.learningObjective, 500),
        learningMethod: clampStr(agenda.learningMethod, 200),
        attendanceSummary: clampStr(agenda.attendanceSummary, 200),
        presentCount,
        absentCount,
        reflection: clampStr(agenda.reflection, 1000),
        status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'teachingAgendas', safeId), {
        teacherId: sanitizeId(agenda.teacherId, 'guru'),
        teacherEmail: clampStr(agenda.teacherEmail.toLowerCase(), 150),
        subjectId: sanitizeId(agenda.subjectId, 'sub'),
        subjectName: clampStr(agenda.subjectName, 150, 'Mata Pelajaran'),
        className: clampStr(agenda.className, 60, '-'),
        academicYear: clampStr(agenda.academicYear, 30),
        semester: agenda.semester === 'Genap' ? 'Genap' : 'Ganjil',
        date: clampStr(agenda.date, 20),
        timeSlot: clampStr(agenda.timeSlot, 60),
        meetingNumber,
        topic: clampStr(agenda.topic, 200, 'Materi Pembelajaran'),
        learningObjective: clampStr(agenda.learningObjective, 500),
        learningMethod: clampStr(agenda.learningMethod, 200),
        attendanceSummary: clampStr(agenda.attendanceSummary, 200),
        presentCount,
        absentCount,
        reflection: clampStr(agenda.reflection, 1000),
        status,
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTeachingAgendaFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'ag');
  const path = `teachingAgendas/${safeId}`;
  try {
    await deleteDoc(doc(db, 'teachingAgendas', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Guru Wali (Siswa Dampingan & Jurnal Pendampingan)
// =========================================================

const VALID_GURU_WALI_ASPECTS: GuruWaliAspect[] = [
  'Akademik',
  'Karakter & Sikap',
  'Kedisiplinan',
  'Minat & Bakat',
  'Konseling & Sosial',
  'Komunikasi Orang Tua',
];

const VALID_GURU_WALI_STATUSES: GuruWaliProgressStatus[] = [
  'Baik / Berkembang',
  'Perlu Pendampingan',
  'Prioritas Tindak Lanjut',
];

function sanitizeStudentIdsList(ids: string[]): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const safe = sanitizeId(trimmed, 'st');
    if (!seen.has(safe)) {
      seen.add(safe);
      clean.push(safe);
    }
    if (clean.length >= 60) break;
  }
  return clean;
}

export function subscribeGuruWaliAssignments(
  isAdminUser: boolean,
  userEmail: string,
  onData: (assignments: GuruWaliAssignment[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'guruWaliAssignments';
  const q = isAdminUser
    ? query(collection(db, path), limit(500))
    : query(
        collection(db, path),
        where('teacherEmail', '==', userEmail.toLowerCase()),
        limit(50)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: GuruWaliAssignment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          studentIds: sanitizeStudentIdsList(
            Array.isArray(data.studentIds) ? (data.studentIds as string[]) : []
          ),
          notes: data.notes || '',
          createdBy: data.createdBy,
        };
      });
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveGuruWaliAssignmentToFirestore(
  assignment: Omit<GuruWaliAssignment, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(assignment.id, 'gwa');
  const path = `guruWaliAssignments/${safeId}`;
  const cleanStudentIds = sanitizeStudentIdsList(assignment.studentIds);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'guruWaliAssignments', safeId), {
        studentIds: cleanStudentIds,
        notes: clampStr(assignment.notes, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'guruWaliAssignments', safeId), {
        teacherId: sanitizeId(assignment.teacherId, 'guru'),
        teacherEmail: clampStr(assignment.teacherEmail.toLowerCase(), 150),
        academicYear: clampStr(assignment.academicYear, 30),
        semester: assignment.semester === 'Genap' ? 'Genap' : 'Ganjil',
        studentIds: cleanStudentIds,
        notes: clampStr(assignment.notes, 500),
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export function subscribeGuruWaliRecords(
  isAdminUser: boolean,
  userEmail: string,
  onData: (records: GuruWaliRecord[]) => void,
  callbacks?: { onOffline?: () => void; onError?: (err: Error) => void }
): Unsubscribe {
  const path = 'guruWaliRecords';
  const q = isAdminUser
    ? query(collection(db, path), limit(1000))
    : query(
        collection(db, path),
        where('teacherEmail', '==', userEmail.toLowerCase()),
        limit(500)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: GuruWaliRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          teacherId: data.teacherId,
          teacherEmail: data.teacherEmail,
          academicYear: data.academicYear || '',
          semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
          date: data.date || '',
          studentId: data.studentId || 'manual',
          nis: data.nis || '',
          studentName: data.studentName || '',
          className: data.className || '-',
          aspect: VALID_GURU_WALI_ASPECTS.includes(data.aspect) ? data.aspect : 'Akademik',
          progressStatus: VALID_GURU_WALI_STATUSES.includes(data.progressStatus)
            ? data.progressStatus
            : 'Baik / Berkembang',
          topic: data.topic || '',
          followUp: data.followUp || '',
          parentContacted: Boolean(data.parentContacted),
          createdBy: data.createdBy,
        };
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      onData(list);
    },
    (error) =>
      handleSnapshotError(
        error,
        OperationType.LIST,
        path,
        callbacks?.onOffline,
        callbacks?.onError
      )
  );
}

export async function saveGuruWaliRecordToFirestore(
  record: Omit<GuruWaliRecord, 'createdBy'>,
  isExisting: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terautentikasi.');

  const safeId = sanitizeId(record.id, 'gwr');
  const path = `guruWaliRecords/${safeId}`;
  const aspect: GuruWaliAspect = VALID_GURU_WALI_ASPECTS.includes(record.aspect)
    ? record.aspect
    : 'Akademik';
  const progressStatus: GuruWaliProgressStatus = VALID_GURU_WALI_STATUSES.includes(
    record.progressStatus
  )
    ? record.progressStatus
    : 'Baik / Berkembang';

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'guruWaliRecords', safeId), {
        date: clampStr(record.date, 20),
        studentId: sanitizeId(record.studentId || 'manual', 'st'),
        nis: clampStr(record.nis, 30),
        studentName: clampStr(record.studentName, 150, 'Siswa'),
        className: clampStr(record.className, 60, '-'),
        aspect,
        progressStatus,
        topic: clampStr(record.topic, 200, 'Pendampingan Siswa'),
        followUp: clampStr(record.followUp, 500),
        parentContacted: Boolean(record.parentContacted),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'guruWaliRecords', safeId), {
        teacherId: sanitizeId(record.teacherId, 'guru'),
        teacherEmail: clampStr(record.teacherEmail.toLowerCase(), 150),
        academicYear: clampStr(record.academicYear, 30),
        semester: record.semester === 'Genap' ? 'Genap' : 'Ganjil',
        date: clampStr(record.date, 20),
        studentId: sanitizeId(record.studentId || 'manual', 'st'),
        nis: clampStr(record.nis, 30),
        studentName: clampStr(record.studentName, 150, 'Siswa'),
        className: clampStr(record.className, 60, '-'),
        aspect,
        progressStatus,
        topic: clampStr(record.topic, 200, 'Pendampingan Siswa'),
        followUp: clampStr(record.followUp, 500),
        parentContacted: Boolean(record.parentContacted),
        createdBy: sanitizeId(uid, 'user'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGuruWaliRecordFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id, 'gwr');
  const path = `guruWaliRecords/${safeId}`;
  try {
    await deleteDoc(doc(db, 'guruWaliRecords', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

