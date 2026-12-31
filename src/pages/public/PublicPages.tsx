import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, Mail, Clock, Search } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { ResourceLinkButton } from '../../components/shared/ResourceLinkButton';
import {
  ACHIEVEMENTS_LIST,
  EXTRACURRICULAR_LIST,
  SCHOOL_IMAGES,
} from '../../data/fallbackPublicData';
import { formatIndonesianDate } from '../../lib/validation';
import type {
  Album,
  Book,
  GalleryItem,
  NewsArticle,
  SchoolSetting,
  Teacher,
} from '../../types/school';

function PageBanner({ kicker, title, subtitle }: { kicker: string; title: string; subtitle: string }) {
  return (
    <div className="bg-[#f7faf8] border-b border-[#dde6e1]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-xs font-medium text-[#0f5132] mb-2">{kicker}</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#111c16] mb-3">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-[#4a5d52] max-w-2xl leading-relaxed">{subtitle}</p>
      </div>
    </div>
  );
}

export function ProfilPage({ settings }: { settings: SchoolSetting }) {
  const missionLines = (settings.mission || '').split('\n').filter(Boolean);
  return (
    <div>
      <PageBanner
        kicker="Tentang Kami"
        title="Profil Sekolah"
        subtitle="Mengenal visi, misi, nilai keislaman, serta komitmen SD AL MARHAMAH dalam mendidik generasi Qurani."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4">
            <div className="aspect-[3/4] max-w-sm border border-[#dde6e1] overflow-hidden bg-[#f7faf8]">
              <SafeImage
                src={settings.principalPhotoUrl || ''}
                alt={settings.principalName || 'Kepala Sekolah'}
                fallbackLabel="Foto Kepala Sekolah"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <p className="font-serif text-base font-semibold text-[#111c16] mt-3">
              {settings.principalName || 'Kepala Sekolah'}
            </p>
            <p className="text-xs text-[#4a5d52]">Kepala Sekolah</p>
          </div>
          <div className="lg:col-span-8">
            <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-4">
              Sambutan Kepala Sekolah
            </h2>
            <p className="text-[15px] text-[#4a5d52] leading-[1.8] max-w-[68ch] mb-8">
              {settings.principalMessage}
            </p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#dde6e1] text-sm">
              <div>
                <dt className="text-xs text-[#4a5d52]">Nama Resmi</dt>
                <dd className="font-semibold text-[#111c16] mt-0.5">{settings.schoolName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4a5d52]">NPSN</dt>
                <dd className="font-mono font-medium text-[#111c16] mt-0.5 tabular-nums">
                  {settings.npsn || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4a5d52]">Akreditasi</dt>
                <dd className="font-semibold text-[#111c16] mt-0.5">{settings.accreditation || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4a5d52]">Jam Layanan</dt>
                <dd className="text-[#111c16] mt-0.5">{settings.serviceHours || '—'}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-10 border-t border-[#dde6e1]">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-4">Visi</h2>
            <p className="text-[15px] text-[#4a5d52] leading-[1.8]">{settings.vision}</p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-4">Misi</h2>
            <ol className="space-y-3 text-[15px] text-[#4a5d52] leading-relaxed list-decimal list-inside">
              {missionLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}

export function GuruPage({ teachers }: { teachers: Teacher[] }) {
  const [search, setSearch] = useState('');
  const filtered = useMemo(
    () =>
      teachers.filter((t) =>
        `${t.fullName} ${t.position} ${t.subjectSpecialty || ''}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [teachers, search],
  );

  return (
    <div>
      <PageBanner
        kicker="Sumber Daya Pendidik"
        title="Guru & Tenaga Kependidikan"
        subtitle="Pendidik berdedikasi yang mendampingi pertumbuhan akademik, karakter Islami, dan literasi peserta didik."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-md mb-8 relative">
          <Search className="w-4 h-4 text-[#4a5d52] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama guru atau jabatan..."
            aria-label="Cari guru atau tenaga kependidikan"
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#dde6e1] bg-white focus:border-[#0f5132] focus:outline-none"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#4a5d52] py-12 border border-[#dde6e1] text-center bg-[#f7faf8]">
            {teachers.length === 0
              ? 'Belum ada data guru & tenaga kependidikan yang ditampilkan.'
              : 'Tidak ada data guru atau tenaga kependidikan yang cocok dengan pencarian.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((teacher) => (
              <article key={teacher.id} className="border border-[#dde6e1] bg-white flex flex-col">
                <div className="aspect-[3/4] bg-[#f7faf8] border-b border-[#dde6e1] overflow-hidden flex items-center justify-center">
                  <SafeImage
                    src={teacher.photoUrl}
                    alt={teacher.fullName}
                    fallbackLabel={teacher.position}
                    className="w-full h-full object-contain object-center"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-[#0f5132] font-medium mb-1">{teacher.position}</p>
                  <h2 className="font-serif text-base font-semibold text-[#111c16] mb-1">
                    {teacher.fullName}
                  </h2>
                  <p className="text-xs text-[#4a5d52] mb-2">
                    {teacher.subjectSpecialty || teacher.education}
                  </p>
                  {teacher.bio && (
                    <p className="text-xs text-[#4a5d52] leading-relaxed mt-auto">{teacher.bio}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function BeritaPage({ news }: { news: NewsArticle[] }) {
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const published = useMemo(() => news.filter((n) => n.status === 'published'), [news]);
  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(published.map((n) => n.category)))],
    [published],
  );
  const filtered =
    selectedCategory === 'Semua'
      ? published
      : published.filter((n) => n.category === selectedCategory);

  return (
    <div>
      <PageBanner
        kicker="Publikasi Resmi"
        title="Berita & Artikel"
        subtitle="Seluruh kabar kegiatan sekolah yang telah ditinjau dan disetujui Admin sebelum dipublikasikan."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label="Filter kategori berita">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#0f5132] text-white border-[#0f5132]'
                  : 'bg-white text-[#4a5d52] border-[#dde6e1] hover:border-[#0f5132]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#4a5d52] py-12 border border-[#dde6e1] text-center bg-[#f7faf8]">
            Belum ada berita yang dipublikasikan pada kategori ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <article key={item.id} className="border border-[#dde6e1] bg-white flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-[#e9f2ed]">
                  <SafeImage
                    src={item.coverUrl || SCHOOL_IMAGES.scienceClass}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#4a5d52] mb-2">
                    {item.category} · {formatIndonesianDate(item.publishedAt || item.createdAt)}
                  </p>
                  <h2 className="font-serif text-lg font-semibold text-[#111c16] leading-snug mb-2">
                    <Link to={`/berita/${item.id}`} className="hover:text-[#0f5132]">
                      {item.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-[#4a5d52] leading-relaxed mb-4 line-clamp-3">
                    {item.summary}
                  </p>
                  <Link
                    to={`/berita/${item.id}`}
                    className="mt-auto text-sm font-semibold text-[#0f5132] hover:underline"
                  >
                    Baca Artikel
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function BeritaDetailPage({ news }: { news: NewsArticle[] }) {
  const { id } = useParams();
  const article = news.find((n) => n.id === id && n.status === 'published');

  if (!article) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-2xl font-semibold text-[#111c16] mb-3">
          Artikel Tidak Ditemukan
        </h1>
        <p className="text-sm text-[#4a5d52] mb-6">
          Berita mungkin belum dipublikasikan atau sudah diarsipkan oleh Admin.
        </p>
        <Link to="/berita" className="px-4 py-2 bg-[#0f5132] text-white text-sm font-medium">
          Kembali ke Berita
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <Link
        to="/berita"
        className="inline-flex items-center gap-1.5 text-sm text-[#0f5132] hover:underline mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Kembali ke Berita &amp; Artikel
      </Link>
      <p className="text-xs text-[#4a5d52] mb-2">
        {article.category} · {formatIndonesianDate(article.publishedAt || article.createdAt)} ·{' '}
        {article.authorName || 'Tim Redaksi Sekolah'}
      </p>
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#111c16] leading-tight mb-6">
        {article.title}
      </h1>
      <div className="aspect-[16/10] bg-[#e9f2ed] border border-[#dde6e1] overflow-hidden mb-8">
        <SafeImage
          src={article.coverUrl || SCHOOL_IMAGES.quranHall}
          alt={article.title}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="space-y-4 text-[15px] text-[#28382f] leading-[1.85]">
        {article.content.split('\n').filter(Boolean).map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>
    </article>
  );
}

export function PrestasiPage() {
  return (
    <div>
      <PageBanner
        kicker="Apresiasi & Capaian"
        title="Prestasi Sekolah"
        subtitle="Daftar pencapaian akademik, keislaman, literasi, seni, dan ekstrakurikuler peserta didik SD AL MARHAMAH."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {ACHIEVEMENTS_LIST.length === 0 ? (
          <p className="text-sm text-[#4a5d52] py-12 border border-[#dde6e1] text-center bg-[#f7faf8]">
            Belum ada data prestasi yang ditampilkan saat ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ACHIEVEMENTS_LIST.map((ach) => (
              <article key={ach.id} className="bg-white border border-[#dde6e1] p-6">
                <p className="text-xs text-[#4a5d52] mb-2">
                  {ach.category} · {ach.level} ·{' '}
                  <span className="font-mono tabular-nums text-[#0f5132]">{ach.year}</span>
                </p>
                <h2 className="font-serif text-lg font-semibold text-[#111c16] mb-1.5">
                  {ach.title}
                </h2>
                <p className="text-sm font-medium text-[#0f5132] mb-2">{ach.studentOrTeam}</p>
                <p className="text-xs text-[#4a5d52] leading-relaxed">{ach.description}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GaleriPage({ albums, galleryItems }: { albums: Album[]; galleryItems: GalleryItem[] }) {
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const visibleItems = galleryItems.filter((item) => {
    if (item.visibility !== 'public' || item.status !== 'active') return false;
    return selectedAlbumId === 'all' ? true : item.albumId === selectedAlbumId;
  });

  return (
    <div>
      <PageBanner
        kicker="Dokumentasi"
        title="Galeri Kegiatan"
        subtitle="Kumpulan dokumentasi aktivitas belajar, tahfidz, kebun edukasi, dan pembinaan karakter di SD AL MARHAMAH."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap gap-2 mb-8">
          <button
            type="button"
            onClick={() => setSelectedAlbumId('all')}
            className={`px-3.5 py-1.5 text-xs font-medium border ${
              selectedAlbumId === 'all'
                ? 'bg-[#0f5132] text-white border-[#0f5132]'
                : 'bg-white text-[#4a5d52] border-[#dde6e1] hover:border-[#0f5132]'
            }`}
          >
            Semua Album
          </button>
          {albums.map((alb) => (
            <button
              key={alb.id}
              type="button"
              onClick={() => setSelectedAlbumId(alb.id)}
              className={`px-3.5 py-1.5 text-xs font-medium border ${
                selectedAlbumId === alb.id
                  ? 'bg-[#0f5132] text-white border-[#0f5132]'
                  : 'bg-white text-[#4a5d52] border-[#dde6e1] hover:border-[#0f5132]'
              }`}
            >
              {alb.title}
            </button>
          ))}
        </div>

        {visibleItems.length === 0 ? (
          <p className="text-sm text-[#4a5d52] py-12 border border-[#dde6e1] text-center bg-[#f7faf8]">
            Belum ada dokumentasi galeri yang ditampilkan.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item) => (
              <figure key={item.id} className="bg-white border border-[#dde6e1] overflow-hidden">
                <div className="aspect-[4/3] bg-[#e9f2ed] overflow-hidden">
                  <SafeImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <figcaption className="p-4">
                  <h2 className="font-serif text-base font-semibold text-[#111c16] mb-1">
                    {item.title}
                  </h2>
                  {item.caption && <p className="text-xs text-[#4a5d52]">{item.caption}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PpdbPage({ settings }: { settings: SchoolSetting }) {
  const scheduleLines = (settings.ppdbSchedule || '').split('\n').filter(Boolean);
  return (
    <div>
      <PageBanner
        kicker="Penerimaan Peserta Didik Baru"
        title="Informasi PPDB"
        subtitle="Panduan resmi jadwal, persyaratan dokumen, serta kontak layanan penerimaan siswa baru SD AL MARHAMAH."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-3">
                Ketentuan Umum
              </h2>
              <p className="text-[15px] text-[#4a5d52] leading-[1.8]">{settings.ppdbInfo}</p>
            </div>
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-3">
                Jadwal Penerimaan
              </h2>
              <div className="border border-[#dde6e1] divide-y divide-[#eef3f0] bg-white">
                {scheduleLines.map((line, i) => (
                  <div key={i} className="px-4 py-3.5 text-sm text-[#111c16] flex items-start gap-3">
                    <span className="font-mono text-xs text-[#0f5132] pt-0.5 tabular-nums">
                      0{i + 1}
                    </span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <aside className="lg:col-span-5 space-y-6">
            <div className="bg-[#f7faf8] border border-[#dde6e1] p-6">
              <h2 className="font-serif text-xl font-semibold text-[#111c16] mb-3">
                Berkas yang Disiapkan
              </h2>
              <ul className="space-y-2 text-sm text-[#4a5d52] list-disc list-inside">
                <li>Fotokopi Akta Kelahiran calon siswa (2 lembar)</li>
                <li>Fotokopi Kartu Keluarga terbaru (2 lembar)</li>
                <li>Pas foto berwarna ukuran 3×4 (4 lembar)</li>
                <li>Fotokopi KTP orang tua / wali murid</li>
                <li>Surat keterangan sehat dari puskesmas atau klinik</li>
              </ul>
            </div>
            <div className="bg-white border border-[#dde6e1] p-6">
              <h2 className="font-serif text-lg font-semibold text-[#111c16] mb-2">
                Konsultasi PPDB
              </h2>
              <p className="text-sm text-[#4a5d52] mb-3">
                Kunjungi kantor Tata Usaha sekolah pada jam layanan untuk pengambilan formulir fisik.
              </p>
              <p className="text-sm text-[#111c16] tabular-nums">{settings.phone}</p>
              <p className="text-xs text-[#4a5d52] mt-1">{settings.serviceHours}</p>
            </div>
          </aside>
        </div>

        <section className="pt-8 border-t border-[#dde6e1]">
          <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-4">
            Pilihan Ekstrakurikuler
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {EXTRACURRICULAR_LIST.map((ex) => (
              <div key={ex.name} className="border border-[#dde6e1] bg-white p-5">
                <h3 className="font-serif text-base font-semibold text-[#111c16] mb-1">{ex.name}</h3>
                <p className="text-xs text-[#0f5132] mb-2">{ex.schedule}</p>
                <p className="text-xs text-[#4a5d52] leading-relaxed">{ex.description}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function PerpustakaanPage({ books }: { books: Book[] }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(books.map((b) => b.category)))],
    [books],
  );
  const filtered = useMemo(
    () =>
      books.filter((b) => {
        const matchCat = category === 'Semua' || b.category === category;
        const matchText = `${b.title} ${b.author} ${b.summary || ''}`
          .toLowerCase()
          .includes(search.toLowerCase());
        return matchCat && matchText;
      }),
    [books, category, search],
  );

  return (
    <div>
      <PageBanner
        kicker="Pojok Literasi"
        title="Perpustakaan Digital"
        subtitle="Katalog bacaan siswa dan keluarga dengan dukungan unduh berkas langsung maupun tautan PDF resmi sekolah."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between mb-8">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-[#4a5d52] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul buku atau penulis..."
              aria-label="Cari buku"
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#dde6e1] bg-white focus:border-[#0f5132] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  category === cat
                    ? 'bg-[#0f5132] text-white border-[#0f5132]'
                    : 'bg-white text-[#4a5d52] border-[#dde6e1] hover:border-[#0f5132]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#4a5d52] py-12 border border-[#dde6e1] text-center bg-[#f7faf8]">
            {books.length === 0
              ? 'Belum ada koleksi buku perpustakaan digital yang ditambahkan.'
              : 'Tidak ada buku yang cocok dengan pencarian atau kategori ini.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((book) => (
              <article key={book.id} className="border border-[#dde6e1] bg-white flex flex-col">
                <div className="aspect-[16/9] bg-[#e9f2ed] overflow-hidden">
                  <SafeImage
                    src={book.coverUrl || SCHOOL_IMAGES.library}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#4a5d52] mb-1.5">
                    {book.category} {book.year ? `· ${book.year}` : ''}
                  </p>
                  <h2 className="font-serif text-lg font-semibold text-[#111c16] leading-snug mb-1">
                    {book.title}
                  </h2>
                  <p className="text-xs font-medium text-[#0f5132] mb-2">{book.author}</p>
                  <p className="text-xs text-[#4a5d52] leading-relaxed mb-4 flex-1">
                    {book.summary}
                  </p>
                  {book.externalUrl && (
                    <ResourceLinkButton
                      url={book.externalUrl}
                      externalLabel="Buka Tautan Bacaan"
                      downloadLabel="Unduh Berkas Buku"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f5132] hover:underline"
                    />
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function KontakPage({ settings }: { settings: SchoolSetting }) {
  return (
    <div>
      <PageBanner
        kicker="Hubungi Kami"
        title="Kontak Sekolah"
        subtitle="Informasi alamat resmi, nomor telepon, surel, serta jam pelayanan administrasi SD AL MARHAMAH."
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white border border-[#dde6e1] p-8 space-y-6">
            <h2 className="font-serif text-2xl font-semibold text-[#111c16]">
              Alamat &amp; Layanan Resmi
            </h2>
            <div className="space-y-4 text-sm text-[#4a5d52]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#0f5132] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#111c16]">Alamat Sekolah</p>
                  <p className="mt-0.5">{settings.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#0f5132] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#111c16]">Telepon Tata Usaha</p>
                  <p className="mt-0.5 tabular-nums">{settings.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#0f5132] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#111c16]">Email Resmi</p>
                  <p className="mt-0.5">{settings.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#0f5132] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#111c16]">Jam Pelayanan</p>
                  <p className="mt-0.5">{settings.serviceHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#f7faf8] border border-[#dde6e1] p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#111c16] mb-3">
                Bantuan Akses Portal Digital
              </h2>
              <p className="text-sm text-[#4a5d52] leading-relaxed mb-6">
                Akun portal Guru, Siswa, dan Orang Tua/Wali didaftarkan oleh Administrator sekolah.
                Jika Anda belum dapat masuk atau memerlukan penautan ID anak (untuk wali murid),
                silakan sampaikan alamat email aktif dan UID akun Anda ke Tata Usaha.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                to="/login/orang-tua"
                className="py-2.5 px-4 bg-[#0f5132] text-white text-center text-sm font-medium hover:bg-[#0a3a23]"
              >
                Portal Orang Tua
              </Link>
              <Link
                to="/login/guru"
                className="py-2.5 px-4 bg-white border border-[#dde6e1] text-[#111c16] text-center text-sm font-medium hover:border-[#0f5132]"
              >
                Portal Guru
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
