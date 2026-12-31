import { useState } from 'react';
import { Download, ExternalLink, Loader2 } from 'lucide-react';
import { downloadInternalFile } from '../../lib/fileStorage';
import { isInternalFileUrl, isValidHttpsUrl } from '../../lib/validation';

interface ResourceLinkButtonProps {
  url?: string;
  externalLabel?: string;
  downloadLabel?: string;
  className?: string;
}

export function ResourceLinkButton({
  url = '',
  externalLabel = 'Buka Tautan',
  downloadLabel = 'Unduh Berkas',
  className = 'inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f5132] hover:underline',
}: ResourceLinkButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');

  const trimmed = url.trim();
  if (!trimmed) return null;

  if (isInternalFileUrl(trimmed)) {
    const handleDownload = async () => {
      setErr('');
      setDownloading(true);
      setProgress(10);
      try {
        await downloadInternalFile(trimmed, (pct) => setProgress(pct));
      } catch (error) {
        setErr(error instanceof Error ? error.message : 'Gagal mengunduh berkas.');
      } finally {
        setDownloading(false);
        setProgress(0);
      }
    };

    return (
      <span className="inline-flex flex-col items-start gap-1">
        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownload()}
          className={`${className} disabled:opacity-60`}
        >
          {downloading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Mengunduh {progress}%
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              {downloadLabel}
            </>
          )}
        </button>
        {err && <span className="text-[11px] text-[#7a230b]">{err}</span>}
      </span>
    );
  }

  if (isValidHttpsUrl(trimmed)) {
    return (
      <a
        href={trimmed}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {externalLabel}
        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
      </a>
    );
  }

  return null;
}
