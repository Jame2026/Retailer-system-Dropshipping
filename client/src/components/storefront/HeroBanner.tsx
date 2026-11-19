import { A } from "@solidjs/router";
import { ArrowRight, Sparkles } from "lucide-solid";
import { ParentComponent } from "solid-js";
export const HeroBanner: ParentComponent = () => {
  return <div class="relative w-full rounded-3xl overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-pink-500 p-8 sm:p-14 text-white shadow-2xl flex flex-col justify-center min-h-[300px]">
      <div class="absolute -right-10 -bottom-10 w-80 h-80 bg-pink-400/30 rounded-full blur-3xl pointer-events-none"></div>
      <div class="absolute left-1/3 -top-10 w-60 h-60 bg-blue-400/20 rounded-full blur-2xl pointer-events-none"></div>

      <div class="relative z-10 max-w-xl space-y-4">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider text-white border border-white/30">
          <Sparkles class="w-3.5 h-3.5 text-yellow-300" />
          <span>New 2026 Collection</span>
        </div>

        <h2 class="text-3xl sm:text-5xl font-black tracking-tight leading-none uppercase drop-shadow-sm font-sans">
          DIRECT FROM FACTORY
        </h2>

        <p class="text-sm sm:text-base text-white/90 font-medium">
          Quality products sourced directly from manufacturers with fast US shipping.
        </p>

        <div class="pt-2 flex items-center gap-4">
          <A href="/shop" class="px-6 py-3 bg-white text-slate-950 font-black text-xs uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all shadow-xl hover:scale-105 inline-flex items-center gap-2">
            <span>Shop Now</span>
            <ArrowRight class="w-4 h-4" />
          </A>
        </div>
      </div>
    </div>;
};
