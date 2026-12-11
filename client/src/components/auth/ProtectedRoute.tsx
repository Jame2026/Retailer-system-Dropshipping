import React, { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { hasAdminAccess } from '../../utils/adminAccess.js';
interface ProtectedRouteProps { children: ReactNode; }
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
 const { isAuthenticated, isLoading, user } = useAuth();
 const location = useLocation();
 if (isLoading) return <div role="status" aria-live="polite">Verifying your session…</div>;
 if (!isAuthenticated || !hasAdminAccess(user?.role)) {
  const from = location.pathname + location.search + location.hash;
  return <Navigate to="/admin/login" state={{ from }} replace />;
 }
 return <>{children}</>;
};
export default ProtectedRoute;
