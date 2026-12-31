import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { formatIndonesianDate, isValidHttpsUrl, sanitizeMultiline } from '../../lib/validation';
import { exportPpdbToExcel } from '../../lib/ppdbExcelExport';
import { PpdbReceiptCard } from '../ppdb/PpdbReceiptCard';
import {
  PPDB_STATUS_LABELS,
  type PpdbReceipt,
  type PpdbRegistration,
  type PpdbStatus,
  type UserAccount,
} from '../../types/school';

interface PpdbAdminModuleProps {
  registrations: PpdbRegistration[];
  receipts: PpdbReceipt[];
  canManage: boolean;
  actor: UserAccount;
  schoolName?: string;
  schoolAddress?: string;
  onRefresh: () => void;
}

const FILTER_OPTIONS: Array<{ value: 'all' | PpdbStatus; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'submitted', label: 'Menunggu' },
  { value: 'revision_needed', label: 'Perlu Perbaikan' },
  { value: 'verified', label: 'Terverifikasi' },
  { value: 'accepted', label: 'Diterima' },
  { value: 'rejected', label: 'Ditolak' },
];

const STATUS_TEXT_CLASS: Record<PpdbStatus, string> = {
  submitted: 'text-[#6a4c00]',
  revision_needed: 'text-[#7a230b]',
  verified: 'text-[#0f5132]',
  accepted: 'text-[#0f5132]',
  rejected: 'text-[#7a230b]',
};

const PUBLIC_VERIFIER_LABEL = 'Panitia PPDB SD AL MARHAMAH';

