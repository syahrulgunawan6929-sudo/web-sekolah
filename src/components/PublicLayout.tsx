import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, MapPin, Phone, Mail, Clock } from 'lucide-react';
import type { SchoolSetting } from '../types/school';

import { resolveSafeImageUrl } from '../lib/fileStorage';

const PUBLIC_NAV = [
  { label: 'Beranda', to: '/' },
  { label: 'Profil', to: '/profil' },
  { label: 'Guru', to: '/guru' },
  { label: 'Berita', to: '/berita' },
  { label: 'Prestasi', to: '/prestasi' },
  { label: 'Galeri', to: '/galeri' },
  { label: 'PPDB', to: '/ppdb' },
  { label: 'Perpustakaan', to: '/perpustakaan' },
  { label: 'Kontak', to: '/kontak' },
];

export function SchoolEmblem({
  size = 'md',
  logoUrl,
  schoolName = 'SD AL MARHAMAH',
}: {
  size?: 'sm' | 'md' | 'lg';
  logoUrl?: string;
  schoolName?: string;
}) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    if (!logoUrl?.trim()) {
      setResolvedSrc(null);
      return;
    }
    void resolveSafeImageUrl(logoUrl).then((src) => {
      if (active) setResolvedSrc(src);
    });
    return () => {
      active = false;
    };
  }, [logoUrl]);

  const dim = size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';

  if (resolvedSrc && !imgFailed) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center rounded-full bg-white shrink-0 overflow-hidden`}
      >
        <img
          src={resolvedSrc}
          alt={`Logo ${schoolName}`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain rounded-full"
        />
      </span>
    );
  }

  return (
    <span
      className={`${dim} inline-flex items-center justify-center rounded-full bg-[#0f5132] text-white shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M12 3L4 8.5V19.5H20V8.5L12 3Z" />
        <path d="M9 19.5V13.5C9 12.1 10.34 11 12 11C13.66 11 15 12.1 15 13.5V19.5" />
        <circle cx="12" cy="7.5" r="1.2" />
      </svg>
    </span>
  );
}

interface PublicLayoutProps {
  settings: SchoolSetting;
  children: React.ReactNode;
}

export function PublicLayout({ settings, children }: PublicLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111c16]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0f5132] focus:text-white focus:text-sm"
      >
        Lewati ke konten utama
      </a>

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#dde6e1]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2"
          >
            <SchoolEmblem size="md" logoUrl={settings.logoUrl} schoolName={settings.schoolName} />
            <span className="font-serif text-[17px] font-semibold tracking-tight text-[#0f5132]">
              {settings.schoolName || 'SD AL MARHAMAH'}
            </span>
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#4a5d52]"
          >
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    isActive
                      ? 'text-[#0f5132] border-[#0f5132] font-semibold'
                      : 'border-transparent hover:text-[#0f5132] hover:border-[#0f5132]/30'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/#portal-masuk"
              className="hidden sm:inline-flex items-center px-4 py-2 bg-[#0f5132] text-white text-[13px] font-medium hover:bg-[#0a3a23] transition-colors whitespace-nowrap shrink-0"
            >
              Portal Masuk
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={drawerOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 border border-[#dde6e1] text-[#111c16] hover:bg-[#f7faf8]"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            id="mobile-nav-drawer"
            className="lg:hidden border-t border-[#dde6e1] bg-white px-4 py-4 max-h-[80vh] overflow-y-auto"
          >
            <nav aria-label="Navigasi Mobile" className="flex flex-col divide-y divide-[#eef3f0]">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `py-3 px-2 text-sm font-medium ${
                      isActive ? 'text-[#0f5132] font-semibold bg-[#f7faf8]' : 'text-[#111c16]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="pt-4 mt-2 border-t border-[#dde6e1]">
              <Link
                to="/#portal-masuk"
                className="flex items-center justify-center w-full py-3 bg-[#0f5132] text-white text-sm font-medium"
              >
                Masuk Portal Digital
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="bg-[#0b3822] text-white mt-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3 mb-4">
                <SchoolEmblem size="md" logoUrl={settings.logoUrl} schoolName={settings.schoolName} />
                <div>
                  <p className="font-serif text-xl font-semibold text-white">
                    {settings.schoolName}
                  </p>
                  {(settings.npsn || settings.accreditation) && (
                    <p className="text-xs text-white/75 tabular-nums">
                      {[
                        settings.npsn ? `NPSN ${settings.npsn}` : '',
                        settings.accreditation ? `Akreditasi ${settings.accreditation}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              {settings.tagline && (
                <p className="text-sm text-white/80 leading-relaxed max-w-md">
                  {settings.tagline}
                </p>
              )}
            </div>

            <div className="md:col-span-3">
              <h2 className="text-sm font-semibold text-white mb-4">Navigasi Cepat</h2>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-white/80">
                {PUBLIC_NAV.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="hover:text-white transition-colors">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="text-sm font-semibold text-white mb-4">Kontak Resmi</h2>
              <ul className="space-y-3 text-sm text-white/80">
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-white/70" aria-hidden="true" />
                  <span>{settings.address}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 shrink-0 text-white/70" aria-hidden="true" />
                  <span className="tabular-nums">{settings.phone}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 shrink-0 text-white/70" aria-hidden="true" />
                  <span>{settings.email}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 mt-0.5 shrink-0 text-white/70" aria-hidden="true" />
                  <span>{settings.serviceHours}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/70">
            <p>© {new Date().getFullYear()} {settings.schoolName}. Hak cipta dilindungi.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Link to="/login/admin" className="hover:text-white">Portal Admin</Link>
              <Link to="/login/kepala-sekolah" className="hover:text-white">Kepala Sekolah</Link>
              <Link to="/login/guru" className="hover:text-white">Guru</Link>
              <Link to="/login/siswa" className="hover:text-white">Siswa</Link>
              <Link to="/login/orang-tua" className="hover:text-white">Orang Tua</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
