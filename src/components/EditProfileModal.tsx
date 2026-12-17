import React, { useState } from 'react';
import {
  AdminUser,
  AppSettings,
  Role,
  Teacher,
  getTeacherHomeroomClass,
  getTeacherPosition,
  isHomeroomTeacher,
} from '../types';
import {
  X,
  UserCheck,
  IdCard,
  Mail,
  Briefcase,
  Building2,
  BookOpen,
  ShieldCheck,
  Save,
  Loader2,
} from 'lucide-react';

interface EditProfileModalProps {
  currentRole: Role;
  userEmail: string;
  photoUrl?: string | null;
  settings: AppSettings;
  adminUser?: AdminUser;
  teacher?: Teacher;
  onClose: () => void;
  onSaveAdminProfile: (data: {
    wakasekName: string;
    wakasekNip: string;
    roleTitle?: string;
  }) => Promise<void>;
  onSaveTeacherProfile: (data: {
    name: string;
    nip: string;
    username: string;
  }) => Promise<void>;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  currentRole,
  userEmail,
  photoUrl,
  settings,
  adminUser,
  teacher,
  onClose,
  onSaveAdminProfile,
  onSaveTeacherProfile,
}) => {
  const isAdminRole = currentRole === 'wakasek';

  const [name, setName] = useState(
    isAdminRole ? adminUser?.name || settings.wakasekName : teacher?.name || ''
  );
  const [nip, setNip] = useState(
    isAdminRole ? adminUser?.nip || settings.wakasekNip : teacher?.nip || ''
  );
  const [roleTitle, setRoleTitle] = useState(
    adminUser?.roleTitle || 'Wakasek Kurikulum'
  );
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const teacherPositionLabel = isHomeroomTeacher(teacher)
    ? `${getTeacherPosition(teacher)} (${getTeacherHomeroomClass(teacher)})`
    : getTeacherPosition(teacher);

  const initials = (name || userEmail || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    const cleanNip = nip.trim() || '-';

    if (!cleanName) {
      setFormError('Nama lengkap tidak boleh kosong.');
      return;
    }

    setSaving(true);
    try {
      if (isAdminRole) {
        await onSaveAdminProfile({
          wakasekName: cleanName.slice(0, 150),
          wakasekNip: cleanNip.slice(0, 40),
          roleTitle: (roleTitle.trim() || 'Wakasek Kurikulum').slice(0, 100),
        });
      } else {
        const preservedUsername = (teacher?.username || userEmail.split('@')[0] || 'guru').slice(0, 80);
        await onSaveTeacherProfile({
          name: cleanName.slice(0, 150),
          nip: cleanNip.slice(0, 40),
          username: preservedUsername,
        });
      }
      onClose();
    } catch {
      setFormError('Gagal menyimpan perubahan profil. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3.5 min-w-0">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={name || 'Avatar'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-emerald-500/40 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-300 font-bold text-base border border-emerald-500/30 shrink-0">
                {initials || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold">Edit Profil Akun</h3>
                <span className="text-[11px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-semibold border border-emerald-500/30 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  {isAdminRole ? 'Admin / Wakasek' : 'Guru Pengampu'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">{userEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Nama Lengkap &amp; Gelar *
            </label>
            <div className="relative">
              <UserCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth: Dra. Hj. Nurul Hidayah, M.Pd."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                NIP
              </label>
              <div className="relative">
                <IdCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  maxLength={40}
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="cth: 197501012000031001"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            {isAdminRole ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jabatan / Peran *
                </label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="cth: Wakasek Kurikulum"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jabatan
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    readOnly
                    value={teacherPositionLabel}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-600 font-medium cursor-not-allowed"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Akun Google (Identitas Login)
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="email"
                readOnly
                value={userEmail}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Email terikat dengan akun Google Sign-In Anda sehingga tidak dapat diubah di sini.
            </p>
          </div>

          {isAdminRole ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
              <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="text-xs text-slate-700">
                <span className="font-semibold block text-slate-900">Satuan Pendidikan</span>
                <span>{settings.schoolName}</span>
              </div>
            </div>
          ) : (
            teacher && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Mata Pelajaran &amp; Kelas Diampu</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {teacher.subjects.map((sub) => (
                    <span
                      key={sub.id}
                      className="text-xs bg-white border border-slate-200 text-slate-700 px-2.5 py-1 rounded-lg font-medium"
                    >
                      {sub.name} ({sub.classes.join(', ')})
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Penugasan mata pelajaran &amp; kelas dikelola oleh Wakasek Kurikulum.
                </p>
              </div>
            )
          )}

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-sm font-semibold shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
