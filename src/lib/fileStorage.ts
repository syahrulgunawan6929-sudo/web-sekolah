import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { generateId, isInternalFileUrl } from './validation';

export const INTERNAL_FILE_PREFIX = 'internal-file://';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per file (safe for chunked Firestore storage)
const RAW_CHUNK_BYTES = 480 * 1024; // ~480 KB raw -> ~640 KB base64 (< 1 MiB Firestore doc limit)

export type UploadModule =
  | 'announcements'
  | 'documents'
  | 'books'
  | 'materials'
  | 'assignments'
  | 'submissions'
  | 'settings'
  | 'teachers';

export interface UploadedFileMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  chunkCount: number;
  module: UploadModule;
  visibility: 'public' | 'internal';
  studentId?: string;
  status: 'active';
  createdBy: string;
}

export interface UploadResult {
  url: string;
  fileId: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  fileFormat: string;
}

// Block inline script execution for uploaded HTML/SVG/JS files on download
const UNSAFE_INLINE_MIMES = new Set([
  'text/html',
  'text/javascript',
  'application/javascript',
  'application/x-javascript',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/xml',
  'application/xml',
]);

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractFileId(url: string): string | null {
  if (!isInternalFileUrl(url)) return null;
  return url.trim().slice(INTERNAL_FILE_PREFIX.length);
}

export function getSafeFilename(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').trim();
  return cleaned.slice(0, 180) || 'berkas-sekolah';
}

