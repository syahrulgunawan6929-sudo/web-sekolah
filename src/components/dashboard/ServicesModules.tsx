import { EXTRACURRICULAR_LIST } from '../../data/fallbackPublicData';

export function GuruServiceView() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white border border-[#dde6e1] p-5">
        <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
          Alur Pengajuan Berita Sekolah
        </h3>
        <p className="text-xs text-[#4a5d52] leading-relaxed">
          Setiap tulisan guru dimulai dari status Draf → Diajukan untuk Persetujuan → Ditinjau Admin
          → Revisi (jika diperlukan) / Disetujui → Dipublikasikan ke situs resmi sekolah.
        </p>
      </div>
      <div className="bg-white border border-[#dde6e1] p-5">
        <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
          Panduan Unggah Berkas &amp; Tautan Materi
        </h3>
        <p className="text-xs text-[#4a5d52] leading-relaxed">
          Guru dapat langsung mengunggah semua jenis berkas (PDF, Office, gambar, ZIP, audio, maks.
          10 MB) atau menyertakan tautan HTTPS (mis. Google Drive atau YouTube) untuk berkas
          berukuran besar.
        </p>
      </div>
      <div className="bg-white border border-[#dde6e1] p-5 md:col-span-2">
        <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
          Jadwal Layanan Koordinasi Akademik
        </h3>
        <p className="text-xs text-[#4a5d52] leading-relaxed">
          Rapat koordinasi kurikulum berlangsung setiap pekan pertama awal bulan pukul 13.30 WIB di
          Ruang Guru. Templat perangkat ajar tersedia pada tab Pusat Dokumen.
        </p>
      </div>
    </div>
  );
}

export function SiswaServiceView({ extracurricular }: { extracurricular?: string }) {
  return (
    <div className="space-y-5">
      {extracurricular && (
        <div className="bg-[#e9f2ed] border border-[#c9dcd2] p-4">
          <p className="text-xs font-medium text-[#0f5132]">Ekstrakurikuler Kamu</p>
          <p className="font-serif text-base font-semibold text-[#111c16] mt-0.5">
            {extracurricular}
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {EXTRACURRICULAR_LIST.map((ex) => (
          <div key={ex.name} className="bg-white border border-[#dde6e1] p-5">
            <h3 className="font-serif text-base font-semibold text-[#111c16] mb-1">{ex.name}</h3>
            <p className="text-xs text-[#0f5132] font-medium mb-1">{ex.schedule}</p>
            <p className="text-xs text-[#4a5d52] mb-2">Pembina: {ex.mentor}</p>
            <p className="text-xs text-[#4a5d52] leading-relaxed">{ex.description}</p>
          </div>
        ))}
      </div>
      <div className="bg-white border border-[#dde6e1] p-5">
        <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
          Etika Belajar &amp; Keamanan Digital Anak
        </h3>
        <ul className="text-xs text-[#4a5d52] space-y-1.5 list-disc list-inside">
          <li>Gunakan bahasa yang sopan dan saling menghargai di Forum Siswa.</li>
          <li>Jangan membagikan nomor telepon rumah, alamat lengkap, atau kata sandi kepada siapa pun.</li>
          <li>Laporkan kepada guru atau klik tombol Laporkan Konten jika melihat pesan kurang pantas.</li>
        </ul>
      </div>
    </div>
  );
}

export function OrangTuaServiceView({ childExtracurricular }: { childExtracurricular?: string }) {
  return (
    <div className="space-y-5">
      {childExtracurricular && (
        <div className="bg-[#e9f2ed] border border-[#c9dcd2] p-4">
          <p className="text-xs font-medium text-[#0f5132]">Ekstrakurikuler Ananda</p>
          <p className="font-serif text-base font-semibold text-[#111c16] mt-0.5">
            {childExtracurricular}
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#dde6e1] p-5">
          <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
            Panduan Pendampingan Belajar di Rumah
          </h3>
          <p className="text-xs text-[#4a5d52] leading-relaxed">
            Dampingi ananda membaca 15 menit setiap hari dan murajaah surat pendek Juz 30. Pantau
            daftar materi dan tenggat tugas melalui tab Materi &amp; Tugas pada portal ini.
          </p>
        </div>
        <div className="bg-white border border-[#dde6e1] p-5">
          <h3 className="font-serif text-base font-semibold text-[#111c16] mb-2">
            Layanan Konsultasi Tata Usaha
          </h3>
          <p className="text-xs text-[#4a5d52] leading-relaxed">
            Untuk pembaruan relasi ID anak, izin ketidakhadiran, atau keperluan administrasi resmi,
            silakan menghubungi Tata Usaha SD AL MARHAMAH pada Senin–Jumat 07.00–15.00 WIB.
          </p>
        </div>
      </div>
      <div>
        <h3 className="font-serif text-base font-semibold text-[#111c16] mb-3">
          Daftar Ekstrakurikuler Sekolah
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXTRACURRICULAR_LIST.map((ex) => (
            <div key={ex.name} className="bg-white border border-[#dde6e1] p-4">
              <p className="font-semibold text-sm text-[#111c16]">{ex.name}</p>
              <p className="text-xs text-[#0f5132] mt-0.5">{ex.schedule}</p>
              <p className="text-xs text-[#4a5d52] mt-1">{ex.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
