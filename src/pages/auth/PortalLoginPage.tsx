import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, ShieldAlert, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SchoolEmblem } from '../../components/PublicLayout';
import { ROLE_META, UserRole } from '../../types/school';

interface PortalLoginPageProps {
  role: UserRole;
}

export function PortalLoginPage({ role }: PortalLoginPageProps) {
  const { profile, authReady, signInForPortal } = useAuth();
  const navigate = useNavigate();
  const meta = ROLE_META[role];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [redirectHint, setRedirectHint] = useState('');
  const [unregisteredUid, setUnregisteredUid] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (authReady && profile && profile.role === role && profile.status === 'active') {
      navigate(meta.dashboardPath, { replace: true });
    }
  }, [authReady, profile, role, meta.dashboardPath, navigate]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setRedirectHint('');
    setUnregisteredUid('');
    const res = await signInForPortal(role, 'password', { email, password });
    setSubmitting(false);
    if (res.ok && res.redirectTo) {
      navigate(res.redirectTo, { replace: true });
      return;
    }
    setErrorMsg(res.message || 'Gagal masuk.');
    if (res.redirectTo) setRedirectHint(res.redirectTo);
    if (res.uid) setUnregisteredUid(res.uid);
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setErrorMsg('');
    setRedirectHint('');
    setUnregisteredUid('');
    const res = await signInForPortal(role, 'google');
    setSubmitting(false);
    if (res.ok && res.redirectTo) {
      navigate(res.redirectTo, { replace: true });
      return;
    }
    setErrorMsg(res.message || 'Gagal masuk dengan Google.');
    if (res.redirectTo) setRedirectHint(res.redirectTo);
    if (res.uid) setUnregisteredUid(res.uid);
  };

  const copyUid = () => {
    if (!unregisteredUid) return;
    void navigator.clipboard.writeText(unregisteredUid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#f7faf8] flex flex-col">
      <div className="max-w-5xl w-full mx-auto px-4 py-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0f5132] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Kembali ke Beranda Sekolah
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md bg-white border border-[#dde6e1] p-7 sm:p-9">
          <div className="flex items-center gap-3 mb-5">
            <SchoolEmblem size="md" />
            <div>
              <p className="text-xs font-medium text-[#0f5132]">SD AL MARHAMAH</p>
              <h1 className="font-serif text-xl font-semibold text-[#111c16]">
                Portal {meta.label}
              </h1>
            </div>
          </div>

          <p className="text-xs text-[#4a5d52] leading-relaxed mb-4">{meta.description}</p>

          <div className="mb-6 p-3 bg-[#f0f5f2] border border-[#c9dcd2] flex items-start gap-2 text-[11px] text-[#0f5132] leading-relaxed">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Akses Terbatas (Whitelist Only):</strong> Tidak ada pendaftaran mandiri.
              Akun yang belum didaftarkan oleh Administrator pada koleksi <code>users</code> akan
              langsung ditolak dan dikeluarkan secara otomatis.
            </span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 border border-[#e6c4b8] bg-[#fdf5f2] text-[#7a230b] text-xs leading-relaxed"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p>{errorMsg}</p>
                  {redirectHint && (
                    <Link
                      to={redirectHint}
                      className="inline-block mt-2 font-semibold underline hover:text-[#5c1907]"
                    >
                      Buka portal yang sesuai
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}

          {unregisteredUid && (
            <div className="mb-5 p-3.5 bg-[#f7faf8] border border-[#dde6e1] text-xs text-[#111c16]">
              <p className="font-semibold mb-1">UID Firebase Akun Anda:</p>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-[11px] break-all text-[#0f5132]">
                  {unregisteredUid}
                </code>
                <button
                  type="button"
                  onClick={copyUid}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] bg-white hover:bg-[#f0f5f2] shrink-0"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUid ? 'Disalin' : 'Salin'}
                </button>
              </div>
              <p className="text-[11px] text-[#4a5d52] mt-1.5">
                Jika Anda adalah warga sekolah yang berwenang, serahkan UID ini kepada Administrator
                untuk didaftarkan.
              </p>
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 border border-[#cbd6d0] bg-white hover:bg-[#f7faf8] text-[#111c16] text-sm font-medium flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            Masuk dengan Google
          </button>

          <div className="relative my-5 flex items-center">
            <div className="flex-1 border-t border-[#dde6e1]" />
            <span className="px-3 text-xs text-[#4a5d52]">atau email &amp; kata sandi</span>
            <div className="flex-1 border-t border-[#dde6e1]" />
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#111c16] mb-1">
                Alamat Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="nama@sekolah.sch.id"
                className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:border-[#0f5132] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#111c16] mb-1">
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:border-[#0f5132] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#0f5132] text-white text-sm font-semibold hover:bg-[#0a3a23] transition-colors disabled:opacity-60"
            >
              {submitting ? 'Memverifikasi Akun...' : `Masuk sebagai ${meta.shortLabel}`}
            </button>
          </form>

          {/* Switch Portal */}
          <div className="mt-6 pt-5 border-t border-[#eef3f0]">
            <p className="text-[11px] text-[#4a5d52] mb-2 text-center">Portal peran lainnya:</p>
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
              {Object.values(UserRole)
                .filter((r) => r !== role)
                .map((otherRole) => (
                  <Link
                    key={otherRole}
                    to={ROLE_META[otherRole].loginPath}
                    className="text-[#0f5132] hover:underline"
                  >
                    {ROLE_META[otherRole].shortLabel}
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
