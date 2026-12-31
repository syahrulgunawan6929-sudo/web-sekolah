import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Building2,
  BookOpen,
  GraduationCap,
  Users,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import {
  ACHIEVEMENTS_LIST,
  SCHOOL_IMAGES,
} from '../../data/fallbackPublicData';
import { formatIndonesianDate } from '../../lib/validation';
import {
  ROLE_META,
  UserRole,
  type Announcement,
  type GalleryItem,
  type NewsArticle,
  type SchoolSetting,
} from '../../types/school';

interface HomePageProps {
  settings: SchoolSetting;
  news: NewsArticle[];
  announcements: Announcement[];
  galleryItems: GalleryItem[];
}

const PORTAL_CARDS = [
  { role: UserRole.ADMIN, icon: ShieldCheck },
  { role: UserRole.KEPALA_SEKOLAH, icon: Building2 },
  { role: UserRole.GURU, icon: BookOpen },
  { role: UserRole.SISWA, icon: GraduationCap },
  { role: UserRole.ORANG_TUA, icon: Users },
];

export function HomePage({ settings, news, announcements, galleryItems }: HomePageProps) {
  const publishedNews = news.filter((item) => item.status === 'published').slice(0, 4);
  const leadNews = publishedNews[0];
  const secondaryNews = publishedNews.slice(1, 4);

  return (
    <div>
      {/* 1. Hero Banner */}
      <section className="relative bg-[#0f5132] text-white overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wider text-white/80 mb-4">
                Website Resmi &amp; Portal Digital{settings.npsn ? ` · NPSN ${settings.npsn}` : ''}
              </p>
              <h1 className="font-serif text-[clamp(2rem,4vw,3.35rem)] font-semibold leading-[1.15] tracking-tight text-white mb-5">
                {settings.schoolName}
              </h1>
              {settings.tagline && (
                <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-2xl mb-8">
                  {settings.tagline}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/ppdb"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0f5132] text-sm font-semibold hover:bg-[#e9f2ed] transition-colors"
                >
                  Informasi PPDB
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#portal-masuk"
                  className="inline-flex items-center gap-2 px-6 py-3 border border-white/40 text-white text-sm font-medium hover:bg-white/10 transition-colors"
                >
                  Masuk Portal Sekolah
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[260px] overflow-hidden border border-white/20 bg-[#0a3a23]">
                <SafeImage
                  src={SCHOOL_IMAGES.quranHall}
                  alt="Siswa SD AL MARHAMAH mengikuti kegiatan tahfidz dan membaca Al-Qur’an di aula sekolah"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Statistik Sekolah */}
      <section aria-label="Statistik Sekolah" className="border-b border-[#dde6e1] bg-[#f7faf8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="font-mono text-3xl lg:text-4xl font-semibold text-[#0f5132] tabular-nums">
                {settings.studentCount ?? 0}
              </p>
              <p className="text-sm text-[#4a5d52] mt-1">Siswa Aktif</p>
            </div>
            <div>
              <p className="font-mono text-3xl lg:text-4xl font-semibold text-[#0f5132] tabular-nums">
                {settings.teacherCount ?? 0}
              </p>
              <p className="text-sm text-[#4a5d52] mt-1">Guru &amp; Tendik</p>
            </div>
            <div>
              <p className="font-mono text-3xl lg:text-4xl font-semibold text-[#0f5132] tabular-nums">
                {settings.classCount ?? 0}
              </p>
              <p className="text-sm text-[#4a5d52] mt-1">Rombongan Belajar</p>
            </div>
            <div>
              <p className="font-mono text-3xl lg:text-4xl font-semibold text-[#0f5132] tabular-nums">
                {settings.achievementCount ?? 0}
              </p>
              <p className="text-sm text-[#4a5d52] mt-1">Prestasi Tercatat</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Sambutan Kepala Sekolah & Ringkasan Profil */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4">
            <div className="aspect-[3/4] max-w-sm overflow-hidden bg-[#f7faf8] border border-[#dde6e1]">
              <SafeImage
                src={settings.principalPhotoUrl || ''}
                alt={settings.principalName ? `Potret ${settings.principalName}, Kepala Sekolah SD AL MARHAMAH` : 'Foto Kepala Sekolah'}
                fallbackLabel="Foto Kepala Sekolah"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <p className="mt-3 font-serif text-base font-semibold text-[#111c16]">
              {settings.principalName || 'Kepala Sekolah'}
            </p>
            <p className="text-xs text-[#4a5d52]">Kepala Sekolah SD AL MARHAMAH</p>
          </div>

          <div className="lg:col-span-8">
            <p className="text-xs font-medium text-[#0f5132] mb-2">Sambutan Kepala Sekolah</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16] mb-5">
              Membangun Fondasi Iman, Ilmu, dan Akhlak Mulia Sejak Dini
            </h2>
            <p className="text-[15px] text-[#4a5d52] leading-[1.75] max-w-[68ch] mb-8">
              {settings.principalMessage}
            </p>

            <div className="pt-8 border-t border-[#dde6e1] grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#111c16] mb-2">
                  Visi Sekolah
                </h3>
                <p className="text-sm text-[#4a5d52] leading-relaxed">{settings.vision}</p>
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#111c16] mb-2">
                  Identitas Lembaga
                </h3>
                <p className="text-sm text-[#4a5d52] leading-relaxed mb-3">
                  {settings.accreditation ? (
                    <>
                      Terakreditasi <strong className="text-[#111c16]">{settings.accreditation}</strong>{' '}
                      dengan fokus pembinaan tahfidz, literasi ramah anak, dan kolaborasi erat
                      bersama wali murid.
                    </>
                  ) : (
                    'Informasi profil lengkap dan identitas resmi lembaga dapat diperbarui melalui Dashboard Admin pada menu Profil Sekolah.'
                  )}
                </p>
                <Link
                  to="/profil"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f5132] hover:underline"
                >
                  Baca Profil Lengkap
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Berita Terbaru (HANYA status 'published') & Pengumuman Publik */}
      <section className="bg-[#f7faf8] border-y border-[#dde6e1] py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
            {/* Berita Terbaru */}
            <div className="lg:col-span-8">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-xs font-medium text-[#0f5132] mb-1">Publikasi Resmi</p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16]">
                    Berita Terbaru
                  </h2>
                </div>
                <Link
                  to="/berita"
                  className="text-sm font-medium text-[#0f5132] hover:underline whitespace-nowrap shrink-0"
                >
                  Semua Berita
                </Link>
              </div>

              {!leadNews ? (
                <div className="bg-white border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
                  Belum ada berita yang dipublikasikan. Admin dapat menambahkan berita melalui Dashboard Admin.
                </div>
              ) : (
                <>
                  <article className="bg-white border border-[#dde6e1] overflow-hidden mb-6">
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-[#e9f2ed]">
                        <SafeImage
                          src={leadNews.coverUrl || SCHOOL_IMAGES.scienceClass}
                          alt={leadNews.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="md:col-span-7 p-6 flex flex-col justify-center">
                        <p className="text-xs text-[#4a5d52] mb-2">
                          <span>{leadNews.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            {formatIndonesianDate(leadNews.publishedAt || leadNews.createdAt)}
                          </span>
                        </p>
                        <h3 className="font-serif text-xl font-semibold text-[#111c16] mb-2.5 leading-snug">
                          <Link to={`/berita/${leadNews.id}`} className="hover:text-[#0f5132]">
                            {leadNews.title}
                          </Link>
                        </h3>
                        <p className="text-sm text-[#4a5d52] leading-relaxed mb-4 line-clamp-3">
                          {leadNews.summary}
                        </p>
                        <Link
                          to={`/berita/${leadNews.id}`}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f5132] hover:underline"
                        >
                          Baca Selengkapnya
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>

                  {secondaryNews.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      {secondaryNews.map((item) => (
                        <article key={item.id} className="bg-white border border-[#dde6e1] flex flex-col">
                          <div className="aspect-[4/3] bg-[#e9f2ed] overflow-hidden">
                            <SafeImage
                              src={item.coverUrl || SCHOOL_IMAGES.library}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-4 flex-1 flex flex-col">
                            <p className="text-xs text-[#4a5d52] mb-1.5">
                              {item.category} · {formatIndonesianDate(item.publishedAt || item.createdAt)}
                            </p>
                            <h3 className="font-serif text-base font-semibold text-[#111c16] leading-snug mb-2">
                              <Link to={`/berita/${item.id}`} className="hover:text-[#0f5132]">
                                {item.title}
                              </Link>
                            </h3>
                            <p className="text-xs text-[#4a5d52] leading-relaxed line-clamp-2 mt-auto">
                              {item.summary}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Pengumuman Publik */}
            <aside className="lg:col-span-4">
              <div className="mb-6">
                <p className="text-xs font-medium text-[#0f5132] mb-1">Informasi Terkini</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16]">
                  Pengumuman Publik
                </h2>
              </div>
              <div className="divide-y divide-[#dde6e1] bg-white border border-[#dde6e1]">
                {announcements.length === 0 ? (
                  <p className="p-6 text-xs text-[#4a5d52] text-center">
                    Belum ada pengumuman publik saat ini.
                  </p>
                ) : (
                  announcements.slice(0, 4).map((ann) => (
                    <div key={ann.id} className="p-5">
                      <p className="text-xs text-[#4a5d52] mb-1.5">
                        <span className={ann.priority === 'penting' ? 'text-[#8a3b08] font-semibold' : ''}>
                          {ann.priority === 'penting' ? 'Penting' : ann.category || 'Umum'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{formatIndonesianDate(ann.publishDate || ann.createdAt)}</span>
                      </p>
                      <h3 className="text-sm font-semibold text-[#111c16] leading-snug mb-1.5">
                        {ann.title}
                      </h3>
                      <p className="text-xs text-[#4a5d52] leading-relaxed">{ann.content}</p>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 5. Program Unggulan */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[#0f5132] mb-1">Pendidikan Terpadu</p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16]">
            Program Unggulan Sekolah
          </h2>
        </div>
        {(settings.featuredPrograms || []).length === 0 ? (
          <div className="bg-[#f7faf8] border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
            Belum ada program unggulan yang ditambahkan. Admin dapat mengisinya melalui Dashboard Admin → Profil Sekolah.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(settings.featuredPrograms || []).map((prog, idx) => (
              <div key={`${prog.number}-${idx}`} className="pt-5 border-t-2 border-[#0f5132]">
                <p className="font-mono text-xs text-[#0f5132] font-medium mb-2 tabular-nums">
                  {prog.number || String(idx + 1).padStart(2, '0')}
                </p>
                <h3 className="font-serif text-lg font-semibold text-[#111c16] mb-2">
                  {prog.title}
                </h3>
                <p className="text-sm text-[#4a5d52] leading-relaxed">{prog.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Prestasi Siswa */}
      <section className="bg-[#f7faf8] border-y border-[#dde6e1] py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-[#0f5132] mb-1">Apresiasi Peserta Didik</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16]">
                Prestasi Siswa
              </h2>
            </div>
            <Link to="/prestasi" className="text-sm font-medium text-[#0f5132] hover:underline whitespace-nowrap shrink-0">
              Lihat Semua
            </Link>
          </div>

          <div className="overflow-x-auto bg-white border border-[#dde6e1]">
            {ACHIEVEMENTS_LIST.length === 0 ? (
              <p className="p-8 text-sm text-[#4a5d52] text-center">
                Belum ada data prestasi yang tercatat.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#dde6e1] bg-[#f0f5f2] text-xs font-semibold text-[#111c16]">
                    <th className="py-3 px-4">Capaian</th>
                    <th className="py-3 px-4">Siswa / Tim</th>
                    <th className="py-3 px-4">Tingkat</th>
                    <th className="py-3 px-4 text-right">Tahun</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef3f0]">
                  {ACHIEVEMENTS_LIST.slice(0, 4).map((ach) => (
                    <tr key={ach.id} className="hover:bg-[#f7faf8]">
                      <td className="py-3.5 px-4 font-medium text-[#111c16]">{ach.title}</td>
                      <td className="py-3.5 px-4 text-[#4a5d52]">{ach.studentOrTeam}</td>
                      <td className="py-3.5 px-4 text-[#4a5d52]">{ach.level}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-[#0f5132] tabular-nums">
                        {ach.year}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      {/* 7. Galeri Kegiatan */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#0f5132] mb-1">Dokumentasi Sekolah</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16]">
              Galeri Kegiatan
            </h2>
          </div>
          <Link to="/galeri" className="text-sm font-medium text-[#0f5132] hover:underline whitespace-nowrap shrink-0">
            Buka Galeri
          </Link>
        </div>

        {galleryItems.length === 0 ? (
          <div className="bg-[#f7faf8] border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
            Belum ada dokumentasi galeri yang ditampilkan.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {galleryItems.slice(0, 4).map((item) => (
              <figure key={item.id} className="group">
                <div className="aspect-[4/3] overflow-hidden bg-[#e9f2ed] border border-[#dde6e1]">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="mt-2.5 text-sm font-medium text-[#111c16]">
                  {item.title}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* 8. Portal Masuk 5 Peran */}
      <section id="portal-masuk" className="scroll-mt-20 border-t border-[#dde6e1] bg-[#f7faf8] py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#0f5132] mb-1">Akses Internal Terpisah</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111c16] mb-3">
              Portal Digital Lima Peran
            </h2>
            <p className="text-sm text-[#4a5d52] leading-relaxed">
              Pilih pintu masuk sesuai akun whitelist sekolah Anda. Sistem tidak membuka pendaftaran
              mandiri publik; setiap akun diverifikasi berdasarkan peran dan status aktif.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {PORTAL_CARDS.map(({ role, icon: Icon }) => {
              const meta = ROLE_META[role];
              return (
                <Link
                  key={role}
                  to={meta.loginPath}
                  className="group flex flex-col bg-white border border-[#dde6e1] p-5 hover:border-[#0f5132] transition-colors"
                >
                  <Icon
                    className="w-6 h-6 text-[#0f5132] mb-4 stroke-[1.6]"
                    aria-hidden="true"
                  />
                  <h3 className="font-serif text-base font-semibold text-[#111c16] mb-1.5 group-hover:text-[#0f5132]">
                    {meta.shortLabel}
                  </h3>
                  <p className="text-xs text-[#4a5d52] leading-relaxed flex-1 mb-4">
                    {meta.description}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132]">
                    Masuk Portal
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
