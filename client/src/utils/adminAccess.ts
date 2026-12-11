const ADMIN_ROLES = new Set(['superadmin', 'operator', 'support']);
export function hasAdminAccess(role?: string | null): boolean { return Boolean(role && ADMIN_ROLES.has(role)); }
export function getSafeAdminRedirect(candidate: unknown, fallback = '/admin'): string {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) return fallback;
  try {
    const url = new URL(candidate, window.location.origin);
    if (url.origin !== window.location.origin || (url.pathname !== '/admin' && !url.pathname.startsWith('/admin/'))) return fallback;
    return url.pathname + url.search + url.hash;
  } catch { return fallback; }
}
