import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  Info,
  Lock,
  QrCode,
  Search,
  Send,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { sanitizeMultiline, sanitizeText } from '../../lib/validation';
import { PpdbReceiptCard } from '../../components/ppdb/PpdbReceiptCard';
import { EXTRACURRICULAR_LIST } from '../../data/fallbackPublicData';
import type { PpdbReceipt, SchoolSetting } from '../../types/school';

const ACADEMIC_YEAR = '2027/2028';
const PPDB_ID_REGEX = /^PPDB-[0-9]{4}-[A-Z0-9]{6,10}$/;
const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(length: number): string {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    throw new Error('Peramban tidak mendukung generator kode acak yang aman.');
  }
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => SAFE_CHARS[b % SAFE_CHARS.length]).join('');
}

function generateRegNumber(): string {
  // 8 cryptographic random chars -> > 1 trillion combinations
  return `PPDB-2027-${randomToken(8)}`;
}

function generateVerificationCode(): string {
  return `ALM-${randomToken(4)}-${randomToken(4)}`;
}

function PageHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <section className="no-print bg-[#f0f5f2] border-b border-[#dde6e1] py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0f5132] mb-2">
          {eyebrow}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#111c16] tracking-tight">
          {title}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#4a5d52] max-w-3xl leading-relaxed">
          {subtitle}
        </p>
      </div>
    </section>
  );
}

type PpdbTab = 'info' | 'daftar' | 'cek';

