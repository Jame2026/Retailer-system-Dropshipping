import { createContext, useContext, type ParentComponent } from 'solid-js';
import { StoreHeader } from '../storefront/StoreHeader';
import { StoreFooter } from '../storefront/StoreFooter';
import { CartDrawer } from '../storefront/CartDrawer';
interface StorefrontLayoutContextValue {
  isInsideStorefrontLayout: boolean;
}
export const StorefrontLayoutContext = createContext<StorefrontLayoutContextValue>({
  isInsideStorefrontLayout: false
});
export const useStorefrontLayout = () => useContext(StorefrontLayoutContext);
export const StorefrontLayout: ParentComponent = props => {
  return <StorefrontLayoutContext.Provider value={{
    isInsideStorefrontLayout: true
  }}>
      <div class="min-h-screen bg-[#F8FAFC] flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
        <StoreHeader />
        {props.children}
        <StoreFooter />
        <CartDrawer />
      </div>
    </StorefrontLayoutContext.Provider>;
};
