import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export interface StoreHeaderSearchProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onClose: () => void;
}

/** Search row that opens under the header from the search icon (desktop). */
export const StoreHeaderSearch: React.FC<StoreHeaderSearchProps> = ({
  searchTerm,
  onSearchChange,
  onSubmit,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div id="store-header-search" className="hidden md:block border-t border-white/10 bg-deep animate-fade-in">
      <form onSubmit={onSubmit} role="search" className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex flex-1 items-center rounded-full bg-white px-4 focus-within:ring-2 focus-within:ring-primary">
          <Search className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search electronics, apparel, accessories..."
            aria-label="Search products"
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
            className="flex-1 bg-transparent px-3 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          Search
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
};
