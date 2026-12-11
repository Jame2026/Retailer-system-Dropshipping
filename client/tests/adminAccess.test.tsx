import { describe, expect, it } from 'vitest';
import { getSafeAdminRedirect, hasAdminAccess } from '../src/utils/adminAccess.js';
describe('admin access policy', () => {
 it.each(['superadmin', 'operator', 'support'])('allows staff role %s', role => expect(hasAdminAccess(role)).toBe(true));
 it.each(['customer', 'unknown', 'SUPERADMIN', '', null, undefined])('rejects non-staff role %s', role => expect(hasAdminAccess(role)).toBe(false));
});
describe('safe admin redirect', () => {
 it('preserves internal admin path, query, and hash', () => expect(getSafeAdminRedirect('/admin/orders/42?tab=refunds#history')).toBe('/admin/orders/42?tab=refunds#history'));
 it.each(['https://evil.example', '//evil.example/admin', '/shop', '/admin/../shop', '/\\evil.example/admin', 'javascript:alert(1)', '', null])('falls back for unsafe destination %s', candidate => expect(getSafeAdminRedirect(candidate)).toBe('/admin'));
});
