import ExcelJS from 'exceljs';
import { formatIndonesianDate } from './validation';
import { PPDB_STATUS_LABELS, type PpdbRegistration, type PpdbStatus } from '../types/school';

export interface PpdbExcelExportOptions {
  schoolName?: string;
  schoolAddress?: string;
  filterLabel?: string;
  exportedBy?: string;
}

const STATUS_FILL_MAP: Record<PpdbStatus, { bg: string; fg: string }> = {
  submitted: { bg: 'FFFDF8E8', fg: 'FF6A4C00' },
  revision_needed: { bg: 'FFFCF0ED', fg: 'FF7A230B' },
  verified: { bg: 'FFE9F2ED', fg: 'FF0F5132' },
  accepted: { bg: 'FFD1E7DD', fg: 'FF0A3622' },
  rejected: { bg: 'FFF8EEEE', fg: 'FF7A230B' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD8D1' } },
  left: { style: 'thin', color: { argb: 'FFCBD8D1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD8D1' } },
  right: { style: 'thin', color: { argb: 'FFCBD8D1' } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF0A3A23' } },
  left: { style: 'thin', color: { argb: 'FF2E6F4E' } },
  bottom: { style: 'medium', color: { argb: 'FF0A3A23' } },
  right: { style: 'thin', color: { argb: 'FF2E6F4E' } },
};

function sanitizeCellText(val?: string | null): string {
  const s = (val ?? '').toString().trim();
  if (!s) return '-';
  // Keep valid international phone formats like +62 812-xxxx intact while neutralizing formulas
  if (/^[=+\-@\t\r]/.test(s) && !/^\+[0-9\s\-()]{6,28}$/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function escapeExcelFormulaText(val: string): string {
  const cleaned = val.replace(/[\r\n\t]/g, ' ').replace(/"/g, '""');
  return /^[=+\-@]/.test(cleaned) ? `'${cleaned}` : cleaned;
}

function yesNo(flag?: boolean): string {
  return flag ? 'Ya' : 'Belum';
}

function formatDateSafe(val?: string): string {
  if (!val) return '-';
  const formatted = formatIndonesianDate(val);
  return formatted || val;
}

function safeSlug(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'SD-AL-MARHAMAH';
}

function computeRowHeight(rowTexts: Array<{ text: string; width: number }>): number {
  let maxLines = 1;
  for (const item of rowTexts) {
    if (!item.text || item.text === '-') continue;
    const explicitLines = item.text.split(/\r?\n/);
    let totalLines = 0;
    const charsPerLine = Math.max(10, Math.floor(item.width * 1.1));
    for (const line of explicitLines) {
      totalLines += Math.max(1, Math.ceil(line.length / charsPerLine));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  }
  return Math.min(96, Math.max(22, maxLines * 14.5 + 8));
}

export async function exportPpdbToExcel(
  registrations: PpdbRegistration[],
  options: PpdbExcelExportOptions = {},
): Promise<{ filename: string; count: number }> {
  const schoolName = (options.schoolName || 'SD AL MARHAMAH').trim();
  const schoolAddress = (
    options.schoolAddress ||
    'Jl. Pendidikan No. 28, Kel. Sukamaju, Kec. Cipayung, Kota Depok, Jawa Barat 16415'
  ).trim();
  const filterLabel = options.filterLabel || 'Semua Status';
  const exportedBy = options.exportedBy || 'Panitia PPDB';
  const now = new Date();
  const exportTimestamp = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  const dateStamp = now.toISOString().slice(0, 10);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = schoolName;
  workbook.created = now;
  workbook.modified = now;
  workbook.company = schoolName;

  // ═══════════════════════════════════════════════════════════════════════════
  // SHEET 1: REKAP PENDAFTAR PPDB (32 COMPLETE COLUMNS)
  // ═══════════════════════════════════════════════════════════════════════════
  const ws = workbook.addWorksheet('Rekap Pendaftar PPDB', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  const columns: Array<{ header: string; width: number; align?: 'left' | 'center' | 'right'; isText?: boolean }> = [
    // IDENTITAS PENDAFTARAN (A–G: 7 cols)
    { header: 'No.', width: 6, align: 'center' },
    { header: 'Nomor Pendaftaran', width: 23, align: 'center', isText: true },
    { header: 'Kode Validasi', width: 17, align: 'center', isText: true },
    { header: 'Tahun Ajaran', width: 14, align: 'center', isText: true },
    { header: 'Gelombang', width: 15, align: 'center' },
    { header: 'Tanggal Daftar', width: 18, align: 'center' },
    { header: 'Status Pendaftaran', width: 28, align: 'center' },
    // DATA ADMINISTRASI CALON MURID (H–P: 9 cols)
    { header: 'Nama Lengkap Calon Murid', width: 28, align: 'left' },
    { header: 'Jenis Kelamin', width: 14, align: 'center' },
    { header: 'Tempat Lahir', width: 17, align: 'left' },
    { header: 'Tanggal Lahir', width: 18, align: 'center' },
    { header: 'NIK Calon Murid', width: 21, align: 'center', isText: true },
    { header: 'NISN', width: 15, align: 'center', isText: true },
    { header: 'Agama', width: 12, align: 'center' },
    { header: 'Anak ke- / Bersaudara', width: 19, align: 'center', isText: true },
    { header: 'Asal TK / PAUD / Sekolah', width: 26, align: 'left' },
    // DATA ADMINISTRASI ORANG TUA / WALI (Q–Y: 9 cols)
    { header: 'Nama Ayah', width: 24, align: 'left' },
    { header: 'Pekerjaan Ayah', width: 20, align: 'left' },
    { header: 'Nama Ibu', width: 24, align: 'left' },
    { header: 'Pekerjaan Ibu', width: 20, align: 'left' },
    { header: 'Nama Wali', width: 22, align: 'left' },
    { header: 'Kontak Utama (Ortu/Wali)', width: 24, align: 'left' },
    { header: 'No. HP / WhatsApp', width: 18, align: 'center', isText: true },
    { header: 'Email Orang Tua', width: 26, align: 'left' },
    { header: 'Alamat Domisili Lengkap', width: 38, align: 'left' },
    // BERKAS FISIK & VERIFIKASI PANITIA (Z–AF: 7 cols)
    { header: 'Setuju Fotokopi KK', width: 15, align: 'center' },
    { header: 'Setuju Fotokopi KTP', width: 15, align: 'center' },
    { header: 'Setuju Ijazah / SKL', width: 15, align: 'center' },
    { header: 'Setuju Kebenaran Data', width: 16, align: 'center' },
    { header: 'Tanggal Verifikasi', width: 18, align: 'center' },
    { header: 'Diverifikasi Oleh', width: 24, align: 'left' },
    { header: 'Catatan Verifikasi', width: 34, align: 'left' },
  ];

  const totalCols = columns.length; // 32 (A..AF)
  columns.forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width;
  });

  // Row 1: Title Banner
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `REKAPITULASI DATA PENDAFTAR PPDB ONLINE — ${schoolName.toUpperCase()}`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5132' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  // Row 2: Subtitle / Metadata
  ws.mergeCells(2, 1, 2, totalCols);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${schoolAddress}   |   Filter: ${filterLabel}   |   Total Data: ${registrations.length} Pendaftar   |   Diekspor: ${exportTimestamp} WIB   |   Oleh: ${exportedBy}`;
  subCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF1E3A2F' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9F2ED' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.border = { bottom: { style: 'thin', color: { argb: 'FFB9D4C6' } } };
  ws.getRow(2).height = 20;

  // Row 3: Section Group Headers
  const groups = [
    { label: 'IDENTITAS PENDAFTARAN', start: 1, end: 7, bg: 'FF166534' },
    { label: 'DATA ADMINISTRASI CALON MURID', start: 8, end: 16, bg: 'FF0F5132' },
    { label: 'DATA ADMINISTRASI ORANG TUA / WALI', start: 17, end: 25, bg: 'FF14532D' },
    { label: 'PERSETUJUAN BERKAS FISIK & VERIFIKASI PANITIA', start: 26, end: 32, bg: 'FF1E3A2F' },
  ];
  groups.forEach((grp) => {
    ws.mergeCells(3, grp.start, 3, grp.end);
    const cell = ws.getCell(3, grp.start);
    cell.value = grp.label;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: grp.bg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    for (let c = grp.start; c <= grp.end; c++) {
      ws.getCell(3, c).border = HEADER_BORDER;
    }
  });
  ws.getRow(3).height = 22;

  // Row 4: Exact Column Headers
  const headerRow = ws.getRow(4);
  headerRow.height = 30;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF111C16' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7E8DF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0F5132' } },
      left: { style: 'thin', color: { argb: 'FFB9D4C6' } },
      bottom: { style: 'medium', color: { argb: 'FF0F5132' } },
      right: { style: 'thin', color: { argb: 'FFB9D4C6' } },
    };
  });

  // Sort rows newest date first, then regNumber
  const sorted = [...registrations].sort((a, b) => {
    const dateCmp = (b.submittedDate || '').localeCompare(a.submittedDate || '');
    if (dateCmp !== 0) return dateCmp;
    return a.regNumber.localeCompare(b.regNumber);
  });

  const dataStartRow = 5;
  sorted.forEach((item, idx) => {
    const rIdx = dataStartRow + idx;
    const row = ws.getRow(rIdx);
    const isZebra = idx % 2 === 1;
    const rowBg = isZebra ? 'FFF7FAF8' : 'FFFFFFFF';

    const values: Array<string | number> = [
      idx + 1,
      sanitizeCellText(item.regNumber),
      sanitizeCellText(item.verificationCode),
      sanitizeCellText(item.academicYear),
      sanitizeCellText(item.wave),
      formatDateSafe(item.submittedDate),
      PPDB_STATUS_LABELS[item.status] || item.status,
      sanitizeCellText(item.childName),
      item.gender === 'L' ? 'Laki-laki' : 'Perempuan',
      sanitizeCellText(item.birthPlace),
      formatDateSafe(item.birthDate),
      sanitizeCellText(item.nik),
      sanitizeCellText(item.nisn),
      sanitizeCellText(item.religion),
      sanitizeCellText(item.childOrder),
      sanitizeCellText(item.schoolOrigin),
      sanitizeCellText(item.fatherName),
      sanitizeCellText(item.fatherJob),
      sanitizeCellText(item.motherName),
      sanitizeCellText(item.motherJob),
      sanitizeCellText(item.guardianName),
      sanitizeCellText(item.parentName),
      sanitizeCellText(item.parentPhone),
      sanitizeCellText(item.parentEmail),
      sanitizeCellText(item.address),
      yesNo(item.agreeCopyFamilyCard),
      yesNo(item.agreeCopyParentId),
      yesNo(item.agreeDiploma),
      yesNo(item.agreeDataTruth),
      item.verifiedAt ? formatDateSafe(item.verifiedAt) : '-',
      sanitizeCellText(item.verifiedBy),
      sanitizeCellText(item.verificationNote),
    ];

    values.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const colMeta = columns[cIdx];
      cell.value = val;
      cell.font = {
        name: colMeta.isText ? 'Consolas' : 'Calibri',
        size: colMeta.isText ? 9 : 9.5,
        color: { argb: 'FF111C16' },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      cell.border = THIN_BORDER;
      cell.alignment = {
        vertical: 'middle',
        horizontal: colMeta.align || 'left',
        wrapText: true,
      };
      if (colMeta.isText) {
        cell.numFmt = '@';
      }
      if (cIdx === 0) {
        cell.numFmt = '0';
      }
    });

    // Status cell visual highlight (col 7 = G)
    const statusStyle = STATUS_FILL_MAP[item.status] || STATUS_FILL_MAP.submitted;
    const statusCell = row.getCell(7);
    statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusStyle.bg } };
    statusCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: statusStyle.fg } };

    // Highlight 'Ya' consent cells subtly (cols 26..29)
    for (let c = 26; c <= 29; c++) {
      const consentCell = row.getCell(c);
      if (consentCell.value === 'Ya') {
        consentCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF0F5132' } };
      } else {
        consentCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF7A230B' } };
      }
    }

    row.height = computeRowHeight([
      { text: String(values[7]), width: columns[7].width },
      { text: String(values[15]), width: columns[15].width },
      { text: String(values[24]), width: columns[24].width },
      { text: String(values[31]), width: columns[31].width },
    ]);
  });

  const dataEndRow = Math.max(dataStartRow, dataStartRow + sorted.length - 1);

  // Summary Footer Row (if at least 1 row)
  if (sorted.length > 0) {
    const sumRowIdx = dataEndRow + 1;
    const sumRow = ws.getRow(sumRowIdx);
    sumRow.height = 24;
    ws.mergeCells(sumRowIdx, 1, sumRowIdx, 6);
    const totalLabel = ws.getCell(sumRowIdx, 1);
    totalLabel.value = 'TOTAL PENDAFTAR & KELENGKAPAN PERSETUJUAN BERKAS';
    totalLabel.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F5132' } };
    totalLabel.alignment = { vertical: 'middle', horizontal: 'right' };

    for (let c = 1; c <= totalCols; c++) {
      const cell = sumRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9F2ED' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF0F5132' } },
        bottom: { style: 'double', color: { argb: 'FF0F5132' } },
        left: { style: 'thin', color: { argb: 'FFB9D4C6' } },
        right: { style: 'thin', color: { argb: 'FFB9D4C6' } },
      };
    }

    const countCell = sumRow.getCell(7);
    countCell.value = { formula: `COUNTA(B${dataStartRow}:B${dataEndRow})` };
    countCell.numFmt = '0" Pendaftar"';
    countCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F5132' } };
    countCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // Counts for consent columns Z..AC (26..29)
    const consentColLetters = ['Z', 'AA', 'AB', 'AC'];
    consentColLetters.forEach((letter, i) => {
      const cell = sumRow.getCell(26 + i);
      cell.value = { formula: `COUNTIF(${letter}${dataStartRow}:${letter}${dataEndRow},"Ya")` };
      cell.numFmt = '0" Ya"';
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF0F5132' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
  } else {
    ws.mergeCells(dataStartRow, 1, dataStartRow, totalCols);
    const emptyCell = ws.getCell(dataStartRow, 1);
    emptyCell.value = 'Belum ada data pendaftar PPDB pada filter yang dipilih.';
    emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF4A5D52' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(dataStartRow).height = 28;
  }

  // Enable AutoFilter on Row 4 headers
  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: totalCols },
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // SHEET 2: RINGKASAN STATISTIK PPDB
  // ═══════════════════════════════════════════════════════════════════════════
  const wsSum = workbook.addWorksheet('Ringkasan Statistik', {
    pageSetup: {
      orientation: 'portrait',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  wsSum.getColumn(1).width = 4;
  wsSum.getColumn(2).width = 36;
  wsSum.getColumn(3).width = 16;
  wsSum.getColumn(4).width = 16;
  wsSum.getColumn(5).width = 4;

  wsSum.mergeCells('B2:D2');
  const sTitle = wsSum.getCell('B2');
  sTitle.value = `RINGKASAN STATISTIK PPDB — ${schoolName.toUpperCase()}`;
  sTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  sTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5132' } };
  sTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsSum.getRow(2).height = 28;

  wsSum.mergeCells('B3:D3');
  const sMeta = wsSum.getCell('B3');
  sMeta.value = `Filter: ${filterLabel}  |  Diekspor: ${exportTimestamp} WIB  |  Total: ${sorted.length} Data`;
  sMeta.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF1E3A2F' } };
  sMeta.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9F2ED' } };
  sMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsSum.getRow(3).height = 20;

  let curRow = 5;
  const totalRef = sorted.length > 0 ? sorted.length : 1;

  const renderSection = (
    title: string,
    rows: Array<{ label: string; count: number; formula?: string }>,
    includeTotal = true,
  ) => {
    wsSum.mergeCells(curRow, 2, curRow, 4);
    const secHead = wsSum.getCell(curRow, 2);
    secHead.value = title;
    secHead.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F5132' } };
    secHead.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7E8DF' } };
    secHead.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let c = 2; c <= 4; c++) wsSum.getCell(curRow, c).border = THIN_BORDER;
    wsSum.getRow(curRow).height = 22;
    curRow++;

    // Column subheaders
    ['Kategori', 'Jumlah', 'Persentase'].forEach((h, i) => {
      const cell = wsSum.getCell(curRow, 2 + i);
      cell.value = h;
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF111C16' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F5F2' } };
      cell.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'center', indent: i === 0 ? 1 : 0 };
      cell.border = THIN_BORDER;
    });
    wsSum.getRow(curRow).height = 20;
    curRow++;

    const startR = curRow;
    rows.forEach((r, idx) => {
      const labelCell = wsSum.getCell(curRow, 2);
      const countCell = wsSum.getCell(curRow, 3);
      const pctCell = wsSum.getCell(curRow, 4);
      const bg = idx % 2 === 1 ? 'FFF7FAF8' : 'FFFFFFFF';

      labelCell.value = r.label;
      labelCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF111C16' } };
      labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

      countCell.value = sorted.length > 0 && r.formula ? { formula: r.formula } : r.count;
      countCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF111C16' } };
      countCell.numFmt = '0';
      countCell.alignment = { vertical: 'middle', horizontal: 'center' };

      pctCell.value =
        sorted.length > 0
          ? { formula: `IFERROR(C${curRow}/${totalRef},0)` }
          : 0;
      pctCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF4A5D52' } };
      pctCell.numFmt = '0.0%';
      pctCell.alignment = { vertical: 'middle', horizontal: 'center' };

      [labelCell, countCell, pctCell].forEach((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        c.border = THIN_BORDER;
      });
      wsSum.getRow(curRow).height = 20;
      curRow++;
    });

    if (includeTotal) {
      const endR = curRow - 1;
      const tLabel = wsSum.getCell(curRow, 2);
      const tCount = wsSum.getCell(curRow, 3);
      const tPct = wsSum.getCell(curRow, 4);
      tLabel.value = 'Total';
      tCount.value = sorted.length > 0 ? { formula: `SUM(C${startR}:C${endR})` } : 0;
      tPct.value = sorted.length > 0 ? { formula: `SUM(D${startR}:D${endR})` } : 0;
      tCount.numFmt = '0';
      tPct.numFmt = '0.0%';
      [tLabel, tCount, tPct].forEach((c, i) => {
        c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F5132' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9F2ED' } };
        c.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'center', indent: i === 0 ? 1 : 0 };
        c.border = THIN_BORDER;
      });
      wsSum.getRow(curRow).height = 21;
      curRow++;
    }
    curRow++;
  };

  // Status breakdown
  const statusOrder: PpdbStatus[] = ['submitted', 'revision_needed', 'verified', 'accepted', 'rejected'];
  renderSection(
    '1. REKAP BERDASARKAN STATUS PENDAFTARAN',
    statusOrder.map((st) => ({
      label: PPDB_STATUS_LABELS[st],
      count: sorted.filter((r) => r.status === st).length,
      formula: `COUNTIF('Rekap Pendaftar PPDB'!$G$${dataStartRow}:$G$${dataEndRow},"${PPDB_STATUS_LABELS[st]}")`,
    })),
  );

  // Gender breakdown
  renderSection('2. REKAP BERDASARKAN JENIS KELAMIN', [
    {
      label: 'Laki-laki',
      count: sorted.filter((r) => r.gender === 'L').length,
      formula: `COUNTIF('Rekap Pendaftar PPDB'!$I$${dataStartRow}:$I$${dataEndRow},"Laki-laki")`,
    },
    {
      label: 'Perempuan',
      count: sorted.filter((r) => r.gender === 'P').length,
      formula: `COUNTIF('Rekap Pendaftar PPDB'!$I$${dataStartRow}:$I$${dataEndRow},"Perempuan")`,
    },
  ]);

  // Wave breakdown
  const waveNames = Array.from(new Set(sorted.map((r) => r.wave || 'Gelombang 1'))).sort();
  if (waveNames.length === 0) waveNames.push('Gelombang 1');
  renderSection(
    '3. REKAP BERDASARKAN GELOMBANG',
    waveNames.map((w) => ({
      label: sanitizeCellText(w),
      count: sorted.filter((r) => (r.wave || 'Gelombang 1') === w).length,
      formula: `COUNTIF('Rekap Pendaftar PPDB'!$E$${dataStartRow}:$E$${dataEndRow},"${escapeExcelFormulaText(w)}")`,
    })),
  );

  // Physical doc agreement breakdown
  renderSection(
    '4. REKAP PERSETUJUAN BERKAS FISIK WAJIB',
    [
      {
        label: 'Setuju membawa Fotokopi KK',
        count: sorted.filter((r) => r.agreeCopyFamilyCard).length,
        formula: `COUNTIF('Rekap Pendaftar PPDB'!$Z$${dataStartRow}:$Z$${dataEndRow},"Ya")`,
      },
      {
        label: 'Setuju membawa Fotokopi KTP Ortu/Wali',
        count: sorted.filter((r) => r.agreeCopyParentId).length,
        formula: `COUNTIF('Rekap Pendaftar PPDB'!$AA$${dataStartRow}:$AA$${dataEndRow},"Ya")`,
      },
      {
        label: 'Setuju membawa Ijazah / SKL',
        count: sorted.filter((r) => r.agreeDiploma).length,
        formula: `COUNTIF('Rekap Pendaftar PPDB'!$AB$${dataStartRow}:$AB$${dataEndRow},"Ya")`,
      },
      {
        label: 'Setuju Pernyataan Kebenaran Data',
        count: sorted.filter((r) => r.agreeDataTruth).length,
        formula: `COUNTIF('Rekap Pendaftar PPDB'!$AC$${dataStartRow}:$AC$${dataEndRow},"Ya")`,
      },
    ],
    false,
  );

  // Privacy notice box
  wsSum.mergeCells(curRow, 2, curRow + 2, 4);
  const privCell = wsSum.getCell(curRow, 2);
  privCell.value =
    'CATATAN KERAHASIAAN DATA:\nDokumen Excel ini memuat data pribadi calon peserta didik dan orang tua/wali (NIK, NISN, nomor telepon, email, alamat). Gunakan secara internal khusus oleh Admin, Kepala Sekolah, dan Panitia PPDB resmi. Jangan menyebarluaskan file ini ke grup atau pihak publik.';
  privCell.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: 'FF7A230B' } };
  privCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCF0ED' } };
  privCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  for (let r = curRow; r <= curRow + 2; r++) {
    for (let c = 2; c <= 4; c++) {
      wsSum.getCell(r, c).border = {
        top: { style: 'thin', color: { argb: 'FFE8BDB2' } },
        bottom: { style: 'thin', color: { argb: 'FFE8BDB2' } },
        left: { style: 'thin', color: { argb: 'FFE8BDB2' } },
        right: { style: 'thin', color: { argb: 'FFE8BDB2' } },
      };
    }
  }
  wsSum.getRow(curRow).height = 18;
  wsSum.getRow(curRow + 1).height = 18;
  wsSum.getRow(curRow + 2).height = 18;

  // Generate buffer & trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `Rekap-PPDB-${safeSlug(schoolName)}-${dateStamp}.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return { filename, count: sorted.length };
}
