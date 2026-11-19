import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useLayoutContext } from "./AdminLayout";
import { ParentComponent, type JSX } from "solid-js";
export interface PageContainerProps {
  children: JSX.Element;
  title: string;
  subtitle?: string;
  action?: JSX.Element;
  onSyncAll?: () => void;
  isSyncing?: boolean;
}
export const PageContainer: ParentComponent<PageContainerProps> = __props => {
  const {
    isInsideAdminLayout
  } = useLayoutContext();
  const content = <main class="flex-1 p-8 max-w-7xl w-full mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 class="text-2xl font-black text-slate-900 tracking-tight">{__props.title}</h1>
          {__props.subtitle && <p class="text-sm text-slate-500 mt-1">{__props.subtitle}</p>}
        </div>
        {__props.action && <div class="flex items-center gap-3">{__props.action}</div>}
      </div>

      {__props.children}
    </main>;

  // When inside the persistent AdminLayout, preserve the already-mounted master layout!
  if (isInsideAdminLayout) {
    return content;
  }

  // Standalone fallback
  return <div class="min-h-screen bg-[#F8FAFC] flex">
      <Sidebar />
      <div class="flex-1 ml-64 flex flex-col min-w-0">
        <Header onSyncAll={__props.onSyncAll} isSyncing={__props.isSyncing} />
        {content}
      </div>
    </div>;
};
