import React, { createContext, useContext } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { Header } from './Header.js';
import { useUiStore } from '../../stores/uiStore.js';

interface LayoutContextValue {
  isInsideAdminLayout: boolean;
}

export const LayoutContext = createContext<LayoutContextValue>({
  isInsideAdminLayout: false,
});

export const useLayoutContext = () => useContext(LayoutContext);

export const AdminLayout: React.FC = () => {
  const mobileMenuOpen = useUiStore((s) => s.adminSidebarOpen);
  const toggleMobileMenu = useUiStore((s) => s.toggleAdminSidebar);
  const setMobileMenuOpen = useUiStore((s) => s.setAdminSidebarOpen);

  return (
    <LayoutContext.Provider value={{ isInsideAdminLayout: true }}>
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col text-slate-900">
        <Header mobileMenuOpen={mobileMenuOpen} onToggleMenu={toggleMobileMenu} />
        <div className="flex-1 flex min-w-0">
          <Sidebar mobileOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
          <div className="flex-1 md:ml-56 flex flex-col min-w-0 overflow-x-hidden min-h-[calc(100vh-4rem)]">
            <Outlet />
          </div>
        </div>
      </div>
    </LayoutContext.Provider>
  );
};
