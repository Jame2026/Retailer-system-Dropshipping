import { A } from "@solidjs/router";
import { Database, ShoppingBag } from "lucide-solid";
import { Logo } from "../common/Logo";
import { ParentComponent } from "solid-js";
export const AdminAuthHeader: ParentComponent = () => {
  return <header class="w-full bg-[#FAF8F5] border-b border-[#E8E2D6] px-6 py-3.5 flex items-center justify-between shadow-xs">
      <A href="/" class="flex items-center group">
        <Logo size="md" variant="horizontal" />
      </A>

      <div class="flex items-center gap-3">
        <div class="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-[#E2DBD0]/60 border border-[#D5CDC0] text-[#14483D] rounded-full text-xs font-semibold">
          <Database class="w-3.5 h-3.5 text-[#14A07B]" />
          <span>System Online</span>
        </div>
        <A href="/" class="flex items-center gap-1.5 text-xs font-bold text-[#554E46] hover:text-[#1F1C18] bg-[#EBE5DB]/70 hover:bg-[#E2DBCF] px-3.5 py-1.5 rounded-full border border-[#D5CDC0] transition-colors">
          <ShoppingBag class="w-3.5 h-3.5 text-[#14A07B]" />
          <span>Storefront</span>
        </A>
      </div>
    </header>;
};
