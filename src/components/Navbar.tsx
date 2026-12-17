import React from 'react';
import { Role } from '../types';
import {
  GraduationCap,
  Layers,
  Users,
  LogOut,
  Settings,
  FileSpreadsheet,
  UserCog,
} from 'lucide-react';

interface NavbarProps {
  currentRole: Role;
  onLogout: () => void;
  onOpenManageChecklist: () => void;
  onOpenManageTeachers: () => void;
  onOpenReport: () => void;
  onOpenSettings: () => void;
  onOpenEditProfile: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRole,
  onLogout,
  onOpenManageChecklist,
  onOpenManageTeachers,
  onOpenReport,
  onOpenSettings,
  onOpenEditProfile,
}) => {
  return (
    <header className="bg-slate-900/90 backdrop-blur-md text-white shadow-xl sticky top-0 z-40 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 min-h-20">
          {/* Brand Logo */}
          <div className="flex items-center space-x-3 shrink-0">
            <div className="w-11 h-11 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
              <GraduationCap className="w-6 h-6 text-slate-950 font-bold" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
              E-Arsip Kurikulum
            </h1>
          </div>

          {currentRole === 'wakasek' ? (
            <>
              <button
                onClick={onOpenManageTeachers}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition whitespace-nowrap"
                title="Kelola Akun Pengguna (Admin & Guru)"
              >
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Akun Pengguna</span>
              </button>
              <button
                onClick={onOpenManageChecklist}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition whitespace-nowrap"
                title="Kelola Item Checklist"
              >
                <Layers className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="hidden sm:inline">Checklist</span>
              </button>
              <button
                onClick={onOpenSettings}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition whitespace-nowrap"
                title="Pengaturan Tahun Ajaran, Semester, Wakasek, & Sekolah"
              >
                <Settings className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Pengaturan</span>
              </button>
              <button
                onClick={onOpenReport}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-xl shadow-sm transition whitespace-nowrap"
                title="Laporan & Ekspor Rekap"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Laporan</span>
              </button>
              <button
                onClick={onOpenEditProfile}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition whitespace-nowrap"
                title="Edit Profil Akun"
              >
                <UserCog className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="hidden sm:inline">Profil</span>
              </button>
              <button
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium rounded-xl border border-rose-500/20 transition whitespace-nowrap"
                title="Keluar / Ganti Akun"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenEditProfile}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition whitespace-nowrap"
                title="Edit Profil Akun"
              >
                <UserCog className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="hidden sm:inline">Profil</span>
              </button>
              <button
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium rounded-xl border border-rose-500/20 transition whitespace-nowrap"
                title="Keluar / Ganti Akun"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
