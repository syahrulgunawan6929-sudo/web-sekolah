import { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { PPDB_STATUS_LABELS, type PpdbReceipt, type PpdbStatus } from '../../types/school';
import { formatIndonesianDate } from '../../lib/validation';

interface PpdbReceiptCardProps {
  receipt: PpdbReceipt;
  schoolName?: string;
  schoolAddress?: string;
  showPrintButton?: boolean;
}

const PHYSICAL_DOCS_REQUIRED = [
  'Fotokopi Kartu Keluarga (KK)',
  'Fotokopi KTP Orang Tua / Wali',
  'Ijazah / Bukti Tanda Tamat Belajar dari jenjang sebelumnya',
];

const STATUS_STYLE: Record<
  PpdbStatus,
  {
    color: string;
    bg: string;
    border: string;
    hexText: [number, number, number];
    hexBg: [number, number, number];
    hexBorder: [number, number, number];
    icon: typeof CheckCircle2;
    hint: string;
  }
> = {
  submitted: {
    color: 'text-[#6a4c00]',
    bg: 'bg-[#fdf8e8]',
    border: 'border-[#e6d59d]',
    hexText: [106, 76, 0],
    hexBg: [253, 248, 232],
    hexBorder: [230, 213, 157],
    icon: Clock,
    hint: 'Formulir administrasi online telah diterima sistem. Bawa resi ini bersama berkas fisik saat jadwal verifikasi pemberkasan di sekolah.',
  },
  revision_needed: {
    color: 'text-[#7a230b]',
    bg: 'bg-[#fcf0ed]',
    border: 'border-[#e8bdb2]',
    hexText: [122, 35, 11],
    hexBg: [252, 240, 237],
    hexBorder: [232, 189, 178],
    icon: AlertTriangle,
    hint: 'Terdapat administrasi atau berkas yang perlu dilengkapi/diperbaiki. Periksa catatan panitia di bawah ini.',
  },
  verified: {
    color: 'text-[#0f5132]',
    bg: 'bg-[#e9f2ed]',
    border: 'border-[#b9d4c6]',
    hexText: [15, 81, 50],
    hexBg: [233, 242, 237],
    hexBorder: [185, 212, 198],
    icon: CheckCircle2,
    hint: 'Pemberkasan telah diverifikasi dan dinyatakan lengkap. Simpan atau cetak resi ini sebagai tanda bukti resmi untuk tahap berikutnya.',
  },
  accepted: {
    color: 'text-[#0f5132]',
    bg: 'bg-[#e9f2ed]',
    border: 'border-[#0f5132]',
    hexText: [15, 81, 50],
    hexBg: [233, 242, 237],
    hexBorder: [15, 81, 50],
    icon: ShieldCheck,
    hint: 'Selamat! Calon peserta didik dinyatakan diterima. Bawa resi bercetak ini saat melakukan daftar ulang di sekolah.',
  },
  rejected: {
    color: 'text-[#7a230b]',
    bg: 'bg-[#f8eeee]',
    border: 'border-[#dcbaba]',
    hexText: [122, 35, 11],
    hexBg: [248, 238, 238],
    hexBorder: [220, 186, 186],
    icon: XCircle,
    hint: 'Berdasarkan hasil verifikasi panitia, pendaftaran belum dapat dilanjutkan. Silakan hubungi sekretariat PPDB untuk informasi lebih lanjut.',
  },
};

// Deterministic Code128-style monochrome bar pattern derived from registration number
function buildBarcodeBars(value: string): { bars: Array<{ x: number; width: number }>; totalWidth: number } {
  const safe = value.trim() || 'PPDB';
  const bars: Array<{ x: number; width: number }> = [];
  let x = 8;

  const startPattern = [2, 1, 1, 2, 1, 1];
  startPattern.forEach((w, i) => {
    if (i % 2 === 0) bars.push({ x, width: w });
    x += w;
  });

  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    const seed = (code * 31 + i * 17) & 0xff;
    const modules = [
      1 + ((seed >> 0) & 1),
      1 + ((seed >> 1) & 1),
      1 + ((seed >> 2) & 1),
      1 + ((seed >> 3) & 1),
      1 + ((seed >> 4) & 1),
      1 + ((seed >> 5) & 1),
    ];
    modules.forEach((w, idx) => {
      if (idx % 2 === 0) bars.push({ x, width: w });
      x += w;
    });
  }

  const stopPattern = [2, 1, 1, 2, 2, 1, 2];
  stopPattern.forEach((w, i) => {
    if (i % 2 === 0) bars.push({ x, width: w });
    x += w;
  });

  return { bars, totalWidth: x + 8 };
}