export function getFileFormatLabel(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1 || idx === name.length - 1) return 'BERKAS';
  return name.slice(idx + 1).toUpperCase().slice(0, 10);
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const buf = new ArrayBuffer(len);
  const out = new Uint8Array(buf);
  for (let i = 0; i < len; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function uploadFileToFirestore(
  file: File,
  options: {
    module: UploadModule;
    visibility: 'public' | 'internal';
    actorUid: string;
    studentId?: string;
    onProgress?: (pct: number) => void;
  },
): Promise<UploadResult> {
  if (file.size <= 0) {
    throw new Error('Berkas kosong tidak dapat diunggah.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `Ukuran berkas (${formatFileSize(file.size)}) melebihi batas unggah langsung 10 MB. Gunakan opsi Tautan URL (Google Drive) untuk berkas besar.`,
    );
  }

  const fileId = generateId('file');
  const safeName = getSafeFilename(file.name);
  const mimeType = (file.type || 'application/octet-stream').slice(0, 120);
  const buffer = await file.arrayBuffer();
  const allBytes = new Uint8Array(buffer);
  const chunkCount = Math.ceil(allBytes.length / RAW_CHUNK_BYTES);

  if (chunkCount < 1 || chunkCount > 24) {
    throw new Error('Jumlah potongan berkas di luar batas sistem.');
  }

  // Write metadata first so chunk creation rules can verify parent owner
  await setDoc(doc(db, 'uploaded_files', fileId), {
    id: fileId,
    name: safeName,
    mimeType,
    sizeBytes: allBytes.length,
    chunkCount,
    module: options.module,
    visibility: options.visibility,
    ...(options.studentId ? { studentId: options.studentId.slice(0, 128) } : {}),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: options.actorUid,
  });

  try {
    for (let i = 0; i < chunkCount; i++) {
      const start = i * RAW_CHUNK_BYTES;
      const end = Math.min(allBytes.length, start + RAW_CHUNK_BYTES);
      const base64 = uint8ToBase64(allBytes.subarray(start, end));
      await setDoc(doc(db, 'uploaded_files', fileId, 'chunks', `c_${i}`), {
        index: i,
        data: base64,
        createdBy: options.actorUid,
      });
      options.onProgress?.(Math.round(((i + 1) / chunkCount) * 100));
    }
  } catch (err) {
    // Best-effort cleanup if a chunk write fails mid-upload
    await deleteInternalFile(`${INTERNAL_FILE_PREFIX}${fileId}`).catch(() => {});
    throw err;
  }

  return {
    url: `${INTERNAL_FILE_PREFIX}${fileId}`,
    fileId,
    name: safeName,
    sizeBytes: allBytes.length,
    mimeType,
    fileFormat: getFileFormatLabel(safeName),
  };
}

export async function getInternalFileMetadata(url: string): Promise<UploadedFileMeta | null> {
  const fileId = extractFileId(url);
  if (!fileId) return null;
  const snap = await getDoc(doc(db, 'uploaded_files', fileId));
  if (!snap.exists()) return null;
  return snap.data() as UploadedFileMeta;
}

export async function downloadInternalFile(
  url: string,
  onProgress?: (pct: number) => void,
): Promise<UploadedFileMeta> {
  const fileId = extractFileId(url);
  if (!fileId) {
    throw new Error('Referensi berkas tidak valid.');
  }

  const metaSnap = await getDoc(doc(db, 'uploaded_files', fileId));
  if (!metaSnap.exists()) {
    throw new Error('Berkas tidak ditemukan atau sudah dihapus.');
  }
  const meta = metaSnap.data() as UploadedFileMeta;

  const parts: BlobPart[] = [];
  for (let i = 0; i < meta.chunkCount; i++) {
    const chunkSnap = await getDoc(doc(db, 'uploaded_files', fileId, 'chunks', `c_${i}`));
    if (!chunkSnap.exists()) {
      throw new Error('Sebagian potongan berkas tidak lengkap. Silakan hubungi pengelola sekolah.');
    }
    const base64 = String((chunkSnap.data() as { data?: string }).data || '');
    parts.push(base64ToUint8(base64));
    onProgress?.(Math.round(((i + 1) / meta.chunkCount) * 100));
  }

  const lowerMime = (meta.mimeType || '').toLowerCase();
  const safeMime = UNSAFE_INLINE_MIMES.has(lowerMime)
    ? 'application/octet-stream'
    : meta.mimeType || 'application/octet-stream';

  const blob = new Blob(parts, { type: safeMime });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = getSafeFilename(meta.name);
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

  return meta;
}

export async function deleteInternalFile(url: string): Promise<void> {
  const fileId = extractFileId(url);
  if (!fileId) return;
  try {
    const metaSnap = await getDoc(doc(db, 'uploaded_files', fileId));
    if (metaSnap.exists()) {
      const meta = metaSnap.data() as UploadedFileMeta;
      for (let i = 0; i < meta.chunkCount; i++) {
        await deleteDoc(doc(db, 'uploaded_files', fileId, 'chunks', `c_${i}`)).catch(() => {});
      }
    }
    await deleteDoc(doc(db, 'uploaded_files', fileId));
  } catch {
    // Non-blocking cleanup
  }
}

const SAFE_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const imageCache = new Map<string, string>();

// Resolve an internal-file:// raster image into a cached data URL (blocks SVG/HTML/JS inline!)
export async function resolveSafeImageUrl(url?: string): Promise<string | null> {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  if (!isInternalFileUrl(trimmed)) {
    return trimmed.startsWith('https://') || trimmed.startsWith('/src/assets/images/')
      ? trimmed
      : null;
  }
  const cached = imageCache.get(trimmed);
  if (cached) return cached;

  const fileId = extractFileId(trimmed);
  if (!fileId) return null;

  try {
    const metaSnap = await getDoc(doc(db, 'uploaded_files', fileId));
    if (!metaSnap.exists()) return null;
    const meta = metaSnap.data() as UploadedFileMeta;
    const mime = (meta.mimeType || '').toLowerCase();
    if (!SAFE_IMAGE_MIMES.has(mime) || meta.sizeBytes > 2 * 1024 * 1024) {
      return null;
    }

    const parts: BlobPart[] = [];
    for (let i = 0; i < meta.chunkCount; i++) {
      const chunkSnap = await getDoc(doc(db, 'uploaded_files', fileId, 'chunks', `c_${i}`));
      if (!chunkSnap.exists()) return null;
      const base64 = String((chunkSnap.data() as { data?: string }).data || '');
      parts.push(base64ToUint8(base64));
    }

    const blob = new Blob(parts, { type: mime });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(blob);
    });
    if (dataUrl.startsWith('data:image/')) {
      imageCache.set(trimmed, dataUrl);
      return dataUrl;
    }
    return null;
  } catch {
    return null;
  }
}
