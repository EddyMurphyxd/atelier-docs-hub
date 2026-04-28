const HOME = '/';

export function sanitizeRedirect(raw: string | null | undefined): string {
  if (!raw) return HOME;
  if (typeof raw !== 'string') return HOME;
  if (raw.length > 2048) return HOME;
  if (!raw.startsWith('/')) return HOME;
  if (raw.startsWith('//')) return HOME;
  if (raw.startsWith('/\\')) return HOME;
  if (raw.includes('\0')) return HOME;
  return raw;
}
