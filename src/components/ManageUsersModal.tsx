import React, { useState } from 'react';
import { AdminUser, Teacher, getTeacherHomeroomClass, getTeacherPosition, isHomeroomTeacher } from '../types';
import { ADMIN_EMAIL } from '../services/firestoreService';
import {
  X,
  UserPlus,
  Trash2,
  Users,
  Pencil,
  Save,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';

interface ManageUsersModalProps {
  admins: AdminUser[];
  teachers: Teacher[];
  currentUserEmail: string;
  onClose: () => void;
  onAddAdmin: (admin: Omit<AdminUser, 'id'>) => void;
  onUpdateAdmin: (admin: AdminUser) => void;
  onDeleteAdmin: (id: string) => void;
  onAddTeacher: (teacher: Teacher) => void;
  onUpdateTeacher: (teacher: Teacher) => void;
  onDeleteTeacher: (id: string) => void;
}

export const ManageUsersModal: React.FC<ManageUsersModalProps> = ({
  admins,
  teachers,
  currentUserEmail,
  onClose,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
  onAddTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
}) => {
  const [activeTab, setActiveTab] = useState<'guru' | 'admin'>('guru');

  // Guru form state
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [teacherName, setTeacherName] = useState('');
  const [teacherNip, setTeacherNip] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPosition, setTeacherPosition] = useState('Guru Mata Pelajaran');
  const [teacherHomeroomClass, setTeacherHomeroomClass] = useState('');
  const [subjectName, setSubjectName] = useState('Matematika');
  const [classNameStr, setClassNameStr] = useState('X-A, X-B');
  const [teacherFormError, setTeacherFormError] = useState('');
  const [confirmDeleteTeacherId, setConfirmDeleteTeacherId] = useState<string | null>(null);

  // Admin form state
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [adminName, setAdminName] = useState('');
  const [adminNip, setAdminNip] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRoleTitle, setAdminRoleTitle] = useState('Wakasek Kurikulum');
  const [adminFormError, setAdminFormError] = useState('');
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);

  const resetTeacherForm = () => {
    setEditingTeacher(null);
    setTeacherName('');
    setTeacherNip('');
    setTeacherEmail('');
    setTeacherPosition('Guru Mata Pelajaran');
    setTeacherHomeroomClass('');
    setSubjectName('Matematika');
    setClassNameStr('X-A, X-B');
    setTeacherFormError('');
  };

  const resetAdminForm = () => {
    setEditingAdmin(null);
    setAdminName('');
    setAdminNip('');
    setAdminEmail('');
    setAdminRoleTitle('Wakasek Kurikulum');
    setAdminFormError('');
  };

  const handleStartEditTeacher = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setTeacherName(teacher.name);
    setTeacherNip(teacher.nip);
    setTeacherEmail(teacher.email);
    setTeacherPosition(getTeacherPosition(teacher));
    setTeacherHomeroomClass(teacher.homeroomClass || '');
    setSubjectName(teacher.subjects[0]?.name || 'Mata Pelajaran');
    setClassNameStr(teacher.subjects[0]?.classes.join(', ') || 'X-A');
    setTeacherFormError('');
    setConfirmDeleteTeacherId(null);
  };

  const handleStartEditAdmin = (admin: AdminUser) => {
    setEditingAdmin(admin);
    setAdminName(admin.name);
    setAdminNip(admin.nip);
    setAdminEmail(admin.email);
    setAdminRoleTitle(admin.roleTitle);
    setAdminFormError('');
    setConfirmDeleteAdminId(null);
  };

  const isWaliKelasSelected = /wali\s*kelas/i.test(teacherPosition);

  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherFormError('');

    const cleanName = teacherName.trim();
    const cleanEmail = teacherEmail.trim().toLowerCase();
    const cleanPosition = (teacherPosition.trim() || 'Guru Mata Pelajaran').slice(0, 80);

    if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
      setTeacherFormError('Mohon isi nama guru dan alamat Email Google yang valid.');
      return;
    }

    const classes = classNameStr
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const resolvedClasses = classes.length > 0 ? classes : ['X-A'];
    const cleanHomeroomClass = /wali\s*kelas/i.test(cleanPosition)
      ? (teacherHomeroomClass.trim() || resolvedClasses[0]).slice(0, 60)
      : '';
    const preservedUsername = (editingTeacher?.username || cleanEmail.split('@')[0] || 'guru').slice(0, 80);

    if (editingTeacher) {
      const updatedSubjects =
        editingTeacher.subjects.length > 0
          ? [
              {
                ...editingTeacher.subjects[0],
                name: (subjectName.trim() || 'Mata Pelajaran').slice(0, 120),
                classes: resolvedClasses,
              },
              ...editingTeacher.subjects.slice(1),
            ]
          : [
              {
                id: `sub-${Date.now()}`,
                name: (subjectName.trim() || 'Mata Pelajaran').slice(0, 120),
                classes: resolvedClasses,
              },
            ];

      onUpdateTeacher({
        ...editingTeacher,
        name: cleanName.slice(0, 150),
        nip: (teacherNip.trim() || '-').slice(0, 40),
        email: cleanEmail.slice(0, 150),
        username: preservedUsername,
        position: cleanPosition,
        homeroomClass: cleanHomeroomClass,
        subjects: updatedSubjects,
      });
      resetTeacherForm();
      return;
    }

    const newTeacher: Teacher = {
      id: `guru-${Date.now()}`,
      name: cleanName.slice(0, 150),
      nip: (teacherNip.trim() || '-').slice(0, 40),
      email: cleanEmail.slice(0, 150),
      username: preservedUsername,
      position: cleanPosition,
      homeroomClass: cleanHomeroomClass,
      subjects: [
        {
          id: `sub-${Date.now()}`,
          name: (subjectName.trim() || 'Mata Pelajaran').slice(0, 120),
          classes: resolvedClasses,
        },
      ],
    };

    onAddTeacher(newTeacher);
    resetTeacherForm();
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError('');

    const cleanName = adminName.trim();
    const cleanEmail = adminEmail.trim().toLowerCase();
    const cleanRoleTitle = (adminRoleTitle.trim() || 'Admin Kurikulum').slice(0, 100);

    if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
      setAdminFormError('Mohon isi nama admin dan alamat Email Google yang valid.');
      return;
    }

    if (editingAdmin) {
      onUpdateAdmin({
        ...editingAdmin,
        name: cleanName.slice(0, 150),
        nip: (adminNip.trim() || '-').slice(0, 40),
        roleTitle: cleanRoleTitle,
      });
      resetAdminForm();
      return;
    }

    const exists = admins.some(
      (a) => a.email.toLowerCase() === cleanEmail || a.id.toLowerCase() === cleanEmail
    );
    if (exists) {
      setAdminFormError('Email tersebut sudah terdaftar sebagai akun Admin.');
      return;
    }

    onAddAdmin({
      name: cleanName.slice(0, 150),
      nip: (adminNip.trim() || '-').slice(0, 40),
      email: cleanEmail.slice(0, 150),
      roleTitle: cleanRoleTitle,
    });
    resetAdminForm();
  };

  const normalizedCurrentEmail = currentUserEmail.toLowerCase();

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-emerald-500/25 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/30">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Kelola Akun Pengguna</h3>
              <p className="text-xs text-slate-400">
                Kelola akun Admin (Wakasek / Staf Kurikulum) dan Guru Pengampu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Switcher Tabs */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('guru')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition inline-flex items-center gap-2 ${
              activeTab === 'guru'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Akun Guru ({teachers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition inline-flex items-center gap-2 ${
              activeTab === 'admin'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Akun Admin ({admins.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {activeTab === 'guru' ? (
            <>
              {/* Add / Edit Guru Form */}
              <form
                onSubmit={handleTeacherSubmit}
                className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    {editingTeacher ? (
                      <>
                        <Pencil className="w-4 h-4 text-sky-600" />
                        <span>Edit Profil Guru: {editingTeacher.name}</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 text-emerald-600" />
                        <span>Tambah Akun Guru Baru</span>
                      </>
                    )}
                  </h4>
                  {editingTeacher && (
                    <button
                      type="button"
                      onClick={resetTeacherForm}
                      className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {teacherFormError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                    {teacherFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Nama Lengkap &amp; Gelar *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      placeholder="cth: Dr. H. Ahmad Yani, M.Pd."
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      NIP
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="197501012000031001"
                      value={teacherNip}
                      onChange={(e) => setTeacherNip(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Email Google Guru (Untuk Login) *
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={150}
                      placeholder="guru.mapel@gmail.com"
                      value={teacherEmail}
                      onChange={(e) => setTeacherEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Jabatan *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      list="teacher-position-presets"
                      placeholder="Guru Mata Pelajaran / Wali Kelas"
                      value={teacherPosition}
                      onChange={(e) => setTeacherPosition(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <datalist id="teacher-position-presets">
                      <option value="Guru Mata Pelajaran" />
                      <option value="Wali Kelas" />
                      <option value="Guru BK" />
                      <option value="Kepala Laboratorium" />
                      <option value="Kepala Perpustakaan" />
                      <option value="Koordinator P5" />
                    </datalist>
                  </div>

                  {isWaliKelasSelected && (
                    <div className="sm:col-span-2 bg-amber-50/80 border border-amber-200 rounded-xl p-3">
                      <label className="block text-[11px] font-semibold text-amber-900 uppercase mb-1">
                        Kelas Binaan (Wali Kelas) *
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="cth: X-A atau XI-IPA-1 (kosongkan untuk memakai kelas pertama)"
                        value={teacherHomeroomClass}
                        onChange={(e) => setTeacherHomeroomClass(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      />
                      <p className="text-[11px] text-amber-800 mt-1">
                        Guru dengan jabatan <strong>Wali Kelas</strong> otomatis mendapatkan fitur <strong>Kelola Kelas</strong> (rekap nilai, absensi, catatan siswa).
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Mata Pelajaran *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Biologi / Matematika"
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Kelas (Pisahkan koma)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="X-A, X-B, XI-IPA"
                      value={classNameStr}
                      onChange={(e) => setClassNameStr(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  {editingTeacher && (
                    <button
                      type="button"
                      onClick={resetTeacherForm}
                      className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-semibold transition"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    className={`px-4 py-2 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5 ${
                      editingTeacher
                        ? 'bg-sky-600 hover:bg-sky-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {editingTeacher ? (
                      <>
                        <Save className="w-4 h-4" /> Simpan Perubahan Guru
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" /> Buat &amp; Simpan Akun Guru
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Guru List */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 text-sm">
                  Daftar Akun Guru Aktif ({teachers.length})
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {teachers.map((t) => (
                    <div
                      key={t.id}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="font-bold text-slate-900 text-sm">{t.name}</span>
                          <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">
                            {t.email}
                          </span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-semibold border ${
                              isHomeroomTeacher(t)
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}
                          >
                            {getTeacherPosition(t)}
                            {isHomeroomTeacher(t) ? ` • ${getTeacherHomeroomClass(t)}` : ''}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 flex items-center flex-wrap gap-2">
                          <span>NIP: {t.nip}</span>
                          <span>•</span>
                          <span className="text-emerald-700 font-medium">
                            {t.subjects.map((s) => `${s.name} (${s.classes.join(', ')})`).join('; ')}
                          </span>
                        </div>
                      </div>

                      {confirmDeleteTeacherId === t.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTeacher(t.id);
                              setConfirmDeleteTeacherId(null);
                            }}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTeacherId(null)}
                            className="px-2.5 py-1 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditTeacher(t)}
                            className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                            title="Edit Profil Guru"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTeacherId(t.id)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Akun Guru"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Add / Edit Admin Form */}
              <form
                onSubmit={handleAdminSubmit}
                className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    {editingAdmin ? (
                      <>
                        <Pencil className="w-4 h-4 text-sky-600" />
                        <span>Edit Akun Admin: {editingAdmin.name}</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Tambah Akun Admin Baru</span>
                      </>
                    )}
                  </h4>
                  {editingAdmin && (
                    <button
                      type="button"
                      onClick={resetAdminForm}
                      className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {adminFormError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                    {adminFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Nama Lengkap &amp; Gelar *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      placeholder="cth: Dra. Hj. Nurul Hidayah, M.Pd."
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      NIP
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="197103151998022003"
                      value={adminNip}
                      onChange={(e) => setAdminNip(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Email Google Admin (Untuk Login) *
                    </label>
                    <input
                      type="email"
                      required
                      readOnly={Boolean(editingAdmin)}
                      maxLength={150}
                      placeholder="admin.kurikulum@gmail.com"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className={`w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                        editingAdmin
                          ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                          : 'bg-white text-slate-800'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Jabatan / Peran Admin *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      list="admin-role-presets"
                      placeholder="Wakasek Kurikulum / Staf Kurikulum"
                      value={adminRoleTitle}
                      onChange={(e) => setAdminRoleTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <datalist id="admin-role-presets">
                      <option value="Wakasek Kurikulum" />
                      <option value="Staf Kurikulum" />
                      <option value="Admin Kurikulum" />
                      <option value="Kepala Sekolah" />
                    </datalist>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  {editingAdmin && (
                    <button
                      type="button"
                      onClick={resetAdminForm}
                      className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-semibold transition"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    className={`px-4 py-2 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5 ${
                      editingAdmin
                        ? 'bg-sky-600 hover:bg-sky-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {editingAdmin ? (
                      <>
                        <Save className="w-4 h-4" /> Simpan Perubahan Admin
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" /> Tambah Akun Admin
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Admin List */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 text-sm">
                  Daftar Akun Admin Aktif ({admins.length})
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {admins.map((a) => {
                    const isPrimary =
                      a.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                    const isSelf = a.email.toLowerCase() === normalizedCurrentEmail;
                    const canDelete = !isPrimary && !isSelf;

                    return (
                      <div
                        key={a.id}
                        className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="font-bold text-slate-900 text-sm">{a.name}</span>
                            <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">
                              {a.email}
                            </span>
                            {isPrimary && (
                              <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                                Admin Utama
                              </span>
                            )}
                            {isSelf && (
                              <span className="text-[11px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full font-semibold">
                                Akun Anda
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center flex-wrap gap-2">
                            <span>NIP: {a.nip}</span>
                            <span>•</span>
                            <span className="text-emerald-700 font-medium">{a.roleTitle}</span>
                          </div>
                        </div>

                        {confirmDeleteAdminId === a.id && canDelete ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAdmin(a.id);
                                setConfirmDeleteAdminId(null);
                              }}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdminId(null)}
                              className="px-2.5 py-1 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditAdmin(a)}
                              className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                              title="Edit Akun Admin"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAdminId(a.id)}
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hapus Akun Admin"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