export function PpdbOnlinePage({ settings }: { settings: SchoolSetting }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueryReg = (searchParams.get('cek') || '').trim().toUpperCase();
  const initialQueryCode = (searchParams.get('kode') || '').trim().toUpperCase();

  const [tab, setTab] = useState<PpdbTab>(initialQueryReg ? 'cek' : 'info');

  // 1. Data Administrasi Calon Murid
  const [childName, setChildName] = useState('');
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [nik, setNik] = useState('');
  const [nisn, setNisn] = useState('');
  const [religion, setReligion] = useState('Islam');
  const [childOrder, setChildOrder] = useState('');
  const [schoolOrigin, setSchoolOrigin] = useState('');
  const [wave, setWave] = useState('Gelombang 1');

  // 2. Data Administrasi Orang Tua / Wali
  const [fatherName, setFatherName] = useState('');
  const [fatherJob, setFatherJob] = useState('');
  const [motherName, setMotherName] = useState('');
  const [motherJob, setMotherJob] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [address, setAddress] = useState('');

  // 3. Persetujuan Membawa Berkas Fisik & Kebenaran Data
  const [agreeCopyFamilyCard, setAgreeCopyFamilyCard] = useState(false);
  const [agreeCopyParentId, setAgreeCopyParentId] = useState(false);
  const [agreeDiploma, setAgreeDiploma] = useState(false);
  const [agreeDataTruth, setAgreeDataTruth] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [createdReceipt, setCreatedReceipt] = useState<PpdbReceipt | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');

  // Lookup state (requires BOTH regNumber AND verificationCode)
  const [lookupInput, setLookupInput] = useState(initialQueryReg);
  const [lookupCodeInput, setLookupCodeInput] = useState(initialQueryCode);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupReceipt, setLookupReceipt] = useState<PpdbReceipt | null>(null);

  const clearSensitiveInputs = () => {
    setChildName('');
    setBirthPlace('');
    setBirthDate('');
    setNik('');
    setNisn('');
    setReligion('Islam');
    setChildOrder('');
    setSchoolOrigin('');
    setFatherName('');
    setFatherJob('');
    setMotherName('');
    setMotherJob('');
    setGuardianName('');
    setParentPhone('');
    setParentEmail('');
    setAddress('');
    setAgreeCopyFamilyCard(false);
    setAgreeCopyParentId(false);
    setAgreeDiploma(false);
    setAgreeDataTruth(false);
  };

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // Clipboard API may be restricted in sandboxed iframes
    }
  };

  const performLookup = useCallback(async (rawNumber: string, rawCode: string) => {
    const normalized = rawNumber.trim().toUpperCase();
    const normalizedCode = rawCode.trim().toUpperCase();
    setLookupError('');
    setLookupReceipt(null);

    if (!PPDB_ID_REGEX.test(normalized)) {
      setLookupError(
        'Format nomor pendaftaran tidak valid. Gunakan format seperti PPDB-2027-A8K2M9Q4.',
      );
      return;
    }
    if (!normalizedCode || normalizedCode.length < 8) {
      setLookupError(
        'Demi keamanan data, masukkan juga Kode Validasi (contoh: ALM-XXXX-XXXX) yang tertera pada resi Anda.',
      );
      return;
    }

    setLookupLoading(true);
    try {
      const snap = await getDoc(doc(db, 'ppdb_receipts', normalized));
      if (!snap.exists()) {
        setLookupError(
          'Data resi tidak ditemukan. Pastikan Nomor Pendaftaran dan Kode Validasi sudah benar.',
        );
        return;
      }
      const data = snap.data() as PpdbReceipt;
      if (data.verificationCode.toUpperCase() !== normalizedCode) {
        setLookupError(
          'Nomor Pendaftaran atau Kode Validasi tidak sesuai. Data tidak ditampilkan untuk menjaga privasi pendaftar.',
        );
        return;
      }
      setLookupReceipt(data);
    } catch {
      setLookupError(
        'Gagal mengambil data resi saat ini. Silakan periksa koneksi internet dan coba beberapa saat lagi.',
      );
    } finally {
      setLookupLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQueryReg && initialQueryCode) {
      setTab('cek');
      setLookupInput(initialQueryReg);
      setLookupCodeInput(initialQueryCode);
      void performLookup(initialQueryReg, initialQueryCode);
    }
  }, [initialQueryReg, initialQueryCode, performLookup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanChildName = sanitizeText(childName, 120);
    const cleanBirthPlace = sanitizeText(birthPlace, 80);
    const cleanBirthDate = sanitizeText(birthDate, 20);
    const cleanNik = nik.replace(/\D/g, '').slice(0, 16);
    const cleanNisn = nisn.replace(/\D/g, '').slice(0, 20);
    const cleanReligion = sanitizeText(religion, 32);
    const cleanChildOrder = sanitizeText(childOrder, 32);
    const cleanSchoolOrigin = sanitizeText(schoolOrigin, 120);

    const cleanFatherName = sanitizeText(fatherName, 120);
    const cleanFatherJob = sanitizeText(fatherJob, 80);
    const cleanMotherName = sanitizeText(motherName, 120);
    const cleanMotherJob = sanitizeText(motherJob, 80);
    const cleanGuardianName = sanitizeText(guardianName, 120);
    const cleanParentPhone = sanitizeText(parentPhone, 32);
    const cleanParentEmail = sanitizeText(parentEmail, 120);
    const cleanAddress = sanitizeMultiline(address, 300);

    if (cleanChildName.length < 2) {
      setFormError('Nama lengkap calon murid wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!cleanBirthPlace || !cleanBirthDate) {
      setFormError('Tempat dan tanggal lahir calon murid wajib diisi.');
      return;
    }
    if (cleanNik && cleanNik.length !== 16) {
      setFormError('Jika diisi, NIK calon murid harus terdiri dari 16 digit angka.');
      return;
    }
    if (cleanFatherName.length < 2 && cleanMotherName.length < 2 && cleanGuardianName.length < 2) {
      setFormError('Minimal nama ayah, ibu, atau wali wajib diisi.');
      return;
    }
    if (cleanParentPhone.replace(/\D/g, '').length < 8) {
      setFormError('Nomor telepon/WhatsApp orang tua atau wali aktif wajib diisi dengan benar.');
      return;
    }
    if (cleanAddress.length < 5) {
      setFormError('Alamat domisili lengkap wajib diisi.');
      return;
    }
    if (!agreeCopyFamilyCard || !agreeCopyParentId || !agreeDiploma) {
      setFormError(
        'Seluruh persetujuan membawa berkas fisik (Fotokopi KK, Fotokopi KTP Orang Tua/Wali, dan Ijazah/bukti tanda tamat belajar) wajib dicentang.',
      );
      return;
    }
    if (!agreeDataTruth) {
      setFormError('Silakan centang pernyataan kebenaran data sebelum mengirim pendaftaran.');
      return;
    }

    const primaryParentName = cleanFatherName || cleanMotherName || cleanGuardianName;
    const regNumber = generateRegNumber();
    const verificationCode = generateVerificationCode();
    const submittedDate = new Date().toISOString().slice(0, 10);

    // Private full administrative record (Admin & Kepala Sekolah read ONLY)
    const regPayload = {
      id: regNumber,
      regNumber,
      verificationCode,
      academicYear: ACADEMIC_YEAR,
      wave,
      childName: cleanChildName,
      gender,
      birthPlace: cleanBirthPlace,
      birthDate: cleanBirthDate,
      nik: cleanNik,
      nisn: cleanNisn,
      religion: cleanReligion,
      childOrder: cleanChildOrder,
      schoolOrigin: cleanSchoolOrigin,
      fatherName: cleanFatherName,
      fatherJob: cleanFatherJob,
      motherName: cleanMotherName,
      motherJob: cleanMotherJob,
      guardianName: cleanGuardianName,
      parentName: primaryParentName,
      parentPhone: cleanParentPhone,
      parentEmail: cleanParentEmail,
      address: cleanAddress,
      agreeCopyFamilyCard: true,
      agreeCopyParentId: true,
      agreeDiploma: true,
      agreeDataTruth: true,
      physicalDocsAgreed: true,
      birthCertUrl: '',
      familyCardUrl: '',
      photoUrl: '',
      healthCertUrl: '',
      submittedDate,
      verifiedAt: '',
      verifiedBy: '',
      verificationNote: '',
      status: 'submitted' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: 'public_ppdb',
    };

    // Public minimal receipt (ZERO NIK, NISN, TTL, parent PII, phone, email, or address!)
    const receiptPayload = {
      id: regNumber,
      regNumber,
      verificationCode,
      academicYear: ACADEMIC_YEAR,
      wave,
      childName: cleanChildName,
      gender,
      submittedDate,
      verifiedAt: '',
      verifiedBy: '',
      verificationNote: '',
      hasDocsComplete: false,
      physicalDocsAgreed: true,
      status: 'submitted' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: 'public_ppdb',
    };

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'ppdb_registrations', regNumber), regPayload);
      batch.set(doc(db, 'ppdb_receipts', regNumber), receiptPayload);
      await batch.commit();

      const localReceipt: PpdbReceipt = {
        ...receiptPayload,
        createdAt: submittedDate,
        updatedAt: submittedDate,
      };
      // Clear sensitive administrative inputs from memory immediately after save
      clearSensitiveInputs();
      setCreatedReceipt(localReceipt);
      setLookupInput(regNumber);
      setLookupCodeInput(verificationCode);
      setSearchParams({ cek: regNumber, kode: verificationCode });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFormError(
        'Pendaftaran gagal dikirim. Periksa kembali isian formulir dan koneksi internet Anda, lalu coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetFormForNew = () => {
    setCreatedReceipt(null);
    clearSensitiveInputs();
    setFormError('');
    setSearchParams({});
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Penerimaan Peserta Didik Baru · Tahun Ajaran ${ACADEMIC_YEAR}`}
        title="PPDB Online & Resi Barcode"
        subtitle="Isi data administrasi calon murid dan orang tua, setujui daftar berkas fisik yang wajib dibawa ke sekolah, lalu simpan atau cetak resi ber-QR Code dan Barcode."
      />

      {/* Tabs */}
      <div className="no-print bg-white border-b border-[#dde6e1] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex overflow-x-auto gap-1">
          {[
            { id: 'info' as const, label: 'Informasi & Jadwal', icon: Info },
            { id: 'daftar' as const, label: 'Daftar Online', icon: Send },
            { id: 'cek' as const, label: 'Cek Status & Resi', icon: QrCode },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap focus:outline-none ${
                  active
                    ? 'border-[#0f5132] text-[#0f5132]'
                    : 'border-transparent text-[#4a5d52] hover:text-[#111c16]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* TAB 1: INFORMASI & JADWAL */}
        {tab === 'info' && (
          <div className="space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white border border-[#dde6e1] p-6 sm:p-8 space-y-4">
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#111c16]">
                    Alur Pendaftaran Online &amp; Penyerahan Berkas Fisik
                  </h2>
                  <p className="text-sm text-[#4a5d52] leading-relaxed">
                    Pendaftaran online mempermudah pendataan administrasi sebelum orang tua hadir
                    langsung ke sekolah membawa berkas fisik asli/fotokopi untuk diverifikasi
                    panitia.
                  </p>

                  <ol className="divide-y divide-[#eef3f0] border-t border-[#eef3f0] pt-2">
                    {[
                      {
                        step: '01',
                        title: 'Isi Data Administrasi Calon Murid & Orang Tua',
                        desc: 'Lengkapi identitas calon murid serta data ayah, ibu/wali, kontak aktif, dan alamat domisili pada tab Daftar Online.',
                      },
                      {
                        step: '02',
                        title: 'Setujui Komitmen Berkas Fisik',
                        desc: 'Centang persetujuan untuk membawa Fotokopi KK, Fotokopi KTP Orang Tua/Wali, dan Ijazah/bukti tanda tamat belajar dari jenjang sebelumnya.',
                      },
                      {
                        step: '03',
                        title: 'Simpan PDF / Cetak Resi Barcode & QR',
                        desc: 'Setelah terkirim, sistem langsung menerbitkan resi resmi dengan Nomor Pendaftaran, Kode Validasi, Barcode vektor, dan QR Code yang siap disimpan sebagai PDF atau dicetak.',
                      },
                      {
                        step: '04',
                        title: 'Verifikasi di Sekolah & Pengesahan',
                        desc: 'Bawa resi bercetak beserta berkas fisik ke sekretariat PPDB. Setelah diverifikasi panitia, status resi otomatis berubah menjadi Terverifikasi Pemberkasan.',
                      },
                    ].map((s) => (
                      <li key={s.step} className="py-3.5 flex gap-4">
                        <span className="font-mono text-sm font-semibold text-[#0f5132] tabular-nums shrink-0 mt-0.5">
                          {s.step}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-[#111c16]">{s.title}</h3>
                          <p className="text-xs text-[#4a5d52] mt-0.5 leading-relaxed">{s.desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="pt-2 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setTab('daftar')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f5132] text-white text-sm font-semibold hover:bg-[#0a3a23]"
                    >
                      <Send className="w-4 h-4" />
                      Mulai Daftar Online
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('cek')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#0f5132] text-[#0f5132] text-sm font-semibold hover:bg-[#f0f5f2]"
                    >
                      <Search className="w-4 h-4" />
                      Cek Status &amp; Resi
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#dde6e1] p-6 sm:p-8">
                  <h2 className="font-serif text-xl font-semibold text-[#111c16] mb-3">
                    Jadwal Pelaksanaan
                  </h2>
                  <ul className="space-y-3">
                    {(settings.ppdbSchedule || '')
                      .split('\n')
                      .filter(Boolean)
                      .map((line) => (
                        <li key={line} className="flex items-start gap-2.5 text-sm text-[#4a5d52]">
                          <Clock className="w-4 h-4 text-[#0f5132] shrink-0 mt-0.5" />
                          <span>{line}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-[#dde6e1] p-6">
                  <h2 className="font-serif text-lg font-semibold text-[#111c16] mb-3">
                    Berkas Fisik yang Wajib Dibawa
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#4a5d52]">
                    {[
                      'Fotokopi Kartu Keluarga (KK).',
                      'Fotokopi KTP Orang Tua / Wali.',
                      'Ijazah / Surat Keterangan / Bukti Tanda Tamat Belajar dari jenjang sebelumnya (TK/PAUD/RA/SD asal).',
                      'Resi pendaftaran online yang sudah dicetak (memuat Barcode & QR Code).',
                    ].map((req) => (
                      <li key={req} className="flex items-start gap-2">
                        <FileCheck2 className="w-4 h-4 text-[#0f5132] shrink-0 mt-0.5" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 pt-4 border-t border-[#eef3f0] text-xs text-[#4a5d52] leading-relaxed">
                    <p className="font-semibold text-[#111c16] mb-1">
                      Sekretariat Panitia PPDB
                    </p>
                    <p>{settings.serviceHours}</p>
                    <p className="mt-0.5">Telepon: {settings.phone}</p>
                  </div>
                </div>

                <div className="bg-[#f0f5f2] border border-[#c9dcd2] p-6 space-y-2">
                  <h3 className="font-serif text-base font-semibold text-[#111c16] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#0f5132]" />
                    Perlindungan Data Pribadi
                  </h3>
                  <p className="text-xs text-[#4a5d52] leading-relaxed">
                    Data administrasi sensitif (NIK, NISN, tempat/tanggal lahir, nama &amp;
                    pekerjaan orang tua, nomor telepon, email, dan alamat) disimpan pada ruang data
                    tertutup yang hanya bisa dibaca oleh Admin &amp; Kepala Sekolah. Akses resi
                    publik dilindungi kombinasi Nomor Pendaftaran acak &amp; Kode Validasi.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#dde6e1] p-6 sm:p-8">
              <h2 className="font-serif text-xl font-semibold text-[#111c16] mb-5">
                Program Ekstrakurikuler Pendamping
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {EXTRACURRICULAR_LIST.map((e) => (
                  <div key={e.name} className="border-t-2 border-[#0f5132] pt-3">
                    <h3 className="font-serif text-base font-semibold text-[#111c16]">{e.name}</h3>
                    <p className="text-xs text-[#0f5132] mt-0.5">{e.schedule}</p>
                    <p className="text-xs text-[#4a5d52] mt-2 leading-relaxed">{e.description}</p>
                    <p className="text-xs text-[#4a5d52] mt-2">Pembina: {e.mentor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DAFTAR ONLINE */}
        {tab === 'daftar' && (
          <div className="max-w-4xl mx-auto space-y-6">
            {createdReceipt ? (
              <div className="space-y-6">
                <div className="no-print bg-[#e9f2ed] border border-[#0f5132] p-5 sm:p-6 space-y-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#0f5132] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#111c16]">
                        Pendaftaran Online Berhasil Disimpan
                      </h2>
                      <p className="text-sm text-[#2b3c33] mt-1 leading-relaxed">
                        Simpan Nomor Pendaftaran dan Kode Validasi di bawah ini. Demi keamanan,
                        isian data pribadi pada formulir sudah dikosongkan otomatis dari layar.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleCopy('reg', createdReceipt.regNumber)}
                      className="inline-flex items-center gap-2 bg-white border border-[#b9d4c6] px-3.5 py-2 text-xs font-mono font-semibold text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      {copiedKey === 'reg' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {createdReceipt.regNumber}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('code', createdReceipt.verificationCode)}
                      className="inline-flex items-center gap-2 bg-white border border-[#b9d4c6] px-3.5 py-2 text-xs font-mono font-semibold text-[#111c16] hover:bg-[#f0f5f2]"
                    >
                      {copiedKey === 'code' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Kode: {createdReceipt.verificationCode}
                    </button>
                    <button
                      type="button"
                      onClick={resetFormForNew}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#dde6e1] bg-white text-xs font-medium text-[#4a5d52] hover:text-[#111c16]"
                    >
                      Daftarkan Murid Lain
                    </button>
                  </div>
                </div>

                <PpdbReceiptCard
                  receipt={createdReceipt}
                  schoolName={settings.schoolName}
                  schoolAddress={settings.address}
                />
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                autoComplete="off"
                className="bg-white border border-[#dde6e1] p-6 sm:p-8 space-y-8"
              >
                <div>
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#111c16]">
                    Formulir Pendaftaran Online PPDB
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4a5d52] mt-1">
                    Lengkapi tiga bagian di bawah ini. Seluruh data administrasi disimpan tertutup
                    dan hanya dapat diakses oleh Panitia PPDB (Admin) &amp; Kepala Sekolah.
                  </p>
                </div>

                {formError && (
                  <div className="bg-[#fcf0ed] border border-[#e8bdb2] p-3.5 flex items-start gap-2.5 text-xs text-[#7a230b]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Section 1: Data Administrasi Calon Murid */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-base font-semibold text-[#0f5132] pb-2 border-b border-[#dde6e1] w-full">
                    1. Data Administrasi Calon Murid
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="ppdb-child-name" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Nama Lengkap Calon Murid *
                      </label>
                      <input
                        id="ppdb-child-name"
                        required
                        maxLength={120}
                        placeholder="Sesuai Akta Kelahiran / Kartu Keluarga"
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-gender" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Jenis Kelamin *
                      </label>
                      <select
                        id="ppdb-gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'L' | 'P')}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] bg-white focus:outline-none focus:border-[#0f5132]"
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ppdb-wave" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Gelombang / Jalur Pendaftaran *
                      </label>
                      <select
                        id="ppdb-wave"
                        value={wave}
                        onChange={(e) => setWave(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] bg-white focus:outline-none focus:border-[#0f5132]"
                      >
                        <option value="Gelombang 1">Gelombang 1</option>
                        <option value="Gelombang 2">Gelombang 2</option>
                        <option value="Jalur Pindahan">Jalur Pindahan</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ppdb-birth-place" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Tempat Lahir *
                      </label>
                      <input
                        id="ppdb-birth-place"
                        required
                        maxLength={80}
                        placeholder="Contoh: Depok"
                        value={birthPlace}
                        onChange={(e) => setBirthPlace(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-birth-date" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Tanggal Lahir *
                      </label>
                      <input
                        id="ppdb-birth-date"
                        type="date"
                        required
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-nik" className="block text-xs font-semibold text-[#111c16] mb-1">
                        NIK Calon Murid (16 digit, opsional)
                      </label>
                      <input
                        id="ppdb-nik"
                        inputMode="numeric"
                        maxLength={16}
                        placeholder="Hanya disimpan di ruang privat panitia"
                        value={nik}
                        onChange={(e) => setNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                        className="w-full px-3.5 py-2.5 font-mono text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-nisn" className="block text-xs font-semibold text-[#111c16] mb-1">
                        NISN (opsional, jika sudah ada)
                      </label>
                      <input
                        id="ppdb-nisn"
                        inputMode="numeric"
                        maxLength={20}
                        placeholder="Nomor Induk Siswa Nasional"
                        value={nisn}
                        onChange={(e) => setNisn(e.target.value.replace(/\D/g, '').slice(0, 20))}
                        className="w-full px-3.5 py-2.5 font-mono text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-religion" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Agama
                      </label>
                      <select
                        id="ppdb-religion"
                        value={religion}
                        onChange={(e) => setReligion(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] bg-white focus:outline-none focus:border-[#0f5132]"
                      >
                        <option value="Islam">Islam</option>
                        <option value="Kristen">Kristen</option>
                        <option value="Katolik">Katolik</option>
                        <option value="Hindu">Hindu</option>
                        <option value="Buddha">Buddha</option>
                        <option value="Konghucu">Konghucu</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ppdb-child-order" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Anak ke- / Jumlah Bersaudara (opsional)
                      </label>
                      <input
                        id="ppdb-child-order"
                        maxLength={32}
                        placeholder="Contoh: 1 dari 2"
                        value={childOrder}
                        onChange={(e) => setChildOrder(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="ppdb-origin" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Asal TK / PAUD / RA / Sekolah Sebelumnya (opsional)
                      </label>
                      <input
                        id="ppdb-origin"
                        maxLength={120}
                        placeholder="Contoh: TK Islam Al-Ikhlas"
                        value={schoolOrigin}
                        onChange={(e) => setSchoolOrigin(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Section 2: Data Administrasi Orang Tua / Wali */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-base font-semibold text-[#0f5132] pb-2 border-b border-[#dde6e1] w-full">
                    2. Data Administrasi Orang Tua / Wali
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="ppdb-father-name" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Nama Lengkap Ayah
                      </label>
                      <input
                        id="ppdb-father-name"
                        maxLength={120}
                        placeholder="Sesuai KTP / KK"
                        value={fatherName}
                        onChange={(e) => setFatherName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-father-job" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Pekerjaan Ayah
                      </label>
                      <input
                        id="ppdb-father-job"
                        maxLength={80}
                        placeholder="Contoh: Karyawan Swasta / Wiraswasta"
                        value={fatherJob}
                        onChange={(e) => setFatherJob(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-mother-name" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Nama Lengkap Ibu
                      </label>
                      <input
                        id="ppdb-mother-name"
                        maxLength={120}
                        placeholder="Sesuai KTP / KK"
                        value={motherName}
                        onChange={(e) => setMotherName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-mother-job" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Pekerjaan Ibu
                      </label>
                      <input
                        id="ppdb-mother-job"
                        maxLength={80}
                        placeholder="Contoh: Ibu Rumah Tangga / Guru"
                        value={motherJob}
                        onChange={(e) => setMotherJob(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="ppdb-guardian-name" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Nama Wali (opsional, isi bila berbeda dengan orang tua)
                      </label>
                      <input
                        id="ppdb-guardian-name"
                        maxLength={120}
                        placeholder="Nama lengkap wali"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-parent-phone" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Nomor Telepon / WhatsApp Aktif *
                      </label>
                      <input
                        id="ppdb-parent-phone"
                        required
                        maxLength={32}
                        placeholder="Contoh: 081234567890"
                        value={parentPhone}
                        onChange={(e) => setParentPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 font-mono text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ppdb-parent-email" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Alamat Email (opsional)
                      </label>
                      <input
                        id="ppdb-parent-email"
                        type="email"
                        maxLength={120}
                        placeholder="nama@email.com"
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="ppdb-address" className="block text-xs font-semibold text-[#111c16] mb-1">
                        Alamat Domisili Lengkap *
                      </label>
                      <textarea
                        id="ppdb-address"
                        required
                        rows={2}
                        maxLength={300}
                        placeholder="Nama jalan, RT/RW, kelurahan, kecamatan, kota"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Section 3: Form Persetujuan Membawa Berkas Fisik */}
                <fieldset className="space-y-3">
                  <legend className="font-serif text-base font-semibold text-[#0f5132] pb-2 border-b border-[#dde6e1] w-full">
                    3. Persetujuan Membawa Berkas Fisik
                  </legend>
                  <p className="text-xs text-[#4a5d52] leading-relaxed">
                    Centang seluruh pernyataan di bawah ini sebagai persetujuan untuk membawa berkas
                    fisik saat proses verifikasi pemberkasan / daftar ulang di {settings.schoolName}.
                  </p>

                  <div className="space-y-2.5 bg-[#f7faf8] border border-[#c9dcd2] p-4">
                    <label className="flex items-start gap-3 text-sm text-[#111c16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreeCopyFamilyCard}
                        onChange={(e) => setAgreeCopyFamilyCard(e.target.checked)}
                        className="mt-1 w-4 h-4 accent-[#0f5132] shrink-0"
                      />
                      <span>
                        Saya bersedia membawa <strong>Fotokopi Kartu Keluarga (KK)</strong> saat
                        verifikasi pemberkasan. *
                      </span>
                    </label>
                    <label className="flex items-start gap-3 text-sm text-[#111c16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreeCopyParentId}
                        onChange={(e) => setAgreeCopyParentId(e.target.checked)}
                        className="mt-1 w-4 h-4 accent-[#0f5132] shrink-0"
                      />
                      <span>
                        Saya bersedia membawa <strong>Fotokopi KTP Orang Tua / Wali</strong> saat
                        verifikasi pemberkasan. *
                      </span>
                    </label>
                    <label className="flex items-start gap-3 text-sm text-[#111c16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreeDiploma}
                        onChange={(e) => setAgreeDiploma(e.target.checked)}
                        className="mt-1 w-4 h-4 accent-[#0f5132] shrink-0"
                      />
                      <span>
                        Saya bersedia membawa{' '}
                        <strong>
                          Ijazah / Surat Keterangan / Bukti Tanda Tamat Belajar dari jenjang
                          sebelumnya
                        </strong>{' '}
                        saat verifikasi pemberkasan. *
                      </span>
                    </label>
                  </div>

                  <label className="flex items-start gap-3 text-xs text-[#4a5d52] leading-relaxed bg-white border border-[#dde6e1] p-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreeDataTruth}
                      onChange={(e) => setAgreeDataTruth(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#0f5132] shrink-0"
                    />
                    <span>
                      Saya menyatakan seluruh data administrasi calon murid dan orang tua/wali yang
                      diisi adalah benar dan dapat dipertanggungjawabkan untuk keperluan verifikasi
                      PPDB {settings.schoolName}. *
                    </span>
                  </label>
                </fieldset>

                {/* Privacy reassurance box */}
                <div className="bg-[#f0f5f2] border border-[#c9dcd2] p-4 flex items-start gap-3 text-xs text-[#2b3c33]">
                  <Lock className="w-4 h-4 text-[#0f5132] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Jaminan Keamanan Data:</strong> Formulir tidak menyimpan data di
                    peramban (<code>localStorage</code>) dan langsung mengosongkan input setelah
                    terkirim. NIK, NISN, identitas orang tua, kontak, serta alamat dipisahkan di
                    koleksi privat yang hanya dapat dibaca oleh Admin &amp; Kepala Sekolah.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab('info')}
                    className="px-4 py-2.5 border border-[#dde6e1] text-sm text-[#4a5d52] hover:text-[#111c16]"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0f5132] text-white text-sm font-semibold hover:bg-[#0a3a23] disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran & Buat Resi'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: CEK STATUS & RESI */}
        {tab === 'cek' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleanedReg = lookupInput.trim().toUpperCase();
                const cleanedCode = lookupCodeInput.trim().toUpperCase();
                if (cleanedReg && cleanedCode) {
                  setSearchParams({ cek: cleanedReg, kode: cleanedCode });
                }
                void performLookup(cleanedReg, cleanedCode);
              }}
              autoComplete="off"
              className="no-print bg-white border border-[#dde6e1] p-6 space-y-4"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#111c16]">
                  Cek Status Verifikasi &amp; Unduh/Cetak Resi
                </h2>
                <p className="text-xs sm:text-sm text-[#4a5d52] mt-1">
                  Demi menjaga kerahasiaan pendaftar, masukkan <strong>Nomor Pendaftaran</strong>{' '}
                  dan <strong>Kode Validasi</strong> yang tertera pada resi Anda (atau pindai QR
                  Code langsung).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  aria-label="Nomor Pendaftaran PPDB"
                  placeholder="No. Pendaftaran (PPDB-2027-...)"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                  className="sm:col-span-5 px-4 py-2.5 font-mono text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                />
                <input
                  type="text"
                  required
                  aria-label="Kode Validasi PPDB"
                  placeholder="Kode Validasi (ALM-XXXX-XXXX)"
                  value={lookupCodeInput}
                  onChange={(e) => setLookupCodeInput(e.target.value.toUpperCase())}
                  className="sm:col-span-4 px-4 py-2.5 font-mono text-sm border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0f5132] text-white text-sm font-semibold hover:bg-[#0a3a23] disabled:opacity-60"
                >
                  <Search className="w-4 h-4" />
                  {lookupLoading ? 'Memeriksa...' : 'Lihat Resi'}
                </button>
              </div>

              {lookupError && (
                <div className="bg-[#fcf0ed] border border-[#e8bdb2] p-3.5 flex items-start gap-2.5 text-xs text-[#7a230b]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lookupError}</span>
                </div>
              )}

              {lookupReceipt && (
                <div className="bg-[#e9f2ed] border border-[#b9d4c6] p-3.5 flex items-start gap-2.5 text-xs text-[#0f5132]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Nomor pendaftaran dan kode validasi cocok dengan catatan resmi di basis data
                    sekolah.
                  </span>
                </div>
              )}
            </form>

            {lookupReceipt && (
              <PpdbReceiptCard
                receipt={lookupReceipt}
                schoolName={settings.schoolName}
                schoolAddress={settings.address}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
