import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { HeaderUserMenu } from './HeaderUserMenu.js';
import { HeaderNotifications } from './HeaderNotifications.js';
import { NavLink } from 'react-router-dom';
import { Logo } from '../common/Logo.js';
import { sourcingService } from '../../services/sourcingService.js';

export interface HeaderProps {
  mobileMenuOpen?: boolean;
  onToggleMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ mobileMenuOpen = false, onToggleMenu }) => {
  const [cjConnected, setCjConnected] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchStatus = () => {
      sourcingService
        .getCjAccountInfo()
        .then((info) => {
          if (mounted) setCjConnected(Boolean(info?.connected));
        })
        .catch(() => {
          if (mounted) setCjConnected(false);
        });
    };
    fetchStatus();
    window.addEventListener('voisen_cj_updated', fetchStatus);
    return () => {
      mounted = false;
      window.removeEventListener('voisen_cj_updated', fetchStatus);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 h-16 w-full bg-deep px-4 sm:px-6 flex items-center justify-between border-b border-white/10 transition-all">
      <div className="flex items-center gap-3">
        {onToggleMenu && (
          <button
            type="button"
            onClick={onToggleMenu}
            aria-label="Toggle admin sidebar"
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 rounded-lg text-white/75 hover:text-primary hover:bg-white/10 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        )}
        <NavLink to="/admin" className="flex items-center group">
          <Logo size="md" variant="horizontal" mode="admin" inverted />
        </NavLink>

        <NavLink
          to="/admin/settings#credentials"
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs ml-2 transition-colors ${
            cjConnected === false
              ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:border-amber-300'
              : 'bg-primary/10 border-primary/30 text-primary hover:border-primary/60'
          }`}
          title="Inspect supplier API credentials and connection status"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              cjConnected === false ? 'bg-amber-400' : cjConnected === true ? 'bg-primary animate-pulse' : 'bg-white/40'
            }`}
          />
          <span className="text-[11px] font-semibold">
            {cjConnected === null ? 'Checking CJ...' : cjConnected ? 'CJ Connected' : 'CJ Attention Needed'}
          </span>
        </NavLink>
      </div>

      <div className="flex items-center gap-2">
        <HeaderNotifications />
        <div className="h-4 w-px bg-white/15 mx-1 hidden sm:block" />
        <HeaderUserMenu />
      </div>
    </header>
  );
};
