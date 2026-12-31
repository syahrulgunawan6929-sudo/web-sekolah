import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { resolveSafeImageUrl } from '../lib/fileStorage';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const trimmed = (src || '').trim();
    if (!trimmed) {
      setResolvedSrc(null);
      return;
    }
    if (!trimmed.startsWith('internal-file://')) {
      const isAllowed =
        trimmed.startsWith('https://') || trimmed.startsWith('/src/assets/images/');
      setResolvedSrc(isAllowed ? trimmed : null);
      return;
    }
    void resolveSafeImageUrl(trimmed).then((url) => {
      if (active) setResolvedSrc(url);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!resolvedSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#e9f2ed] text-[#0f5132]/70 p-4 text-center ${className}`}
      >
        <ImageIcon className="w-7 h-7 mb-2 stroke-[1.5]" aria-hidden="true" />
        <span className="text-xs font-medium line-clamp-2">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
