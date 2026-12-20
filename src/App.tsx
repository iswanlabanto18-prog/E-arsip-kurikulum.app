import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, isOfflineOrNetworkError, reconnectFirestore } from './firebase';
import {
  AdminUser,
  Role,
  Teacher,
  Submission,
  ChecklistItem,
  VerificationStatus,
  AppSettings,
  getSubmissionFiles,
} from './types';
import { INITIAL_SETTINGS } from './data/initialData';
import {
  ADMIN_EMAIL,
  checkIsAdmin,
  seedInitialDataIfEmpty,
  subscribeAdmins,
  subscribeSettings,
  subscribeChecklistItems,
  subscribeTeachers,
  subscribeSubmissions,
  saveSettingsToFirestore,
  addChecklistItemToFirestore,
  deleteChecklistItemFromFirestore,
  addAdminToFirestore,
  updateAdminInFirestore,
  deleteAdminFromFirestore,
  addTeacherToFirestore,
  updateTeacherProfileInFirestore,
  updateTeacherInFirestore,
  deleteTeacherFromFirestore,
  saveSubmissionToFirestore,
  updateSubmissionFilesInFirestore,
  deleteStoredSubmissionFileFromFirestore,
  updateSubmissionStatusInFirestore,
} from './services/firestoreService';
import { LoginScreen } from './components/LoginScreen';
import { Navbar } from './components/Navbar';
import { WakasekDashboard } from './components/WakasekDashboard';
import { GuruDashboard } from './components/GuruDashboard';
import { UploadModal } from './components/UploadModal';
import { DetailReviewModal } from './components/DetailReviewModal';
import { TeacherChecklistReviewModal } from './components/TeacherChecklistReviewModal';
import { ManageChecklistModal } from './components/ManageChecklistModal';
import { ManageUsersModal } from './components/ManageUsersModal';
import { ReportModal } from './components/ReportModal';
import { SettingsModal } from './components/SettingsModal';
import { EditProfileModal } from './components/EditProfileModal';
import { Loader2, WifiOff, RefreshCw, LogOut, AlertCircle } from 'lucide-react';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [teachersLoaded, setTeachersLoaded] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [reconnecting, setReconnecting] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Modal States
  const [uploadModalData, setUploadModalData] = useState<{
    checklistItem: ChecklistItem;
    existingSubmission?: Submission;
    subjectId: string;
  } | null>(null);

  const [detailModalData, setDetailModalData] = useState<{
    submission: Submission;
    checklistItem: ChecklistItem;
  } | null>(null);

  const [reviewModalData, setReviewModalData] = useState<{
    submission: Submission;
    teacher: Teacher;
    subject: { id: string; name: string; classes: string[] };
  } | null>(null);

  const [isManageChecklistOpen, setIsManageChecklistOpen] = useState(false);
  const [isManageTeachersOpen, setIsManageTeachersOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(
    null
  );

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  if (fatalError) {
    throw fatalError;
  }

  // Auth listener (never blocked on Firestore seeding)
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setIsAdmin(false);
        setAdmins([]);
        setTeachers([]);
        setChecklistItems([]);
        setSubmissions([]);
        setTeachersLoaded(false);
        setLoadTimedOut(false);
        setAuthReady(true);
        return;
      }

      setTeachersLoaded(false);
      setLoadTimedOut(false);
      let adminStatus = false;
      try {
        adminStatus = await checkIsAdmin(user.uid, user.email);
      } catch (err) {
        console.warn('checkIsAdmin check failed:', err);
      }
      setFirebaseUser(user);
      setIsAdmin(adminStatus);
      setAuthReady(true);
    });

    return () => unsubAuth();
  }, []);

  // Prevent endless spinner if Firestore is offline on first boot
  useEffect(() => {
    if (!authReady || !firebaseUser || teachersLoaded) return;
    const timer = setTimeout(() => {
      setLoadTimedOut(true);
    }, 10000);
    return () => clearTimeout(timer);
  }, [authReady, firebaseUser, teachersLoaded]);

  // Background initial seeding for Admin (retries automatically without blocking authReady)
  const runSeedForAdmin = useCallback(async (uid: string) => {
    try {
      const result = await seedInitialDataIfEmpty(uid);
      if (result.offline) {
        setIsOffline(true);
      } else if (result.ok) {
        setIsOffline(false);
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        setIsOffline(true);
      } else {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) return;
    void runSeedForAdmin(firebaseUser.uid);
  }, [authReady, firebaseUser, isAdmin, runSeedForAdmin]);

  const handleRetryConnection = useCallback(async () => {
    setReconnecting(true);
    setLoadTimedOut(false);
    try {
      const connected = await reconnectFirestore();
      if (connected) {
        setIsOffline(false);
        if (firebaseUser && isAdmin) {
          await runSeedForAdmin(firebaseUser.uid);
        }
        showToast('Koneksi ke server E-Arsip Kurikulum berhasil dipulihkan.');
      } else {
        setIsOffline(true);
        showToast(
          'Server Firebase masih belum dapat dijangkau. Periksa koneksi internet Anda.',
          'error'
        );
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        setIsOffline(true);
      }
      showToast('Gagal menghubungkan ulang ke server Firebase.', 'error');
    } finally {
      setReconnecting(false);
    }
  }, [firebaseUser, isAdmin, runSeedForAdmin, showToast]);

  // Browser online/offline listeners
  useEffect(() => {
    const handleOnline = () => {
      void handleRetryConnection();
    };
    const handleOffline = () => {
      setIsOffline(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [handleRetryConnection]);

  // Firestore real-time subscriptions (only when authenticated & ready)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const userEmail = (firebaseUser.email || '').toLowerCase();
    const listenerCallbacks = {
      onOffline: () => setIsOffline(true),
      onError: (err: Error) => setFatalError(err),
    };

    const unsubSettings = subscribeSettings((newSettings) => {
      setSettings(newSettings);
      setIsOffline(false);
    }, listenerCallbacks);

    const unsubChecklist = subscribeChecklistItems((items) => {
      setChecklistItems(items);
      setIsOffline(false);
    }, listenerCallbacks);

    const unsubTeachers = subscribeTeachers(
      isAdmin,
      userEmail,
      (list) => {
        setTeachers(list);
        setTeachersLoaded(true);
        setIsOffline(false);
      },
      listenerCallbacks
    );

    const unsubSubmissions = subscribeSubmissions(
      isAdmin,
      userEmail,
      (list) => {
        setSubmissions(list);
        setIsOffline(false);
      },
      listenerCallbacks
    );

    const unsubAdmins = isAdmin
      ? subscribeAdmins((list) => {
          setAdmins(list);
          setIsOffline(false);
        }, listenerCallbacks)
      : () => {};

    return () => {
      unsubSettings();
      unsubChecklist();
      unsubTeachers();
      unsubSubmissions();
      unsubAdmins();
    };
  }, [authReady, firebaseUser, isAdmin]);

  const userEmailLower = (firebaseUser?.email || '').toLowerCase();
  const activeTeacher = teachers.find((t) => t.email.toLowerCase() === userEmailLower);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showToast('Anda telah keluar dari sistem.');
    } catch {
      showToast('Gagal keluar dari akun.', 'error');
    }
  };

  const handleMutationError = (error: unknown, fallbackMsg: string) => {
    if (isOfflineOrNetworkError(error)) {
      setIsOffline(true);
      showToast(
        'Koneksi ke server Firebase terputus. Periksa jaringan lalu coba lagi.',
        'error'
      );
      return;
    }
    showToast(fallbackMsg, 'error');
  };

  // Settings Handler
  const handleSaveSettings = async (newSettings: AppSettings) => {
    try {
      await saveSettingsToFirestore(newSettings);
      showToast('Pengaturan kurikulum & satuan pendidikan berhasil disimpan.');
    } catch (error) {
      handleMutationError(error, 'Gagal menyimpan pengaturan ke database.');
    }
  };

  // Handlers for Submissions
  const handleSaveSubmission = async (newSubData: Partial<Submission>) => {
    if (!uploadModalData || !activeTeacher) return;

    const subjectObj =
      activeTeacher.subjects.find((s) => s.id === uploadModalData.subjectId) ||
      activeTeacher.subjects[0];
    const submissionId =
      newSubData.id ||
      `sub-${activeTeacher.id}-${subjectObj.id}-${uploadModalData.checklistItem.id}-${settings.semester}-${settings.academicYear.replace(/\//g, '-')}`;

    try {
      await saveSubmissionToFirestore(
        submissionId,
        {
          teacherId: activeTeacher.id,
          teacherEmail: activeTeacher.email,
          teacherName: activeTeacher.name,
          subjectId: subjectObj.id,
          subjectName: `${subjectObj.name} (${subjectObj.classes.join(', ')})`,
          className: subjectObj.classes[0] || '-',
          academicYear: settings.academicYear,
          semester: settings.semester,
          checklistItemId: uploadModalData.checklistItem.id,
          files: newSubData.files,
          fileName: newSubData.fileName || '',
          fileUrl: newSubData.fileUrl || '',
          fileType: newSubData.fileType || 'pdf',
          fileSize: newSubData.fileSize || '1.8 MB',
          uploadedAt:
            newSubData.uploadedAt ||
            new Date().toISOString().replace('T', ' ').substring(0, 16),
          notes: newSubData.notes || '',
          wakasekNotes: uploadModalData.existingSubmission?.wakasekNotes || '',
        },
        Boolean(uploadModalData.existingSubmission)
      );

      setUploadModalData(null);
      showToast('Berkas berhasil diunggah dan dikirim ke Wakasek Kurikulum.');
    } catch (error) {
      handleMutationError(error, 'Gagal mengunggah berkas ke database.');
    }
  };

  const handleDeleteSubmissionFile = async (submission: Submission, fileId: string) => {
    const allFiles = getSubmissionFiles(submission);
    const targetFile = allFiles.find((f) => f.id === fileId);
    const remainingFiles = allFiles.filter((f) => f.id !== fileId);
    try {
      await updateSubmissionFilesInFirestore(
        submission.id,
        remainingFiles,
        submission.uploadedAt || ''
      );
      if (targetFile?.storageDocId) {
        await deleteStoredSubmissionFileFromFirestore(targetFile.storageDocId);
      }
      showToast(
        remainingFiles.length === 0
          ? 'Berkas dihapus. Anda dapat mengunggah ulang berkas pada item ini.'
          : 'Berkas berhasil dihapus dari daftar checklist.'
      );
    } catch (error) {
      handleMutationError(error, 'Gagal menghapus berkas dari database.');
    }
  };

  const handleClearSubmissionFiles = async (submission: Submission) => {
    const allFiles = getSubmissionFiles(submission);
    try {
      await updateSubmissionFilesInFirestore(submission.id, []);
      await Promise.all(
        allFiles.map((f) => deleteStoredSubmissionFileFromFirestore(f.storageDocId))
      );
      showToast('Semua berkas dihapus. Anda dapat mengunggah ulang berkas.');
    } catch (error) {
      handleMutationError(error, 'Gagal menghapus seluruh berkas.');
    }
  };

  const handleUpdateStatus = async (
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
  ) => {
    try {
      await updateSubmissionStatusInFirestore(
        submissionId,
        newStatus,
        wakasekNotes,
        fallbackContext
      );
      showToast(`Status verifikasi berhasil diperbarui menjadi "${newStatus}".`);
    } catch (error) {
      handleMutationError(error, 'Gagal memperbarui status verifikasi.');
    }
  };

  // Checklist item management
  const handleAddChecklistItem = async (newItem: ChecklistItem) => {
    try {
      await addChecklistItemToFirestore(newItem);
      showToast('Item checklist baru berhasil ditambahkan.');
    } catch (error) {
      handleMutationError(error, 'Gagal menambahkan item checklist.');
    }
  };

  const handleDeleteChecklistItem = async (id: string) => {
    try {
      await deleteChecklistItemFromFirestore(id);
      showToast('Item checklist berhasil dihapus.');
    } catch (error) {
      handleMutationError(error, 'Gagal menghapus item checklist.');
    }
  };

  // Teacher management by admin
  const handleAddTeacher = async (newTeacher: Teacher) => {
    if (!firebaseUser) return;
    try {
      await addTeacherToFirestore(newTeacher, firebaseUser.uid);
      showToast(`Akun guru ${newTeacher.name} berhasil dibuat.`);
    } catch (error) {
      handleMutationError(error, 'Gagal membuat akun guru.');
    }
  };

  const handleUpdateTeacher = async (updatedTeacher: Teacher) => {
    try {
      await updateTeacherInFirestore(updatedTeacher);
      showToast(`Profil guru ${updatedTeacher.name} berhasil diperbarui.`);
    } catch (error) {
      handleMutationError(error, 'Gagal memperbarui profil guru.');
    }
  };

  const handleDeleteTeacher = async (id: string) => {
    try {
      await deleteTeacherFromFirestore(id);
      showToast('Akun guru berhasil dihapus.');
    } catch (error) {
      handleMutationError(error, 'Gagal menghapus akun guru.');
    }
  };

  // Admin management by admin
  const handleAddAdmin = async (newAdmin: Omit<AdminUser, 'id'>) => {
    if (!firebaseUser) return;
    try {
      await addAdminToFirestore(newAdmin, firebaseUser.uid);
      showToast(`Akun admin ${newAdmin.name} berhasil dibuat.`);
    } catch (error) {
      handleMutationError(error, 'Gagal membuat akun admin.');
    }
  };

  const handleUpdateAdmin = async (updatedAdmin: AdminUser) => {
    try {
      await updateAdminInFirestore(updatedAdmin);
      if (updatedAdmin.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        await saveSettingsToFirestore({
          ...settings,
          wakasekName: updatedAdmin.name,
          wakasekNip: updatedAdmin.nip,
        });
      }
      showToast(`Akun admin ${updatedAdmin.name} berhasil diperbarui.`);
    } catch (error) {
      handleMutationError(error, 'Gagal memperbarui akun admin.');
    }
  };

  const handleDeleteAdmin = async (id: string) => {
    try {
      await deleteAdminFromFirestore(id);
      showToast('Akun admin berhasil dihapus.');
    } catch (error) {
      handleMutationError(error, 'Gagal menghapus akun admin.');
    }
  };

  // Self-profile edit handlers (Admin & Guru)
  const handleSaveAdminProfile = async (data: {
    wakasekName: string;
    wakasekNip: string;
    roleTitle?: string;
  }) => {
    try {
      if (activeAdmin) {
        await updateAdminInFirestore({
          ...activeAdmin,
          name: data.wakasekName,
          nip: data.wakasekNip,
          roleTitle: data.roleTitle || activeAdmin.roleTitle,
        });
      } else if (firebaseUser?.email) {
        await addAdminToFirestore(
          {
            name: data.wakasekName,
            nip: data.wakasekNip,
            email: firebaseUser.email.toLowerCase(),
            roleTitle: data.roleTitle || 'Wakasek Kurikulum',
          },
          firebaseUser.uid
        );
      }
      if (
        !activeAdmin ||
        activeAdmin.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() ||
        (data.roleTitle || activeAdmin.roleTitle) === 'Wakasek Kurikulum'
      ) {
        await saveSettingsToFirestore({
          ...settings,
          wakasekName: data.wakasekName,
          wakasekNip: data.wakasekNip,
        });
      }
      showToast('Profil admin berhasil diperbarui.');
    } catch (error) {
      handleMutationError(error, 'Gagal memperbarui profil admin.');
      throw error;
    }
  };

  const handleSaveTeacherProfile = async (data: {
    name: string;
    nip: string;
    username: string;
  }) => {
    if (!activeTeacher) return;
    try {
      await updateTeacherProfileInFirestore(activeTeacher.id, data);
      showToast('Profil akun guru berhasil diperbarui.');
    } catch (error) {
      handleMutationError(error, 'Gagal memperbarui profil guru.');
      throw error;
    }
  };

  // Loading state while auth resolves or initial Firestore sync is pending
  const isWaitingInitialTeachers =
    Boolean(firebaseUser) && !teachersLoaded && !loadTimedOut && !(isAdmin && isOffline);

  if (!authReady || isWaitingInitialTeachers) {
    return (
      <div className="min-h-screen relative text-white flex flex-col items-center justify-center p-6 gap-4 overflow-hidden">
        <img
          src="/assets/aistudio/gambar7_787ed868.png"
          alt=""
          aria-hidden="true"
          className="fixed inset-0 w-full h-full object-cover scale-105 -z-20 pointer-events-none"
        />
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px] -z-10 pointer-events-none" />
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
        <p className="text-sm text-slate-200 font-medium">
          Menghubungkan ke E-Arsip Kurikulum...
        </p>
      </div>
    );
  }

  // Not signed in -> show Google Sign-In screen
  if (!firebaseUser) {
    return (
      <>
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-800 flex items-center space-x-3">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                toast.type === 'error'
                  ? 'bg-rose-500 text-white'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : '✓'}
            </div>
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        )}
        <LoginScreen schoolName={settings.schoolName} />
      </>
    );
  }

  // Non-admin teacher still offline before teacher list could load
  if (!isAdmin && !teachersLoaded && (loadTimedOut || isOffline)) {
    return (
      <div className="min-h-screen relative text-white flex items-center justify-center p-6 overflow-hidden">
        <img
          src="/assets/aistudio/gambar7_787ed868.png"
          alt=""
          aria-hidden="true"
          className="fixed inset-0 w-full h-full object-cover scale-105 -z-20 pointer-events-none"
        />
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px] -z-10 pointer-events-none" />
        <div className="max-w-md w-full bg-slate-900/95 border border-amber-500/30 rounded-3xl p-8 shadow-2xl space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <WifiOff className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold">Koneksi ke Server Terputus</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Aplikasi belum dapat menjangkau server Firebase untuk memverifikasi data guru Anda. Periksa koneksi internet atau jaringan Anda lalu coba hubungkan ulang.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleRetryConnection()}
              disabled={reconnecting}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition"
            >
              <RefreshCw className={`w-4 h-4 ${reconnecting ? 'animate-spin' : ''}`} />
              <span>{reconnecting ? 'Menghubungkan...' : 'Hubungkan Ulang'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeAdmin = admins.find(
    (a) => a.email.toLowerCase() === (firebaseUser.email || '').toLowerCase()
  );

  // Non-admin user whose Google email is not registered as a Teacher
  if (!isAdmin && !activeTeacher) {
    return (
      <LoginScreen
        schoolName={settings.schoolName}
        unregisteredEmail={firebaseUser.email}
      />
    );
  }

  const currentRole: Role = isAdmin ? 'wakasek' : 'guru';

  return (
    <div className="min-h-screen relative text-slate-900 font-sans antialiased selection:bg-emerald-500 selection:text-white">
      <img
        src="/assets/aistudio/gambar7_787ed868.png"
        alt=""
        aria-hidden="true"
        className="fixed inset-0 w-full h-full object-cover scale-105 -z-20 pointer-events-none print-hide"
      />
      <div className="fixed inset-0 bg-gradient-to-br from-white/45 via-sky-50/35 to-pink-50/40 backdrop-blur-[1px] -z-10 pointer-events-none print-hide" />
      {/* Navbar */}
      <div className="print-hide">
        <Navbar
          currentRole={currentRole}
          onLogout={handleLogout}
          onOpenManageChecklist={() => setIsManageChecklistOpen(true)}
          onOpenManageTeachers={() => setIsManageTeachersOpen(true)}
          onOpenReport={() => setIsReportOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenEditProfile={() => setIsEditProfileOpen(true)}
        />
      </div>

      {/* Offline / Network Recovery Banner */}
      {isOffline && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 print-hide">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>Mode Offline:</strong> Koneksi ke server Firebase sedang terputus atau terhambat. Perubahan tidak akan tersimpan sebelum koneksi pulih.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRetryConnection()}
              disabled={reconnecting}
              className="self-start sm:self-auto px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white rounded-lg font-semibold inline-flex items-center gap-1.5 transition shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reconnecting ? 'animate-spin' : ''}`} />
              <span>{reconnecting ? 'Menghubungkan...' : 'Hubungkan Ulang'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-800 flex items-center space-x-3 animate-in fade-in slide-in-from-bottom-5 print-hide">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold shrink-0 ${
              toast.type === 'error'
                ? 'bg-rose-500 text-white'
                : 'bg-emerald-500 text-slate-950'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : '✓'}
          </div>
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 print-hide">
        {currentRole === 'wakasek' ? (
          <WakasekDashboard
            teachers={teachers}
            checklistItems={checklistItems}
            submissions={submissions}
            academicYear={settings.academicYear}
            semester={settings.semester}
            wakasekName={activeAdmin?.name || firebaseUser.displayName || settings.wakasekName}
            wakasekNip={activeAdmin?.nip || settings.wakasekNip}
            wakasekRoleTitle={activeAdmin?.roleTitle || 'Wakasek Kurikulum'}
            currentUserEmail={firebaseUser.email || ''}
            schoolName={settings.schoolName}
            onSelectSubmissionForReview={(sub, teacher, subject) => {
              setReviewModalData({ submission: sub, teacher, subject });
            }}
          />
        ) : (
          <GuruDashboard
            teacher={activeTeacher!}
            checklistItems={checklistItems}
            submissions={submissions}
            academicYear={settings.academicYear}
            semester={settings.semester}
            onOpenUploadModal={(checklistItem, existingSub, subjectId) => {
              setUploadModalData({
                checklistItem,
                existingSubmission: existingSub,
                subjectId: subjectId || activeTeacher!.subjects[0].id,
              });
            }}
            onOpenDetailModal={(submission, checklistItem) => {
              setDetailModalData({ submission, checklistItem });
            }}
            onDeleteFile={handleDeleteSubmissionFile}
            onClearFiles={handleClearSubmissionFiles}
          />
        )}
      </main>

      {/* Modals */}
      {uploadModalData && activeTeacher && (
        <UploadModal
          checklistItem={uploadModalData.checklistItem}
          existingSubmission={uploadModalData.existingSubmission}
          teacherId={activeTeacher.id}
          teacherEmail={activeTeacher.email}
          teacherName={activeTeacher.name}
          subjectId={uploadModalData.subjectId}
          subjectName={
            activeTeacher.subjects.find((s) => s.id === uploadModalData.subjectId)?.name ||
            activeTeacher.subjects[0]?.name ||
            'Mata Pelajaran'
          }
          className={
            activeTeacher.subjects.find((s) => s.id === uploadModalData.subjectId)?.classes[0] ||
            activeTeacher.subjects[0]?.classes[0] ||
            '-'
          }
          academicYear={settings.academicYear}
          semester={settings.semester}
          onClose={() => setUploadModalData(null)}
          onSave={handleSaveSubmission}
        />
      )}

      {detailModalData && (
        <DetailReviewModal
          submission={detailModalData.submission}
          checklistItem={detailModalData.checklistItem}
          teacher={
            teachers.find((t) => t.id === detailModalData.submission.teacherId) ||
            activeTeacher!
          }
          currentRole={currentRole}
          onClose={() => setDetailModalData(null)}
          onUpdateStatus={(id, status, notes) => handleUpdateStatus(id, status, notes)}
        />
      )}

      {reviewModalData && (
        <TeacherChecklistReviewModal
          teacher={reviewModalData.teacher}
          subject={reviewModalData.subject}
          checklistItems={checklistItems}
          submissions={submissions}
          academicYear={settings.academicYear}
          semester={settings.semester}
          onClose={() => setReviewModalData(null)}
          onUpdateStatus={handleUpdateStatus}
        />
      )}

      {isManageChecklistOpen && (
        <ManageChecklistModal
          checklistItems={checklistItems}
          onClose={() => setIsManageChecklistOpen(false)}
          onAddChecklistItem={handleAddChecklistItem}
          onDeleteChecklistItem={handleDeleteChecklistItem}
        />
      )}

      {isManageTeachersOpen && (
        <ManageUsersModal
          admins={admins}
          teachers={teachers}
          currentUserEmail={firebaseUser.email || ''}
          onClose={() => setIsManageTeachersOpen(false)}
          onAddAdmin={handleAddAdmin}
          onUpdateAdmin={handleUpdateAdmin}
          onDeleteAdmin={handleDeleteAdmin}
          onAddTeacher={handleAddTeacher}
          onUpdateTeacher={handleUpdateTeacher}
          onDeleteTeacher={handleDeleteTeacher}
        />
      )}

      {isReportOpen && (
        <ReportModal
          teachers={teachers}
          checklistItems={checklistItems}
          submissions={submissions}
          settings={settings}
          onClose={() => setIsReportOpen(false)}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={() => setIsSettingsOpen(false)}
          onSave={handleSaveSettings}
        />
      )}

      {isEditProfileOpen && (
        <EditProfileModal
          currentRole={currentRole}
          userEmail={firebaseUser.email || ''}
          photoUrl={firebaseUser.photoURL}
          settings={settings}
          adminUser={activeAdmin}
          teacher={activeTeacher}
          onClose={() => setIsEditProfileOpen(false)}
          onSaveAdminProfile={handleSaveAdminProfile}
          onSaveTeacherProfile={handleSaveTeacherProfile}
        />
      )}
    </div>
  );
}