function svgElementToPngDataUrl(svgEl: SVGSVGElement, size = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const serializer = new XMLSerializer();
    const rawSvg = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([rawSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal merender gambar QR Code'));
    };
    img.src = url;
  });
}

export function PpdbReceiptCard({
  receipt,
  schoolName = 'SD AL MARHAMAH',
  schoolAddress = 'Jl. Pendidikan No. 28, Kel. Sukamaju, Kec. Cipayung, Kota Depok, Jawa Barat 16415',
  showPrintButton = true,
}: PpdbReceiptCardProps) {
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [exportError, setExportError] = useState('');

  const style = STATUS_STYLE[receipt.status] || STATUS_STYLE.submitted;
  const StatusIcon = style.icon;
  const isVerifiedStamp = receipt.status === 'verified' || receipt.status === 'accepted';

  const qrValue = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://sdalmarhamah.sch.id';
    return `${origin}/ppdb?cek=${encodeURIComponent(receipt.regNumber)}&kode=${encodeURIComponent(receipt.verificationCode)}`;
  }, [receipt.regNumber, receipt.verificationCode]);

  const { bars, totalWidth: barcodeTotalWidth } = useMemo(
    () => buildBarcodeBars(receipt.regNumber),
    [receipt.regNumber],
  );

  const handleDownloadPdf = async () => {
    setExportError('');
    setDownloadingPdf(true);
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = 210;
      const margin = 14;
      const innerW = pageW - margin * 2;
      let y = 16;

      // Outer border frame
      pdf.setDrawColor(15, 81, 50);
      pdf.setLineWidth(0.7);
      pdf.rect(margin, margin, innerW, 210);

      // Emerald header strip
      pdf.setFillColor(15, 81, 50);
      pdf.rect(margin, margin, innerW, 24, 'F');

      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text('TANDA BUKTI PENDAFTARAN & VERIFIKASI PPDB', margin + 6, y + 6);
      pdf.setFontSize(15);
      pdf.text(schoolName, margin + 6, y + 13.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      const addrLines = pdf.splitTextToSize(schoolAddress, 108);
      pdf.text(addrLines[0] || schoolAddress, margin + 6, y + 18.5);

      // Right side reg number in header
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(8);
      pdf.text(`TA ${receipt.academicYear}`, pageW - margin - 6, y + 6.5, { align: 'right' });
      pdf.setFontSize(10.5);
      pdf.text(receipt.regNumber, pageW - margin - 6, y + 13, { align: 'right' });
      pdf.setFontSize(7.5);
      pdf.setFont('courier', 'normal');
      pdf.text(`KODE: ${receipt.verificationCode}`, pageW - margin - 6, y + 18.5, { align: 'right' });

      y = margin + 30;

      // Status banner
      pdf.setFillColor(...style.hexBg);
      pdf.setDrawColor(...style.hexBorder);
      pdf.setLineWidth(0.35);
      pdf.rect(margin + 6, y, innerW - 12, 18, 'FD');

      pdf.setTextColor(...style.hexText);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.text(`Status: ${PPDB_STATUS_LABELS[receipt.status]}`, margin + 10, y + 6.5);
      pdf.setTextColor(43, 60, 51);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.8);
      const hintLines = pdf.splitTextToSize(style.hint, innerW - 22);
      pdf.text(hintLines, margin + 10, y + 11.5);

      y += 25;

      // Left data column + Right QR Code column
      const colLeftW = innerW - 60;
      const qrBoxX = margin + innerW - 50;

      const fields: Array<[string, string]> = [
        ['NAMA CALON MURID', receipt.childName],
        ['JENIS KELAMIN', receipt.gender === 'L' ? 'Laki-laki' : 'Perempuan'],
        ['GELOMBANG PENDAFTARAN', receipt.wave],
        ['TANGGAL DAFTAR ONLINE', formatIndonesianDate(receipt.submittedDate)],
        [
          'PERSETUJUAN BERKAS FISIK',
          receipt.physicalDocsAgreed !== false
            ? 'Disetujui (KK, KTP Ortu/Wali, Ijazah)'
            : 'Belum Tercatat',
        ],
        [
          'TANGGAL VERIFIKASI',
          receipt.verifiedAt ? formatIndonesianDate(receipt.verifiedAt) : 'Belum diverifikasi',
        ],
      ];

      let fy = y;
      fields.forEach(([label, val]) => {
        pdf.setTextColor(74, 93, 82);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7);
        pdf.text(label, margin + 6, fy);
        pdf.setTextColor(17, 28, 22);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.5);
        const valLines = pdf.splitTextToSize(val, colLeftW - 8);
        pdf.text(valLines, margin + 6, fy + 4.8);
        pdf.setDrawColor(230, 237, 233);
        pdf.setLineWidth(0.2);
        pdf.line(margin + 6, fy + 7.2, margin + colLeftW, fy + 7.2);
        fy += 12.2;
      });

      // QR Code box on the right
      pdf.setFillColor(247, 250, 248);
      pdf.setDrawColor(221, 230, 225);
      pdf.rect(qrBoxX, y - 1, 44, 58, 'FD');

      const svgEl = qrContainerRef.current?.querySelector('svg');
      if (svgEl) {
        const pngData = await svgElementToPngDataUrl(svgEl, 512);
        pdf.addImage(pngData, 'PNG', qrBoxX + 4, y + 3, 36, 36);
      }
      pdf.setTextColor(15, 81, 50);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.text('PINDAI UNTUK VALIDASI', qrBoxX + 22, y + 44, { align: 'center' });
      pdf.setTextColor(74, 93, 82);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.2);
      const qrNote = pdf.splitTextToSize(
        'Arahkan kamera ponsel ke QR Code untuk melihat status resmi.',
        38,
      );
      pdf.text(qrNote, qrBoxX + 22, y + 48.5, { align: 'center' });

      y = Math.max(fy + 2, y + 62);

      // Verifier note if present
      if (receipt.verifiedBy || receipt.verificationNote) {
        pdf.setFillColor(247, 250, 248);
        pdf.setDrawColor(221, 230, 225);
        const noteLines = receipt.verificationNote
          ? pdf.splitTextToSize(`Catatan Panitia: ${receipt.verificationNote}`, innerW - 20)
          : [];
        const boxH = 10 + noteLines.length * 4;
        pdf.rect(margin + 6, y, innerW - 12, boxH, 'FD');
        pdf.setTextColor(17, 28, 22);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.text(`Verifikator: ${receipt.verifiedBy || 'Panitia PPDB'}`, margin + 10, y + 5.5);
        if (noteLines.length > 0) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.5);
          pdf.text(noteLines, margin + 10, y + 10);
        }
        y += boxH + 5;
      }

      // Physical documents checklist box
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(185, 212, 198);
      pdf.rect(margin + 6, y, innerW - 12, 24, 'FD');
      pdf.setTextColor(15, 81, 50);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.text('BERKAS FISIK YANG WAJIB DIBAWA SAAT VERIFIKASI / DAFTAR ULANG:', margin + 10, y + 5.5);
      pdf.setTextColor(17, 28, 22);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      PHYSICAL_DOCS_REQUIRED.forEach((docLabel, idx) => {
        pdf.text(`[  ] ${docLabel}`, margin + 10, y + 10.5 + idx * 4.5);
      });
      y += 30;

      // Verified stamp block
      if (isVerifiedStamp) {
        pdf.setDrawColor(15, 81, 50);
        pdf.setLineWidth(0.6);
        pdf.rect(margin + 6, y, 82, 18);
        pdf.setTextColor(15, 81, 50);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.8);
        pdf.text(`${schoolName} · PANITIA PPDB`, margin + 10, y + 5);
        pdf.setFontSize(10.5);
        pdf.text(
          receipt.status === 'accepted'
            ? 'TERVERIFIKASI & DITERIMA'
            : 'TERVERIFIKASI PEMBERKASAN',
          margin + 10,
          y + 11,
        );
        if (receipt.verifiedAt) {
          pdf.setFont('courier', 'normal');
          pdf.setFontSize(6.5);
          pdf.text(
            `DISAHKAN ${formatIndonesianDate(receipt.verifiedAt).toUpperCase()}`,
            margin + 10,
            y + 15.5,
          );
        }
        y += 23;
      }

      // Dashed divider above barcode footer
      const barcodeSectionY = margin + 178;
      pdf.setDrawColor(185, 212, 198);
      pdf.setLineWidth(0.3);
      pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.line(margin + 6, barcodeSectionY, pageW - margin - 6, barcodeSectionY);
      pdf.setLineDashPattern([], 0);

      // True vector monochrome barcode bars
      const targetBarcodeW = 78;
      const scaleX = targetBarcodeW / barcodeTotalWidth;
      const barcodeOriginX = margin + 6;
      const barcodeOriginY = barcodeSectionY + 4;
      const barcodeHeight = 14;

      pdf.setFillColor(17, 28, 22);
      bars.forEach((bar) => {
        pdf.rect(
          barcodeOriginX + bar.x * scaleX,
          barcodeOriginY,
          Math.max(0.25, bar.width * scaleX),
          barcodeHeight,
          'F',
        );
      });
      pdf.setTextColor(17, 28, 22);
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(8.5);
      pdf.text(receipt.regNumber, barcodeOriginX + 3, barcodeOriginY + barcodeHeight + 4.5);

      // Privacy footer note
      pdf.setTextColor(74, 93, 82);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.6);
      const privLines = pdf.splitTextToSize(
        `Resi ini diterbitkan secara elektronik oleh ${schoolName}. Demi melindungi privasi keluarga, resi publik tidak memuat NIK, NISN, nama/pekerjaan orang tua, nomor telepon, email, maupun alamat rumah.`,
        innerW - 98,
      );
      pdf.text(privLines, pageW - margin - 6, barcodeOriginY + 5, { align: 'right' });

      pdf.save(`Resi-PPDB-${receipt.regNumber}.pdf`);
    } catch {
      setExportError(
        'Gagal membuat file PDF langsung. Anda tetap dapat menggunakan tombol Cetak Resi lalu memilih "Simpan sebagai PDF".',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="ppdb-print-area bg-white border-2 border-[#0f5132] p-5 sm:p-8 text-[#111c16] shadow-xs">
        {/* Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#dde6e1]">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 bg-[#0f5132] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0f5132]">
                Tanda Bukti Pendaftaran &amp; Verifikasi PPDB
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#111c16] leading-tight mt-0.5">
                {schoolName}
              </h3>
              <p className="text-xs text-[#4a5d52] mt-1 max-w-md leading-relaxed">
                {schoolAddress}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
              Tahun Ajaran {receipt.academicYear}
            </p>
            <p className="font-mono text-sm sm:text-base font-semibold text-[#0f5132] tabular-nums mt-0.5">
              {receipt.regNumber}
            </p>
            <p className="font-mono text-[11px] text-[#4a5d52] tabular-nums mt-0.5">
              Kode Validasi: <strong className="text-[#111c16]">{receipt.verificationCode}</strong>
            </p>
          </div>
        </div>

        {/* Status Banner */}
        <div className={`mt-5 border ${style.border} ${style.bg} p-4 flex items-start gap-3`}>
          <StatusIcon className={`w-5 h-5 shrink-0 mt-0.5 ${style.color}`} />
          <div className="space-y-1">
            <p className={`text-sm font-semibold ${style.color}`}>
              Status: {PPDB_STATUS_LABELS[receipt.status]}
            </p>
            <p className="text-xs text-[#2b3c33] leading-relaxed">{style.hint}</p>
          </div>
        </div>

        {/* Main Content Grid: Applicant Non-PII Summary + QR Code */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-8 space-y-5">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Nama Calon Murid
                </dt>
                <dd className="font-serif text-base font-semibold text-[#111c16] mt-0.5">
                  {receipt.childName}
                </dd>
              </div>
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Jenis Kelamin
                </dt>
                <dd className="font-medium text-[#111c16] mt-0.5">
                  {receipt.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                </dd>
              </div>
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Gelombang Pendaftaran
                </dt>
                <dd className="font-medium text-[#111c16] mt-0.5">{receipt.wave}</dd>
              </div>
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Tanggal Daftar Online
                </dt>
                <dd className="font-mono text-xs sm:text-sm text-[#111c16] tabular-nums mt-0.5">
                  {formatIndonesianDate(receipt.submittedDate)}
                </dd>
              </div>
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Persetujuan Berkas Fisik
                </dt>
                <dd className="font-medium text-[#111c16] mt-0.5">
                  {receipt.physicalDocsAgreed !== false
                    ? 'Disetujui saat daftar online'
                    : 'Menunggu konfirmasi'}
                </dd>
              </div>
              <div className="border-b border-[#eef3f0] pb-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#4a5d52]">
                  Tanggal Verifikasi
                </dt>
                <dd className="font-mono text-xs sm:text-sm text-[#111c16] tabular-nums mt-0.5">
                  {receipt.verifiedAt ? formatIndonesianDate(receipt.verifiedAt) : 'Belum diverifikasi'}
                </dd>
              </div>
            </dl>

            {/* Physical docs checklist */}
            <div className="border border-[#c9dcd2] bg-[#f7faf8] p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0f5132] flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5" />
                Berkas Fisik yang Wajib Dibawa ke Sekolah
              </p>
              <ul className="space-y-1 text-xs text-[#111c16]">
                {PHYSICAL_DOCS_REQUIRED.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="inline-block w-3 h-3 border border-[#0f5132] mt-0.5 shrink-0 bg-white" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {(receipt.verifiedBy || receipt.verificationNote) && (
              <div className="bg-[#f7faf8] border border-[#dde6e1] p-4 space-y-1.5">
                {receipt.verifiedBy && (
                  <p className="text-xs text-[#4a5d52]">
                    Verifikator:{' '}
                    <strong className="text-[#111c16]">{receipt.verifiedBy}</strong>
                  </p>
                )}
                {receipt.verificationNote && (
                  <p className="text-xs text-[#111c16] leading-relaxed">
                    <span className="text-[#4a5d52]">Catatan Panitia: </span>
                    {receipt.verificationNote}
                  </p>
                )}
              </div>
            )}

            {/* Official Stamp Block */}
            {isVerifiedStamp && (
              <div className="inline-flex flex-col border-2 border-[#0f5132] px-4 py-2.5 text-[#0f5132]">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
                  {schoolName} · Panitia PPDB
                </span>
                <span className="font-serif text-base font-bold tracking-wide mt-0.5">
                  {receipt.status === 'accepted'
                    ? 'TERVERIFIKASI & DITERIMA'
                    : 'TERVERIFIKASI PEMBERKASAN'}
                </span>
                {receipt.verifiedAt && (
                  <span className="font-mono text-[10px] tabular-nums mt-0.5">
                    DISAHKAN {formatIndonesianDate(receipt.verifiedAt).toUpperCase()}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* QR Code Panel */}
          <div className="md:col-span-4 flex flex-col items-center justify-center bg-[#f7faf8] border border-[#dde6e1] p-4 text-center">
            <div ref={qrContainerRef} className="bg-white p-2.5 border border-[#dde6e1]">
              <QRCodeSVG
                value={qrValue}
                size={148}
                level="M"
                fgColor="#0f5132"
                bgColor="#ffffff"
                title={`QR Verifikasi PPDB ${receipt.regNumber}`}
              />
            </div>
            <p className="text-[11px] font-semibold text-[#0f5132] mt-3 uppercase tracking-wider">
              Pindai untuk Validasi
            </p>
            <p className="text-[11px] text-[#4a5d52] mt-1 leading-snug">
              Arahkan kamera ponsel ke QR Code untuk membuka status verifikasi resmi secara langsung.
            </p>
          </div>
        </div>

        {/* Barcode Footer Strip */}
        <div className="mt-6 pt-5 border-t border-dashed border-[#c9dcd2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col items-start">
            <svg
              role="img"
              aria-label={`Barcode nomor pendaftaran ${receipt.regNumber}`}
              viewBox={`0 0 ${barcodeTotalWidth} 44`}
              className="h-12 w-auto max-w-full"
              preserveAspectRatio="xMinYMid meet"
            >
              <rect x="0" y="0" width={barcodeTotalWidth} height="44" fill="#ffffff" />
              {bars.map((bar, idx) => (
                <rect
                  key={`${bar.x}-${idx}`}
                  x={bar.x}
                  y="2"
                  width={bar.width}
                  height="38"
                  fill="#111c16"
                />
              ))}
            </svg>
            <span className="font-mono text-xs tracking-[0.18em] text-[#111c16] tabular-nums mt-1">
              {receipt.regNumber}
            </span>
          </div>

          <p className="text-[11px] text-[#4a5d52] max-w-xs sm:text-right leading-relaxed">
            Resi ini diterbitkan secara elektronik oleh sistem PPDB {schoolName}. Demi mencegah
            kebocoran data, resi publik tidak memuat NIK, NISN, nama/pekerjaan orang tua, nomor
            telepon, email, maupun alamat rumah.
          </p>
        </div>
      </div>

      {exportError && (
        <div className="no-print bg-[#fcf0ed] border border-[#e8bdb2] p-3 text-xs text-[#7a230b]">
          {exportError}
        </div>
      )}

      {showPrintButton && (
        <div className="no-print flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f5132] text-white text-sm font-semibold hover:bg-[#0a3a23] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0f5132] focus:ring-offset-2"
          >
            <Download className="w-4 h-4" />
            {downloadingPdf ? 'Menyiapkan PDF...' : 'Simpan PDF (Barcode & QR)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#0f5132] bg-white text-[#0f5132] text-sm font-semibold hover:bg-[#f0f5f2] focus:outline-none focus:ring-2 focus:ring-[#0f5132] focus:ring-offset-2"
          >
            <Printer className="w-4 h-4" />
            Cetak Resi
          </button>
        </div>
      )}
    </div>
  );
}
