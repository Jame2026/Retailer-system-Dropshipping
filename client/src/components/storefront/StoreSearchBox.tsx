import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Grid2x2, Search, X } from 'lucide-react';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

interface StoreSearchBoxProps {
  searchTerm: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClear: () => void;
}

interface Option {
  key: string;
  to: string;
  label: string;
  kind: 'category' | 'product' | 'all';
  image?: string;
  price?: number;
}

/** Header search with live product + category suggestions (keyboard accessible combobox). */
export const StoreSearchBox: React.FC<StoreSearchBoxProps> = ({ searchTerm, onChange, onSubmit, onClear }) => {
  const navigate = useNavigate();
  const { data: meta } = useStorefrontMeta();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = searchTerm.trim();
  const { items, loading } = useSearchSuggestions(searchTerm, open);

  const options = useMemo<Option[]>(() => {
    if (q.length < 2) return [];
    const cats = (meta?.categories || [])
      .filter((c) => c.id && c.name.toLowerCase().includes(q.toLowerCase()))
      .slice(0, 3)
      .map((c): Option => ({ key: `c-${c.id}`, to: `/shop?category=${encodeURIComponent(c.id as string)}`, label: c.name, kind: 'category' }));
    const prods = items.map((p): Option => ({ key: `p-${p.id}`, to: `/shop/${p.id}`, label: p.title, kind: 'product', image: p.image, price: p.price }));
    return [...cats, ...prods, { key: 'all', to: `/shop?search=${encodeURIComponent(q)}`, label: `See all results for "${q}"`, kind: 'all' }];
  }, [q, meta, items]);

  const go = (o: Option) => {
    setOpen(false);
    setActive(-1);
    navigate(o.to);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); setActive(-1); return; }
    if (!options.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % options.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? options.length - 1 : a - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); go(options[active]); }
  };
  const showList = open && q.length >= 2;

  return (
    <form
      onSubmit={(e) => { setOpen(false); onSubmit(e); }}
      role="search"
      className="flex flex-1 min-w-0 max-w-2xl relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}
    >
      <div className="flex w-full items-center rounded-pill bg-surface border border-transparent focus-within:bg-card focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15 transition-all pl-3 sm:pl-4 pr-1 h-12">
        <Search className="hidden sm:block w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls="search-suggestions"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `sugg-${options[active]?.key}` : undefined}
          placeholder="Search for products, brands and more…"
          aria-label="Search products"
          value={searchTerm}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          className="flex-1 min-w-0 bg-transparent py-2 px-2 sm:px-3 text-ds-body text-ink placeholder:text-muted focus:outline-none"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="inline-flex items-center justify-center w-10 h-11 shrink-0 rounded-pill text-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          aria-label="Search"
          className="inline-flex items-center justify-center gap-1.5 h-11 min-h-11 shrink-0 rounded-pill bg-primary text-white px-3.5 sm:px-5 text-ds-body font-semibold hover:bg-primary-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
        >
          <Search className="w-4 h-4 sm:hidden" aria-hidden="true" />
          <span className="hidden sm:inline">Search</span>
        </button>
      </div>
      {showList && (
        <ul id="search-suggestions" role="listbox" aria-label="Search suggestions" className="absolute left-0 right-0 top-full mt-2 z-50 bg-white rounded-box border border-base-300 shadow-card-hover overflow-hidden py-1">
          {loading && options.length <= 1 && <li className="px-4 py-3 text-xs text-muted" aria-live="polite">Searching…</li>}
          {options.map((o, i) => (
            <li key={o.key} id={`sugg-${o.key}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(o)}
                className={`w-full flex items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${i === active ? 'bg-primary-tint' : ''} ${o.kind === 'all' ? 'font-semibold text-primary-dark border-t border-base-300 mt-1' : 'text-slate-800'}`}
              >
                {o.kind === 'product' && <img src={o.image} alt="" loading="lazy" className="w-10 h-10 rounded-lg bg-base-200 object-contain shrink-0" />}
                {o.kind === 'category' && <span className="w-10 h-10 rounded-lg bg-primary-tint text-primary-dark flex items-center justify-center shrink-0"><Grid2x2 className="w-4 h-4" aria-hidden="true" /></span>}
                <span className="flex-1 min-w-0 truncate">{o.kind === 'category' ? <>In category: <b>{o.label}</b></> : o.label}</span>
                {o.price != null && <span className="font-bold text-primary-dark shrink-0">{formatCurrency(o.price)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};