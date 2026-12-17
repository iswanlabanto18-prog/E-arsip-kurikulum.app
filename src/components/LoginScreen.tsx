import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { ShieldCheck, UserCheck, LogOut, Loader2, AlertCircle, Copy, Check, ExternalLink } from 'lucide-react';

interface LoginScreenProps {
  schoolName: string;
  unregisteredEmail?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  schoolName,
  unregisteredEmail,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setUnauthorizedDomain(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      if (msg.includes('auth/unauthorized-domain')) {
        setUnauthorizedDomain(window.location.hostname);
        setErrorMsg('Domain aplikasi ini belum diizinkan di pengaturan Firebase Authentication.');
      } else if (msg.includes('auth/network-request-failed')) {
        setErrorMsg('Koneksi jaringan ke layanan Google/Firebase terputus atau diblokir. Periksa koneksi internet Anda lalu coba lagi.');
      } else if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(`Gagal masuk dengan Google: ${msg}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyDomain = () => {
    if (!unauthorizedDomain) return;
    navigator.clipboard?.writeText(unauthorizedDomain);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2000);
  };

  const handleSwitchAccount = async () => {
    setLoading(true);
    try {
      await signOut(auth);
    } finally {
      setLoading(false);
    }
  };

  const authSettingsUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <img
        src="/assets/aistudio/gambar7_787ed868.png"
        alt=""
        aria-hidden="true"
        className="fixed inset-0 w-full h-full object-cover scale-105 -z-20 pointer-events-none"
      />
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] -z-10 pointer-events-none" />

      <div className="max-w-md w-full bg-slate-900/92 backdrop-blur-md border border-slate-700/70 rounded-3xl shadow-2xl overflow-hidden relative z-10 animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="p-8 text-center bg-gradient-to-b from-slate-800/80 to-slate-900 border-b border-slate-800">
          <img
            src="/assets/aistudio/logo_sekolah_transparan.png"
            alt={`Logo ${schoolName}`}
            className="w-20 h-20 mx-auto object-contain drop-shadow-lg mb-4"
          />
          <h1 className="text-2xl font-bold tracking-tight text-white">E-Arsip Kurikulum</h1>
          <p className="text-xs text-slate-400 mt-1">{schoolName}</p>
        </div>

        {/* Body */}
        <div className="p-8 space-y-5">
          {errorMsg && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>

              {unauthorizedDomain && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2 text-slate-300">
                  <p className="font-semibold text-white">Cara Mengatasi (Firebase Console):</p>
                  <ol className="list-decimal list-inside space-y-1 text-[11px]">
                    <li>Buka Authentication → Settings → Authorized domains pada proyek <code className="text-emerald-400">{firebaseConfig.projectId}</code>.</li>
                    <li>Klik <strong>Add domain</strong> dan tambahkan domain berikut:</li>
                  </ol>
                  <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5">
                    <code className="text-[11px] text-emerald-300 truncate">{unauthorizedDomain}</code>
                    <button
                      type="button"
                      onClick={handleCopyDomain}
                      className="text-xs text-slate-300 hover:text-white flex items-center gap-1 shrink-0"
                    >
                      {copiedDomain ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedDomain ? 'Disalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <a
                    href={authSettingsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold underline"
                  >
                    <span>Buka Pengaturan Auth Firebase Console</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          {unregisteredEmail ? (
            <div className="space-y-4">
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-200 space-y-2">
                <p className="font-bold text-sm text-amber-300">Akun Belum Terdaftar</p>
                <p>
                  Email Google <strong className="text-white">{unregisteredEmail}</strong> belum terdaftar sebagai Guru Pengampu di sistem.
                </p>
                <p className="text-slate-300">
                  Silakan hubungi <strong>Wakasek Kurikulum (Admin)</strong> untuk mendaftarkan email Google Anda di menu <em>Akun Pengguna</em>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSwitchAccount}
                disabled={loading}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-sm border border-slate-700 transition flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Ganti Akun Google</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-1">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <p className="font-bold text-white">Wakasek Kurikulum</p>
                  <p className="text-slate-400 text-[11px]">Kelola akun guru, checklist, & verifikasi berkas.</p>
                </div>
                <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-1">
                  <UserCheck className="w-5 h-5 text-teal-400" />
                  <p className="font-bold text-white">Guru Pengampu</p>
                  <p className="text-slate-400 text-[11px]">Masuk dengan email Google yang didaftarkan admin.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full py-3.5 px-4 bg-white hover:bg-slate-100 text-slate-900 font-bold rounded-xl text-sm shadow-lg transition flex items-center justify-center gap-3 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>{loading ? 'Memproses Masuk...' : 'Masuk dengan Akun Google'}</span>
              </button>
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 text-center text-xs text-slate-500">
          {schoolName} • Sistem Manajemen & Pemantauan Administrasi Pembelajaran
        </div>

      </div>
    </div>
  );
};