export function PpdbAdminModule({
  registrations,
  receipts,
  canManage,
  actor,
  schoolName,
  schoolAddress,
  onRefresh,
}: PpdbAdminModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PpdbStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<PpdbReceipt | null>(null);
  const [verificationNote, setVerificationNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  const receiptMap = useMemo(() => {
    const map = new Map<string, PpdbReceipt>();
    receipts.forEach((r) => map.set(r.id, r));
    return map;
  }, [receipts]);

  const sortedList = useMemo(() => {
    return [...registrations].sort((a, b) => {
      const dateCmp = (b.submittedDate || '').localeCompare(a.submittedDate || '');
      if (dateCmp !== 0) return dateCmp;
      return b.regNumber.localeCompare(a.regNumber);
    });
  }, [registrations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedList.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.regNumber.toLowerCase().includes(q) ||
        item.childName.toLowerCase().includes(q) ||
        item.parentName.toLowerCase().includes(q) ||
        (item.fatherName || '').toLowerCase().includes(q) ||
        (item.motherName || '').toLowerCase().includes(q) ||
        item.parentPhone.toLowerCase().includes(q)
      );
    });
  }, [sortedList, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: registrations.length,
      submitted: registrations.filter((r) => r.status === 'submitted').length,
      verified: registrations.filter((r) => r.status === 'verified').length,
      revision: registrations.filter((r) => r.status === 'revision_needed').length,
      accepted: registrations.filter((r) => r.status === 'accepted').length,
    }),
    [registrations],
  );

  const selected = useMemo(
    () => registrations.find((r) => r.id === selectedId) || null,
    [registrations, selectedId],
  );

  const openDetail = (item: PpdbRegistration) => {
    setSelectedId(item.id);
    setVerificationNote(item.verificationNote || '');
    setNotice('');
  };

  const handleStatusUpdate = async (item: PpdbRegistration, nextStatus: PpdbStatus) => {
    if (!canManage) return;
    setSaving(true);
    setNotice('');
    try {
      const note = sanitizeMultiline(verificationNote, 600);
      const todayIso = new Date().toISOString().slice(0, 10);
      const hasDocsComplete = Boolean(
        item.birthCertUrl && item.familyCardUrl && item.photoUrl && item.healthCertUrl,
      );
      const physicalDocsAgreed = item.physicalDocsAgreed !== false;
      const internalVerifierName = (actor.displayName || actor.email || 'Admin PPDB').slice(0, 120);
      const verifiedAtValue =
        nextStatus === 'submitted' ? '' : item.verifiedAt || todayIso;

      const existingReceipt = receiptMap.get(item.id);

      const batch = writeBatch(db);
      // Store actual admin verifier name ONLY inside private collection
      batch.update(doc(db, 'ppdb_registrations', item.id), {
        status: nextStatus,
        verifiedAt: verifiedAtValue,
        verifiedBy: internalVerifierName,
        verificationNote: note,
        updatedAt: serverTimestamp(),
      });

      // Public receipt uses generic committee label (never leaks staff personal name/email!)
      const receiptUpdateData = {
        id: item.id,
        regNumber: item.regNumber,
        verificationCode: item.verificationCode,
        academicYear: item.academicYear,
        wave: item.wave,
        childName: item.childName,
        gender: item.gender,
        submittedDate: item.submittedDate,
        verifiedAt: verifiedAtValue,
        verifiedBy: PUBLIC_VERIFIER_LABEL,
        verificationNote: note,
        hasDocsComplete,
        physicalDocsAgreed,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };

      if (existingReceipt) {
        batch.update(doc(db, 'ppdb_receipts', item.id), receiptUpdateData);
      } else {
        batch.set(doc(db, 'ppdb_receipts', item.id), {
          ...receiptUpdateData,
          createdAt: serverTimestamp(),
          createdBy: item.createdBy || 'public_ppdb',
        });
      }

      await batch.commit();
      // Keep audit logs free of applicant PII (only regNumber & status)
      await logActivity(
        actor,
        `Verifikasi PPDB -> ${PPDB_STATUS_LABELS[nextStatus]}`,
        'ppdb_registrations',
        `${item.regNumber} diubah ke ${nextStatus}`,
        item.id,
      );

      setNotice(
        `Status ${item.regNumber} berhasil diperbarui menjadi "${PPDB_STATUS_LABELS[nextStatus]}".`,
      );
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ppdb_registrations/${item.id}`);
    } finally {
      setSaving(false);
    }
  };

  const buildFallbackReceipt = (item: PpdbRegistration): PpdbReceipt => {
    const existing = receiptMap.get(item.id);
    if (existing) return existing;
    return {
      id: item.id,
      regNumber: item.regNumber,
      verificationCode: item.verificationCode,
      academicYear: item.academicYear,
      wave: item.wave,
      childName: item.childName,
      gender: item.gender,
      submittedDate: item.submittedDate,
      verifiedAt: item.verifiedAt || '',
      verifiedBy: item.verifiedBy ? PUBLIC_VERIFIER_LABEL : '',
      verificationNote: item.verificationNote || '',
      hasDocsComplete: Boolean(
        item.birthCertUrl && item.familyCardUrl && item.photoUrl && item.healthCertUrl,
      ),
      physicalDocsAgreed: item.physicalDocsAgreed !== false,
      status: item.status,
      createdBy: item.createdBy,
    };
  };

  const isFiltered = statusFilter !== 'all' || search.trim().length > 0;
  const activeFilterLabel = useMemo(() => {
    const statusLabel = FILTER_OPTIONS.find((f) => f.value === statusFilter)?.label || 'Semua';
    if (search.trim()) return `Status: ${statusLabel} · Cari: "${search.trim()}"`;
    return statusFilter === 'all' ? 'Semua Status' : `Status: ${statusLabel}`;
  }, [statusFilter, search]);

  const handleExportExcel = async (subset: PpdbRegistration[], label: string) => {
    setExporting(true);
    setNotice('');
    try {
      const result = await exportPpdbToExcel(subset, {
        schoolName,
        schoolAddress,
        filterLabel: label,
        exportedBy: actor.displayName || actor.email || actor.role,
      });
      await logActivity(
        actor,
        'Ekspor Excel PPDB',
        'ppdb_registrations',
        `Mengekspor ${result.count} data pendaftar PPDB ke ${result.filename} (${label})`,
        'export_excel',
      );
      setNotice(
        `Berhasil mengekspor ${result.count} data pendaftar ke file Excel "${result.filename}".`,
      );
    } catch (err) {
      setNotice(
        err instanceof Error
          ? `Gagal mengekspor Excel: ${err.message}`
          : 'Gagal membuat file Excel rekap PPDB.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteRegistration = async (item: PpdbRegistration) => {
    if (!canManage) return;
    setDeleting(true);
    setNotice('');
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'ppdb_registrations', item.id));
      batch.delete(doc(db, 'ppdb_receipts', item.id));
      await batch.commit();
      await logActivity(
        actor,
        'Hapus Data PPDB',
        'ppdb_registrations',
        `Menghapus data pendaftaran ${item.regNumber}`,
        item.id,
      );
      if (selectedId === item.id) setSelectedId(null);
      if (previewReceipt?.id === item.id) setPreviewReceipt(null);
      setConfirmDeleteId(null);
      setNotice(`Data pendaftaran ${item.regNumber} beserta resinya berhasil dihapus.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `ppdb_registrations/${item.id}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Pendaftar', value: stats.total },
          { label: 'Menunggu Verifikasi', value: stats.submitted },
          { label: 'Perlu Perbaikan', value: stats.revision },
          { label: 'Terverifikasi', value: stats.verified },
          { label: 'Diterima', value: stats.accepted },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#dde6e1] p-4">
            <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">
              {kpi.value}
            </p>
            <p className="text-xs text-[#4a5d52] mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {notice && (
        <div className="no-print bg-[#e9f2ed] border border-[#b9d4c6] p-3 text-xs text-[#0f5132]">
          {notice}
        </div>
      )}

      {/* Search, Filters & Excel Export */}
      <div className="no-print bg-white border border-[#dde6e1] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#4a5d52] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nomor daftar, nama murid, atau orang tua..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isFiltered && (
              <button
                type="button"
                disabled={exporting || filtered.length === 0}
                onClick={() => handleExportExcel(filtered, activeFilterLabel)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#0f5132] bg-white text-[#0f5132] text-xs font-semibold hover:bg-[#f0f5f2] disabled:opacity-60 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Ekspor Filter ({filtered.length})
              </button>
            )}
            <button
              type="button"
              disabled={exporting || registrations.length === 0}
              onClick={() => handleExportExcel(registrations, 'Semua Status')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23] disabled:opacity-60 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {exporting ? 'Menyiapkan Excel...' : `Ekspor Excel Lengkap (${registrations.length})`}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#eef3f0]">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  statusFilter === opt.value
                    ? 'bg-[#0f5132] text-white border-[#0f5132]'
                    : 'bg-white text-[#4a5d52] border-[#dde6e1] hover:text-[#111c16]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#4a5d52]">
            File Excel (.xlsx) berisi 2 sheet: Rekap Lengkap 32 kolom &amp; Ringkasan Statistik.
          </p>
        </div>
      </div>

      {/* Inline Receipt Print/PDF Preview */}
      {previewReceipt && (
        <div className="bg-white border border-[#0f5132] p-4 sm:p-6 space-y-4">
          <div className="no-print flex items-center justify-between border-b border-[#dde6e1] pb-3">
            <h3 className="font-serif text-base font-semibold text-[#111c16]">
              Pratinjau Resi Resmi ({previewReceipt.regNumber})
            </h3>
            <button
              type="button"
              onClick={() => setPreviewReceipt(null)}
              className="inline-flex items-center gap-1 text-xs text-[#4a5d52] hover:text-[#111c16]"
            >
              <X className="w-4 h-4" /> Tutup Pratinjau
            </button>
          </div>
          <PpdbReceiptCard
            receipt={previewReceipt}
            schoolName={schoolName}
            schoolAddress={schoolAddress}
          />
        </div>
      )}

      {/* Detail Inspection Panel */}
      {selected && (
        <div className="no-print bg-white border border-[#0f5132] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#dde6e1] pb-4">
            <div>
              <p className="font-mono text-xs font-semibold text-[#0f5132] tabular-nums">
                {selected.regNumber} · Kode {selected.verificationCode}
              </p>
              <h3 className="font-serif text-xl font-semibold text-[#111c16] mt-0.5">
                {selected.childName}
              </h3>
              <p className="text-xs text-[#4a5d52] mt-0.5">
                {selected.wave} · TA {selected.academicYear} · Daftar{' '}
                {formatIndonesianDate(selected.submittedDate)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewReceipt(buildFallbackReceipt(selected))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0f5132] text-[#0f5132] text-xs font-semibold hover:bg-[#f0f5f2]"
              >
                <Printer className="w-3.5 h-3.5" /> Resi PDF / QR
              </button>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1.5 border border-[#dde6e1] text-[#4a5d52] hover:text-[#111c16]"
                aria-label="Tutup detail pendaftar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2.5">
              <p className="font-semibold text-[#0f5132] uppercase tracking-wider text-[11px]">
                Administrasi Calon Murid
              </p>
              <dl className="space-y-2">
                <div>
                  <dt className="text-[#4a5d52]">Jenis Kelamin / TTL</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5">
                    {selected.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · {selected.birthPlace},{' '}
                    {formatIndonesianDate(selected.birthDate)}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-[#4a5d52]">NIK Calon Murid</dt>
                    <dd className="font-mono font-medium text-[#111c16] tabular-nums mt-0.5">
                      {selected.nik || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4a5d52]">NISN</dt>
                    <dd className="font-mono font-medium text-[#111c16] tabular-nums mt-0.5">
                      {selected.nisn || '-'}
                    </dd>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-[#4a5d52]">Agama</dt>
                    <dd className="font-medium text-[#111c16] mt-0.5">
                      {selected.religion || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4a5d52]">Anak ke- / Bersaudara</dt>
                    <dd className="font-medium text-[#111c16] mt-0.5">
                      {selected.childOrder || '-'}
                    </dd>
                  </div>
                </div>
                <div>
                  <dt className="text-[#4a5d52]">Asal TK / PAUD / Jenjang Sebelumnya</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5">
                    {selected.schoolOrigin || '-'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-[#0f5132] uppercase tracking-wider text-[11px]">
                Administrasi Orang Tua / Wali
              </p>
              <dl className="space-y-2">
                <div>
                  <dt className="text-[#4a5d52]">Ayah &amp; Pekerjaan</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5">
                    {selected.fatherName || '-'}
                    {selected.fatherJob ? ` · ${selected.fatherJob}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4a5d52]">Ibu &amp; Pekerjaan</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5">
                    {selected.motherName || '-'}
                    {selected.motherJob ? ` · ${selected.motherJob}` : ''}
                  </dd>
                </div>
                {selected.guardianName && (
                  <div>
                    <dt className="text-[#4a5d52]">Wali</dt>
                    <dd className="font-medium text-[#111c16] mt-0.5">{selected.guardianName}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[#4a5d52]">Kontak Utama</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5">
                    <span className="font-mono tabular-nums">{selected.parentPhone}</span>
                    {selected.parentEmail ? ` · ${selected.parentEmail}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4a5d52]">Alamat Domisili</dt>
                  <dd className="font-medium text-[#111c16] mt-0.5 leading-relaxed">
                    {selected.address}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Physical document consent status */}
          <div className="border-t border-[#dde6e1] pt-4 space-y-2 text-xs">
            <p className="font-semibold text-[#111c16]">
              Persetujuan Membawa Berkas Fisik saat Verifikasi di Sekolah
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { label: 'Fotokopi Kartu Keluarga (KK)', ok: selected.agreeCopyFamilyCard },
                { label: 'Fotokopi KTP Orang Tua/Wali', ok: selected.agreeCopyParentId },
                { label: 'Ijazah / Bukti Tanda Tamat Belajar', ok: selected.agreeDiploma },
              ].map((docRow) => (
                <div
                  key={docRow.label}
                  className={`border px-3 py-2 flex items-center gap-2 ${
                    docRow.ok
                      ? 'bg-[#e9f2ed] border-[#b9d4c6] text-[#0f5132]'
                      : 'bg-[#f7faf8] border-[#dde6e1] text-[#4a5d52]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium">{docRow.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Legacy optional Google Drive links (shown only if present) */}
          {(selected.birthCertUrl ||
            selected.familyCardUrl ||
            selected.photoUrl ||
            selected.healthCertUrl) && (
            <div className="border-t border-[#dde6e1] pt-4 space-y-2 text-xs">
              <p className="font-semibold text-[#111c16]">Tautan Berkas Digital Tambahan</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { label: 'Akta Kelahiran', url: selected.birthCertUrl },
                  { label: 'Kartu Keluarga (KK)', url: selected.familyCardUrl },
                  { label: 'Pas Foto 3×4', url: selected.photoUrl },
                  { label: 'Surat Keterangan Sehat', url: selected.healthCertUrl },
                ]
                  .filter((d) => Boolean(d.url && isValidHttpsUrl(d.url)))
                  .map((docItem) => (
                    <a
                      key={docItem.label}
                      href={docItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between border border-[#eef3f0] bg-[#f7faf8] px-3 py-2 text-[#0f5132] font-semibold hover:underline"
                    >
                      <span>{docItem.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
              </div>
            </div>
          )}

          {canManage ? (
            <div className="border-t border-[#dde6e1] pt-4 space-y-3">
              <div>
                <label
                  htmlFor="ppdb-verif-note"
                  className="block text-xs font-semibold text-[#111c16] mb-1"
                >
                  Catatan Verifikasi (ditampilkan di resi publik — jangan tulis NIK/telepon)
                </label>
                <textarea
                  id="ppdb-verif-note"
                  rows={2}
                  maxLength={600}
                  placeholder="Contoh: Berkas fisik KK, KTP Orang Tua, dan Ijazah TK telah diperiksa lengkap."
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#dde6e1] focus:outline-none focus:border-[#0f5132]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStatusUpdate(selected, 'verified')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23] disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verifikasi Pemberkasan
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStatusUpdate(selected, 'accepted')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0f5132] bg-[#e9f2ed] text-[#0f5132] text-xs font-semibold hover:bg-[#d7e8df] disabled:opacity-60"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Terima Murid
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStatusUpdate(selected, 'revision_needed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#e8bdb2] bg-[#fcf0ed] text-[#7a230b] text-xs font-semibold hover:bg-[#f7e1db] disabled:opacity-60"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Minta Perbaikan
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStatusUpdate(selected, 'rejected')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#dcbaba] text-[#7a230b] text-xs font-medium hover:bg-[#f8eeee] disabled:opacity-60"
                >
                  <XCircle className="w-3.5 h-3.5" /> Tolak
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDeleteId(selected.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#e6c4b8] text-[#7a230b] text-xs font-medium hover:bg-[#fdf5f2] ml-auto disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus Data
                </button>
              </div>
              {confirmDeleteId === selected.id && (
                <div className="bg-[#fcf0ed] border border-[#e8bdb2] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-[#7a230b] font-medium">
                    Hapus permanen pendaftaran <strong>{selected.regNumber}</strong> beserta resi publiknya?
                  </span>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-1 bg-white border border-[#dde6e1] text-[#111c16]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleDeleteRegistration(selected)}
                      className="px-3 py-1 bg-[#7a230b] text-white font-semibold disabled:opacity-60"
                    >
                      {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="border-t border-[#dde6e1] pt-3 text-xs text-[#4a5d52]">
              Mode Read-Only: Verifikasi dan perubahan status pendaftar hanya dapat dilakukan oleh
              Admin PPDB.
            </div>
          )}
        </div>
      )}

      {/* Registrations Table */}
      <div className="no-print overflow-x-auto bg-white border border-[#dde6e1]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f0f5f2] border-b border-[#dde6e1]">
              <th className="py-2.5 px-4">No. Pendaftaran</th>
              <th className="py-2.5 px-4">Calon Murid</th>
              <th className="py-2.5 px-4">Orang Tua / Kontak</th>
              <th className="py-2.5 px-4">Berkas Fisik</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef3f0]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 px-4 text-center text-[#4a5d52]">
                  Belum ada data pendaftar PPDB yang cocok dengan filter saat ini.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const consented =
                  item.agreeCopyFamilyCard && item.agreeCopyParentId && item.agreeDiploma;

                return (
                  <tr key={item.id} className={selectedId === item.id ? 'bg-[#f4f9f6]' : ''}>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                      <p className="font-semibold text-[#0f5132] tabular-nums">{item.regNumber}</p>
                      <p className="text-[#4a5d52] mt-0.5">{item.submittedDate}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111c16]">{item.childName}</p>
                      <p className="text-[#4a5d52] mt-0.5">
                        {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · {item.wave}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#111c16]">
                        {item.fatherName || item.motherName || item.parentName}
                      </p>
                      <p className="font-mono text-[11px] text-[#4a5d52] tabular-nums mt-0.5">
                        {item.parentPhone}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={consented ? 'text-[#0f5132] font-semibold' : 'text-[#4a5d52]'}>
                        {consented ? 'Disetujui (3/3)' : 'Menunggu cek'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`font-semibold ${STATUS_TEXT_CLASS[item.status]}`}>
                        {PPDB_STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="px-2.5 py-1 border border-[#0f5132] text-[#0f5132] font-semibold hover:bg-[#f0f5f2]"
                      >
                        {canManage ? 'Periksa' : 'Detail'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewReceipt(buildFallbackReceipt(item))}
                        className="px-2.5 py-1 border border-[#dde6e1] text-[#4a5d52] hover:text-[#111c16]"
                      >
                        Resi PDF
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            openDetail(item);
                            setConfirmDeleteId(item.id);
                          }}
                          className="px-2 py-1 border border-[#e6c4b8] text-[#7a230b] hover:bg-[#fdf5f2]"
                          aria-label={`Hapus ${item.regNumber}`}
                        >
                          <Trash2 className="w-3 h-3 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
