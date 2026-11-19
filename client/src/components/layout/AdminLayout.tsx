import { createContext, useContext, type ParentComponent } from 'solid-js';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
interface LayoutContextValue {
  isInsideAdminLayout: boolean;
}
export const LayoutContext = createContext<LayoutContextValue>({
  isInsideAdminLayout: false
});
export const useLayoutContext = () => useContext(LayoutContext);
export const AdminLayout: ParentComponent = props => {
  return <LayoutContext.Provider value={{
    isInsideAdminLayout: true
  }}>
      <div class="min-h-screen bg-[#F8F9FA] flex flex-col text-[#111827]">
        <Header />
        <div class="flex-1 flex min-w-0">
          <Sidebar />
          <div class="flex-1 ml-56 flex flex-col min-w-0 overflow-x-hidden min-h-[calc(100vh-4rem)]">
            {props.children}
          </div>
        </div>
      </div>
    </LayoutContext.Provider>;
};
