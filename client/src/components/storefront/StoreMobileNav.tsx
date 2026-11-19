import { A } from "@solidjs/router";
import { Search } from "lucide-solid";
import { ParentComponent, Show } from "solid-js";
export interface StoreNavLink {
  label: string;
  path: string;
}
export interface StoreMobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: Event) => void;
  navLinks: StoreNavLink[];
  isLinkActive: (path: string) => boolean;
  isAuthenticated: boolean;
  userName?: string;
  onLogout: () => void;
}
export const StoreMobileNav: ParentComponent<StoreMobileNavProps> = __props => {
  return <Show when={__props.isOpen}><div class="md:hidden bg-white border-b border-slate-200 p-4 space-y-3 shadow-lg">
      <form onSubmit={__props.onSearchSubmit} class="relative mb-3">
        <input type="text" placeholder="Search..." value={__props.searchTerm} onChange={e => __props.onSearchChange(e.target.value)} class="w-full bg-slate-100 border border-slate-300 rounded-xl py-2 pl-4 pr-10 text-sm text-slate-900" />
        <button type="submit" class="absolute right-3 top-2.5 text-teal-600">
          <Search class="w-4 h-4" />
        </button>
      </form>

      {__props.navLinks.map(link => {
      const active = __props.isLinkActive(link.path);
      return <A href={link.path} onClick={__props.onClose} class={`block py-2 text-sm font-semibold transition-colors ${active ? 'text-teal-700 font-bold' : 'text-slate-700 hover:text-teal-600'}`}>
            {link.label}
          </A>;
    })}

      <div class="pt-2 border-t border-slate-200">
        {__props.isAuthenticated ? <>
            <A href="/profile" onClick={__props.onClose} class="block py-2 text-sm font-semibold text-slate-700 hover:text-teal-600">
              My Profile {__props.userName ? `(${__props.userName})` : ''}
            </A>
            <button type="button" onClick={() => {
          __props.onClose();
          __props.onLogout();
        }} class="w-full text-left py-2 text-sm font-semibold text-rose-600 hover:text-rose-700">
              Sign out
            </button>
          </> : <A href="/login" onClick={__props.onClose} class="block py-2 text-sm font-bold text-teal-700 hover:text-teal-800">
            Sign In / Register
          </A>}
      </div>
    </div></Show>;
};
