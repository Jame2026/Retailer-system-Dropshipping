import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from '../src/components/auth/ProtectedRoute.js';
import { useAuth } from '../src/context/AuthContext.js';
vi.mock('../src/context/AuthContext.js', () => ({ useAuth: vi.fn() }));
const mockedUseAuth = vi.mocked(useAuth);
function LoginDestination() { const location = useLocation(); return <div>Login destination: {JSON.stringify(location.state)}</div>; }
function renderProtected(path = '/admin') {
 return render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/admin/login" element={<LoginDestination />} />
  <Route path="/admin/*" element={<ProtectedRoute><h1>Admin dashboard</h1></ProtectedRoute>} />
 </Routes></MemoryRouter>);
}
describe('ProtectedRoute authorization', () => {
 beforeEach(() => mockedUseAuth.mockReset());
 it('waits for stored-session verification', () => {
  mockedUseAuth.mockReturnValue({ isAuthenticated:false, isLoading:true, user:null } as ReturnType<typeof useAuth>);
  renderProtected(); expect(screen.getByRole('status')).toHaveTextContent('Verifying your session');
  expect(screen.queryByText('Admin dashboard')).not.toBeInTheDocument();
 });
 it('preserves the requested admin URL when unauthenticated', () => {
  mockedUseAuth.mockReturnValue({ isAuthenticated:false, isLoading:false, user:null } as ReturnType<typeof useAuth>);
  renderProtected('/admin/orders/42?tab=refunds#history');
  expect(screen.getByText('Login destination: {"from":"/admin/orders/42?tab=refunds#history"}')).toBeInTheDocument();
 });
 it.each(['customer', 'unknown', ''])('blocks non-staff role %s', role => {
  mockedUseAuth.mockReturnValue({ isAuthenticated:true, isLoading:false, user:{role} } as ReturnType<typeof useAuth>);
  renderProtected(); expect(screen.getByText('Login destination: {"from":"/admin"}')).toBeInTheDocument();
  expect(screen.queryByText('Admin dashboard')).not.toBeInTheDocument();
 });
 it.each(['superadmin', 'operator', 'support'])('allows staff role %s', role => {
  mockedUseAuth.mockReturnValue({ isAuthenticated:true, isLoading:false, user:{role} } as ReturnType<typeof useAuth>);
  renderProtected(); expect(screen.getByRole('heading', {name:'Admin dashboard'})).toBeInTheDocument();
 });
});
