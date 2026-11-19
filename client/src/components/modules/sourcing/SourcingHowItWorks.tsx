import { HelpCircle, ChevronDown, ChevronUp, Search, FileEdit, Factory, Store, ShieldCheck } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export const SourcingHowItWorks: ParentComponent = () => {
  const [isOpen, setIsOpen] = createSignal(false);
  return <div class="bg-gradient-to-r from-teal-500/10 via-cyan-500/5 to-slate-50 border border-teal-200/80 rounded-2xl p-4 sm:p-5 shadow-xs mb-6 transition-all">
      <div class="flex items-center justify-between cursor-pointer select-none" onClick={() => setIsOpen(!isOpen())}>
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
            <HelpCircle class="w-4 h-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold text-slate-900 flex items-center gap-2">
              Factory Sourcing Engine
              <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                Guide
              </span>
            </h2>
            <p class="text-xs text-slate-500">Source any trending product from AliExpress or 1688 factory-direct</p>
          </div>
        </div>
        <button type="button" class="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-teal-100/50 transition-colors" aria-label="Toggle explanation">
          {isOpen() ? <>Hide <ChevronUp class="w-3.5 h-3.5" /></> : <>Show Guide <ChevronDown class="w-3.5 h-3.5" /></>}
        </button>
      </div>

      {isOpen() && <div class="mt-3 pt-3 border-t border-teal-100/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs flex items-start gap-2.5">
            <div class="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
              <Search class="w-3.5 h-3.5" />
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">Step 1</span>
              <span class="text-xs font-bold text-slate-900 block">Find Product URL</span>
              <p class="text-[11px] text-slate-500 mt-0.5">Copy URL from AliExpress, 1688, Amazon or TikTok.</p>
            </div>
          </div>

          <div class="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs flex items-start gap-2.5">
            <div class="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 mt-0.5">
              <FileEdit class="w-3.5 h-3.5" />
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-teal-600 block">Step 2</span>
              <span class="text-xs font-bold text-slate-900 block">Submit Request</span>
              <p class="text-[11px] text-slate-500 mt-0.5">Input target cost and daily order volume expectations.</p>
            </div>
          </div>

          <div class="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs flex items-start gap-2.5">
            <div class="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
              <Factory class="w-3.5 h-3.5" />
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">Step 3</span>
              <span class="text-xs font-bold text-slate-900 block">Factory Quote</span>
              <p class="text-[11px] text-slate-500 mt-0.5">CJ verifies manufacturer and returns wholesale price (24h).</p>
            </div>
          </div>

          <div class="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs flex items-start gap-2.5">
            <div class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
              <Store class="w-3.5 h-3.5" />
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">Step 4</span>
              <span class="text-xs font-bold text-slate-900 block">Auto-Sync Store</span>
              <p class="text-[11px] text-slate-500 mt-0.5">Import product variants and start selling immediately.</p>
            </div>
          </div>
        </div>}
    </div>;
};
