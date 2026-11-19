import { A } from "@solidjs/router";
import { Zap, ShieldCheck } from "lucide-solid";
import { ParentComponent } from "solid-js";
export const StoreFooter: ParentComponent = () => {
  return <footer class="w-full bg-slate-900 text-slate-400 border-t border-slate-800 text-xs mt-16">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-teal-500 flex items-center justify-center text-slate-950 font-black shadow-md shadow-teal-500/20">
            <Zap class="w-5 h-5 fill-current text-white" />
          </div>
          <div>
            <span class="font-extrabold text-base tracking-wider text-white uppercase">
              VOISEN
            </span>
            <span class="text-[10px] text-teal-400 block font-mono">Direct Dropship Network</span>
          </div>
        </div>

        <div class="flex items-center gap-6 text-xs font-semibold">
          <A href="/" class="hover:text-white transition-colors">
            Home
          </A>
          <A href="/shop" class="hover:text-white transition-colors">
            Shop All
          </A>
          <A href="/products" class="hover:text-teal-400 transition-colors">
            CJ Products
          </A>
          <A href="/admin" class="hover:text-white transition-colors">
            Admin
          </A>
        </div>

        <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 text-[11px]">
          <ShieldCheck class="w-3.5 h-3.5 text-teal-400" />
          <span>Verified CJ Dropshipping API</span>
        </div>
      </div>

      <div class="border-t border-slate-800/60 py-4 text-center text-[11px] text-slate-500">
        © 2026 VOISEN Direct. All rights reserved.
      </div>
    </footer>;
};
