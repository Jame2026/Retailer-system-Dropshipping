import { A, useLocation, useNavigate } from "@solidjs/router";
import { useCart } from "../../context/CartContext";
import { useSavedProducts } from "../../context/SavedProductsContext";
import { Search, ShoppingBag, Heart, User, Menu, X, LogOut } from "lucide-solid";
import { useAuth } from "../../context/AuthContext";
import { StoreMobileNav } from "./StoreMobileNav";
import { Logo } from "../common/Logo";
import { createSignal, ParentComponent } from "solid-js";
const NAV_LINKS = [{
  label: 'HOME',
  path: '/'
}, {
  label: 'SHOP ALL',
  path: '/shop'
}, {
  label: 'TRENDING',
  path: '/shop?tag=Trending'
}, {
  label: 'POPULAR',
  path: '/shop?tag=Popular'
}, {
  label: 'CLOTHING',
  path: '/shop?category=Clothings'
}, {
  label: 'SAVED',
  path: '/user'
}, {
  label: 'CJ PRODUCTS',
  path: '/products'
}];
export const StoreHeader: ParentComponent = () => {
  const {
    totalItems,
    setIsCartOpen
  } = useCart();
  const {
    totalSaved
  } = useSavedProducts();
  const {
    user,
    isAuthenticated,
    logout
  } = useAuth();
  const [searchTerm, setSearchTerm] = createSignal('');
  const [mobileMenuOpen, setMobileMenuOpen] = createSignal(false);
  const navigate = useNavigate();
  const location = useLocation();
  const handleSearch = (e: Event) => {
    e.preventDefault();
    if (searchTerm().trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchTerm().trim())}`);
    }
  };
  const isLinkActive = (targetPath: string) => {
    const current = location.pathname + location.search;
    return targetPath === '/' ? location.pathname === '/' && !location.search : current.toLowerCase() === targetPath.toLowerCase();
  };
  const handleLogout = () => {
    logout();
    navigate('/');
  };
  return <header class="w-full bg-[#FAF8F5] border-b border-[#E8E2D6] text-[#1F1C18] sticky top-0 z-40 shadow-xs">
      <div class="bg-[#F4EFE6] px-4 py-1.5 border-b border-[#E8E2D6] text-xs flex items-center justify-between text-[#6B655B]">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-[#14A07B] animate-pulse"></span>
          <span class="font-medium">Direct Factory Sourcing • Fast US Delivery (3-5 Days)</span>
        </div>
        <div class="hidden sm:flex items-center gap-4 text-[11px] text-[#7F796F]">
          <span>USD ($)</span>
          <span>•</span>
          <span class="text-[#14A07B] font-semibold">CJ Dropshipping Verified</span>
        </div>
      </div>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-6">
        <A href="/" class="flex items-center shrink-0 group">
          <Logo size="lg" variant="horizontal" />
        </A>

        <form onSubmit={handleSearch} class="hidden md:flex flex-1 max-w-xl relative">
          <input type="text" placeholder="Search fashion, bags, watches, footwear..." value={searchTerm()} onChange={e => setSearchTerm(e.target.value)} class="w-full bg-[#F4EFE6] border border-[#D5CDC0] rounded-full py-2.5 pl-5 pr-12 text-sm text-[#1F1C18] placeholder-[#9C958B] focus:outline-none focus:border-[#14A07B] focus:ring-2 focus:ring-[#14A07B]/15 transition-all shadow-inner" />
          <button type="submit" class="absolute right-1.5 top-1.5 bottom-1.5 px-4 bg-[#14A07B] hover:bg-[#118A6A] rounded-full text-white flex items-center justify-center transition-colors shadow-2xs">
            <Search class="w-4 h-4 stroke-[2.5]" />
          </button>
        </form>

        <div class="flex items-center gap-4 shrink-0">
          {isAuthenticated() && user() ? <>
              <A href="/profile" class="hidden sm:flex items-center gap-2 text-xs text-[#554E46] hover:text-[#14A07B] transition-colors" title="View your profile">
                <div class="p-2 rounded-full bg-[#E2DBD0]/60 text-[#14483D] border border-[#D5CDC0]"><User class="w-4 h-4" /></div>
                <div class="text-left leading-tight hidden lg:block">
                  <p class="font-bold text-[#1F1C18]">{user()!.name || 'Account'}</p>
                  <p class="text-[10px] text-[#7F796F] capitalize">{user()!.role || 'Member'}</p>
                </div>
              </A>
              <A href="/admin" class="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#E5DFD3] text-[#1F1C18] hover:bg-[#DFD8CB] transition-colors shadow-2xs">
                Admin Panel
              </A>
              <button onClick={handleLogout} class="p-2 text-[#7F796F] hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors" title="Sign out">
                <LogOut class="w-4 h-4" />
              </button>
            </> : <A href="/login" class="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#554E46] hover:text-[#14A07B] bg-[#EBE5DB]/70 hover:bg-[#E2DBCF] px-4 py-2 rounded-full border border-[#D5CDC0] transition-colors shadow-2xs">
              <User class="w-4 h-4" />
              <span>Sign In</span>
            </A>}

          <A href="/user" class="relative p-2.5 text-[#554E46] hover:text-[#14A07B] transition-colors" title="View Saved Products">
            <Heart class="w-5 h-5" />
            {totalSaved() > 0 && <span class="absolute top-1 right-1 w-4 h-4 bg-[#C69A57] text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-scale-up">
                {totalSaved()}
              </span>}
          </A>

          <button onClick={() => setIsCartOpen(true)} class="relative p-2.5 bg-[#14A07B] hover:bg-[#118A6A] text-white rounded-full transition-colors shadow-2xs" title="Open Cart">
            <ShoppingBag class="w-5 h-5" />
            {totalItems() > 0 && <span class="absolute -top-1 -right-1 w-5 h-5 bg-[#C69A57] text-white text-xs font-black rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {totalItems()}
              </span>}
          </button>

          <button onClick={() => setMobileMenuOpen(true)} class="md:hidden p-2 text-[#554E46] hover:text-[#1F1C18] rounded-xl hover:bg-[#EBE5DB]/60">
            <Menu class="w-6 h-6" />
          </button>
        </div>
      </div>

      <nav class="hidden md:flex border-t border-[#E8E2D6] px-4 sm:px-6">
        <div class="max-w-7xl mx-auto w-full flex items-center gap-8 py-2.5 text-xs font-bold tracking-wider">
          {NAV_LINKS.map(link => <A href={link.path} class={`transition-colors py-1 relative ${isLinkActive(link.path) ? 'text-[#14A07B] font-extrabold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#14A07B]' : 'text-[#6B655B] hover:text-[#1F1C18]'}`}>
              {link.label}
            </A>)}
        </div>
      </nav>

      {mobileMenuOpen() && <StoreMobileNav isOpen={mobileMenuOpen()} onClose={() => setMobileMenuOpen(false)} navLinks={NAV_LINKS} searchTerm={searchTerm()} onSearchChange={setSearchTerm} onSearchSubmit={handleSearch} isLinkActive={isLinkActive} isAuthenticated={isAuthenticated()} userName={user()?.name} onLogout={handleLogout} />}
    </header>;
};
