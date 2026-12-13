import React, { ReactNode } from 'react';
import { Sidebar } from './Sidebar.js';
import { Header } from './Header.js';
import { useLayoutContext } from './AdminLayout.js';

export interface PageContainerProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  title,
  subtitle,
  action,
}) => {
  const { isInsideAdminLayout } = useLayoutContext();

  const content = (
    <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-3">{action}</div>}
      </div>

      {children}
    </main>
  );

  // When inside the persistent AdminLayout, preserve the already-mounted master layout!
  if (isInsideAdminLayout) {
    return content;
  }

  // Standalone fallback
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      <Sidebar />
      <div className="flex-1 md:ml-56 flex flex-col min-w-0">
        <Header />
        {content}
      </div>
    </div>
  );
};
