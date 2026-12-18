import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { Header } from './Header.js';
import { useUiStore } from '../../stores/uiStore.js';

export const AdminLayout: React.FC = () => {
  const mobileMenuOpen = useUiStore((s) => s.adminSidebarOpen);
  const toggleMobileMenu = useUiStore((s) => s.toggleAdminSidebar);
  const setMobileMenuOpen = useUiStore((s) => s.setAdminSidebarOpen);

  return (
      <div className="min-h-screen bg-surface flex flex-col text-slate-900">
        <Header mobileMenuOpen={mobileMenuOpen} onToggleMenu={toggleMobileMenu} />
        <div className="flex-1 flex min-w-0">
          <Sidebar mobileOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
          <div className="flex-1 md:ml-56 flex flex-col min-w-0 overflow-x-hidden min-h-[calc(100vh-4rem)]">
            <Outlet />
          </div>
        </div>
      </div>
  );
};
