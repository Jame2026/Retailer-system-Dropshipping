import { Bell } from "lucide-solid";
import { HeaderUserMenu } from "./HeaderUserMenu";
import { A } from "@solidjs/router";
import { Logo } from "../common/Logo";
import { ParentComponent } from "solid-js";
export interface HeaderProps {
  onSyncAll?: () => void;
  isSyncing?: boolean;
}
export const Header: ParentComponent<HeaderProps> = () => {
  return <header class="sticky top-0 z-30 h-16 w-full bg-white/95 backdrop-blur-md px-6 flex items-center justify-between border-b border-[#E5E7EB] transition-all">
      <div class="flex items-center gap-3">
        <A href="/admin" class="flex items-center group">
          <Logo size="md" variant="horizontal" />
        </A>

        <div class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EBF6F0] border border-[#D1EADC] text-xs ml-3">
          <span class="px-2 py-0.5 rounded-full bg-[#8AD1B2] text-[#064E3B] font-black text-[10px] tracking-wide">
            ONLINE
          </span>
          <span class="text-[11px] text-[#6B7280] font-medium">Connected:</span>
          <span class="px-2 py-0.5 rounded-full bg-[#D7EFE4] text-[#064E3B] font-black text-[10px] tracking-wide">
            LIVE
          </span>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button type="button" onClick={() => {}} class="flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#111827] px-2.5 py-1 rounded-lg transition-colors cursor-pointer">
          <Bell class="w-3.5 h-3.5" />
          <span>Notifications</span>
        </button>

        <div class="h-4 w-px bg-slate-200 mx-1 hidden sm:block"></div>

        <HeaderUserMenu />
      </div>
    </header>;
};
