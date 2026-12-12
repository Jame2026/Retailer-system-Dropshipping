import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const COUNTRIES = [
  { code: 'US', name: 'United States' }, { code: 'CA', name: 'Canada' },
  { code: 'GB', name: 'United Kingdom' }, { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' },
  { code: 'NL', name: 'Netherlands' }, { code: 'SE', name: 'Sweden' },
  { code: 'JP', name: 'Japan' }, { code: 'SG', name: 'Singapore' },
  { code: 'NZ', name: 'New Zealand' }, { code: 'IE', name: 'Ireland' },
  { code: 'CH', name: 'Switzerland' },
];

export interface CountryComboboxProps {
  id?: string;
  value: string;
  onChange: (code: string) => void;
  className?: string;
}

export const CountryCombobox: React.FC<CountryComboboxProps> = ({ id, value, onChange, className }) => {
  const selected = COUNTRIES.find((c) => c.code === value);
  const [query, setQuery] = useState(selected?.name ?? value);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const sel = COUNTRIES.find((c) => c.code === value);
    setQuery(sel?.name ?? value);
  }, [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q));
  }, [query]);

  const resolve = (text: string): string => {
    const t = text.trim().toLowerCase();
    if (!t) return value;
    const byCode = COUNTRIES.find((c) => c.code.toLowerCase() === t);
    if (byCode) return byCode.code;
    const byName = COUNTRIES.find((c) => c.name.toLowerCase() === t);
    if (byName) return byName.code;
    const partial = COUNTRIES.find((c) => c.name.toLowerCase().startsWith(t));
    if (partial) return partial.code;
    return value;
  };

  const commitQuery = (text: string) => {
    const nextCode = resolve(text);
    const matched = COUNTRIES.find((c) => c.code === nextCode);
    setQuery(matched?.name ?? nextCode);
    if (nextCode !== value) onChangeRef.current(nextCode);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        commitQuery(query);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open, query, value]);

  const INPUT = className || 'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder-slate-500 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-colors';

  return (
    <div ref={containerRef} className="relative">
      <input
        id={id}
        type="text"
        autoComplete="country-name"
        placeholder="Type or select country"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onBlur={() => {
          setOpen(false);
          commitQuery(query);
        }}
        className={INPUT}
        aria-expanded={open}
        aria-haspopup="listbox"
        role="combobox"
      />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          {filtered.map((c) => (
            <li
              key={c.code}
              role="option"
              aria-selected={c.code === value}
              onMouseDown={(e) => {
                e.preventDefault();
                setQuery(c.name);
                setOpen(false);
                if (c.code !== value) onChangeRef.current(c.code);
              }}
              className={`cursor-pointer px-3 py-2 text-sm ${c.code === value ? 'bg-primary/10 text-primary-dark font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
