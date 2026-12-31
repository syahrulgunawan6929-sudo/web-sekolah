import type { Timestamp } from 'firebase/firestore';

export function sanitizeText(value: string, maxLength = 500): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function sanitizeMultiline(value: string, maxLength = 3000): string {
  return value.trim().slice(0, maxLength);
}

export function isValidHttpsUrl(url: string): boolean {
  if (!url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidHttpsOrEmpty(url: string): boolean {
  if (!url.trim()) return true;
  return isValidHttpsUrl(url);
}

export function isValidMediaUrlOrEmpty(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/images/')) return true;
  return isValidHttpsUrl(trimmed);
}

export function isInternalFileUrl(url: string): boolean {
  return /^internal-file:\/\/[a-zA-Z0-9_-]+$/.test(url.trim());
}

export function isValidResourceUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return isInternalFileUrl(trimmed) || isValidHttpsUrl(trimmed);
}

export function isValidResourceUrlOrEmpty(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return isInternalFileUrl(trimmed) || isValidHttpsUrl(trimmed);
}

export function generateId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}_${Date.now()}_${rand}`;
}

export function emailToWhitelistId(email: string): string {
  return `wl_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
}

export function parentStudentLinkId(parentUserUidOrId: string, studentId: string): string {
  const safeParent = parentUserUidOrId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeStudent = studentId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeParent}__${safeStudent}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 120);
}

export function formatIndonesianDate(value: unknown): string {
  if (!value) return '-';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
    else return value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value) {
    date = (value as Timestamp).toDate();
  } else if (value instanceof Date) {
    date = value;
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortDateTime(value: unknown): string {
  if (!value) return '-';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
    else return value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value) {
    date = (value as Timestamp).toDate();
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
