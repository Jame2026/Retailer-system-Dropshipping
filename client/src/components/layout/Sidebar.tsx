import { A } from "@solidjs/router";
import { LayoutGrid, Package, ShoppingCart, Truck, Layers, TrendingUp, Settings, Mail, Inbox } from "lucide-solid";
import { ParentComponent } from "solid-js";
export const Sidebar: ParentComponent = () => {
  const navigationItems = [{
    name: 'Dashboard',
    path: '/admin',
    exact: true,
    icon: LayoutGrid
  }, {
    name: 'Products',
    path: '/admin/products',
    icon: Package
  }, {
    name: 'Orders',
    path: '/admin/orders',
    icon: ShoppingCart
  }, {
    name: 'Freight',
    path: '/admin/shipping',
    icon: Truck
  }, {
    name: 'Sourcing',
    path: '/admin/sourcing',
    icon: Layers
  }, {
    name: 'Pricing',
    path: '/admin/pricing',
    icon: TrendingUp
  }, {
    name: 'Settings',
    path: '/admin/settings',
    icon: Settings
  }];
  return <aside class="fixed left-0 top-16 bottom-0 w-56 bg-[#F8F9FA] border-r border-[#E5E7EB] flex flex-col justify-between p-4 z-20 select-none">
      <nav class="space-y-1.5 pt-2">
        {navigationItems.map(item => {
        const Icon = item.icon;
        return <A href={item.path} end={item.exact} class="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition-all duration-150" activeClass="bg-[#D7EFE4] text-[#064E3B] font-bold shadow-2xs" inactiveClass="text-[#4B5563] hover:text-[#111827] hover:bg-slate-200/60 font-medium">
              <Icon class="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </A>;
      })}
      </nav>

      {/* Bottom links */}
      <div class="pt-4 pb-2 px-2 text-xs text-[#6B7280] space-y-2 border-t border-[#E5E7EB]">
        <A href="/admin/settings" class="flex items-center gap-2 hover:text-[#111827] transition-colors font-medium text-[12px]">
          <Inbox class="w-3.5 h-3.5" />
          <span>Order Buffer</span>
        </A>
        <A href="/admin/settings" class="flex items-center gap-2 hover:text-[#111827] transition-colors font-medium text-[12px]">
          <Mail class="w-3.5 h-3.5" />
          <span>Primary Supplier</span>
        </A>
      </div>
    </aside>;
};
