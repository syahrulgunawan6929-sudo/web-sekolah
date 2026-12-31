import { useRef, useState } from 'react';
import { CheckCircle2, FileUp, Link2, Trash2, UploadCloud } from 'lucide-react';
import {
  deleteInternalFile,
  formatFileSize,
  MAX_UPLOAD_BYTES,
  uploadFileToFirestore,
  type UploadModule,
  type UploadResult,
} from '../../lib/fileStorage';
import { isInternalFileUrl } from '../../lib/validation';

interface FileUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string, meta?: UploadResult) => void;
  module: UploadModule;
  visibility?: 'public' | 'internal';
  actorUid: string;
  studentId?: string;
  required?: boolean;
  compact?: boolean;
  accept?: string;
  maxBytes?: number;
  helperText?: string;
  urlPlaceholder?: string;
}

export function FileUploadField({
  label,
  value,
  onChange,
  module,
  visibility = 'internal',
  actorUid,
  studentId,
  required = false,
  compact = false,
  accept = '*/*',
  maxBytes = MAX_UPLOAD_BYTES,
  helperText,
  urlPlaceholder = 'https://drive.google.com/... atau tautan https:// lain',
}: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'upload' | 'link'>(
    value && !isInternalFileUrl(value) ? 'link' : 'upload',
  );
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadedInfo, setUploadedInfo] = useState<{ name: string; sizeBytes: number } | null>(null);
  const [error, setError] = useState('');

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setError('');
    if (accept !== '*/*') {
      const allowedList = accept
        .split(',')
        .map((a) => a.trim().toLowerCase())
        .filter(Boolean);
      const fileMime = (file.type || '').toLowerCase();
      const matched = allowedList.some((rule) =>
        rule.endsWith('/*') ? fileMime.startsWith(rule.slice(0, -1)) : fileMime === rule,
      );
      if (!matched) {
        setError('Format berkas tidak didukung. Gunakan foto berformat PNG, JPG, WebP, atau GIF.');
        return;
      }
    }
    if (file.size > maxBytes) {
      setError(
        `Ukuran berkas ${formatFileSize(file.size)} melebihi batas unggah ${formatFileSize(maxBytes)}. Silakan kompres terlebih dahulu atau gunakan tab Tautan URL.`,
      );
      return;
    }

    setUploading(true);
    setProgress(5);
    try {
      const previousUrl = value;
      const result = await uploadFileToFirestore(file, {
        module,
        visibility,
        actorUid,
        studentId,
        onProgress: (pct) => setProgress(pct),
      });
      if (previousUrl && isInternalFileUrl(previousUrl) && previousUrl !== result.url) {
        void deleteInternalFile(previousUrl);
      }
      setUploadedInfo({ name: result.name, sizeBytes: result.sizeBytes });
      onChange(result.url, result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploading(false);
    }
  };

  const handleClearUploaded = async () => {
    const oldUrl = value;
    setUploadedInfo(null);
    setProgress(0);
    setError('');
    onChange('');
    if (inputRef.current) inputRef.current.value = '';
    if (oldUrl && isInternalFileUrl(oldUrl)) {
      await deleteInternalFile(oldUrl);
    }
  };

  const hasUploaded = Boolean(value && isInternalFileUrl(value));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#111c16]">
          {label} {required ? '*' : '(opsional)'}
        </label>
        <div className="inline-flex border border-[#dde6e1] bg-white text-[11px]">
          <button
            type="button"
            onClick={() => {
              setMode('upload');
              setError('');
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              mode === 'upload'
                ? 'bg-[#0f5132] text-white'
                : 'text-[#4a5d52] hover:text-[#111c16]'
            }`}
          >
            <FileUp className="w-3 h-3" /> Unggah Berkas
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('link');
              setError('');
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              mode === 'link'
                ? 'bg-[#0f5132] text-white'
                : 'text-[#4a5d52] hover:text-[#111c16]'
            }`}
          >
            <Link2 className="w-3 h-3" /> Tautan URL
          </button>
        </div>
      </div>

      {mode === 'upload' ? (
        <div className="space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />

          {hasUploaded ? (
            <div className="flex items-center justify-between gap-3 bg-[#e9f2ed] border border-[#b9d4c6] px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#0f5132] shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-[#0f5132] truncate">
                    {uploadedInfo?.name || 'Berkas berhasil diunggah'}
                  </p>
                  {uploadedInfo && (
                    <p className="font-mono text-[11px] text-[#4a5d52] tabular-nums">
                      {formatFileSize(uploadedInfo.sizeBytes)} · Tersimpan aman
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="px-2 py-1 border border-[#0f5132] text-[#0f5132] bg-white hover:bg-[#f0f5f2] font-medium"
                >
                  Ganti
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearUploaded()}
                  className="p-1 border border-[#e6c4b8] text-[#7a230b] bg-white hover:bg-[#fdf5f2]"
                  aria-label="Hapus berkas terunggah"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!uploading) void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={`w-full border border-dashed border-[#b9d4c6] bg-[#f7faf8] hover:bg-[#e9f2ed] hover:border-[#0f5132] transition-colors text-center flex flex-col items-center justify-center gap-1 disabled:opacity-60 ${
                compact ? 'px-3 py-3' : 'px-4 py-5'
              }`}
            >
              <UploadCloud className={`${compact ? 'w-5 h-5' : 'w-6 h-6'} text-[#0f5132]`} />
              <span className="text-xs font-semibold text-[#111c16]">
                {uploading
                  ? `Mengunggah berkas... ${progress}%`
                  : 'Klik atau seret berkas ke sini untuk mengunggah'}
              </span>
              <span className="text-[11px] text-[#4a5d52]">
                {helperText ||
                  `Mendukung semua jenis berkas (PDF, Office, Gambar, ZIP, Audio, dll.) · Maks. ${formatFileSize(maxBytes)}`}
              </span>
              {uploading && (
                <div className="w-full max-w-xs h-1.5 bg-[#dde6e1] mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#0f5132] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </button>
          )}
        </div>
      ) : (
        <input
          type="url"
          value={isInternalFileUrl(value) ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={urlPlaceholder}
          className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white focus:outline-none focus:border-[#0f5132]"
        />
      )}

      {error && (
        <p className="text-[11px] text-[#7a230b] bg-[#fcf0ed] border border-[#e8bdb2] px-2.5 py-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
