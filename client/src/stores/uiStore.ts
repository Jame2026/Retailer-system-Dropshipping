import { create } from 'zustand';

// ── UI Store (client state) ──
// Shared UI state that does not belong to server data: sidebar, view modes,
// preferences. Kept separate from TanStack Query (server state).
interface UiState {
  adminSidebarOpen: boolean;
  storefrontViewMode: 'grid' | 'list';
  toggleAdminSidebar: () => void;
  setAdminSidebarOpen: (open: boolean) => void;
  setStorefrontViewMode: (mode: 'grid' | 'list') => void;
}

export const useUiStore = create<UiState>((set) => ({
  adminSidebarOpen: false,
  storefrontViewMode: 'grid',
  toggleAdminSidebar: () => set((s) => ({ adminSidebarOpen: !s.adminSidebarOpen })),
  setAdminSidebarOpen: (open) => set({ adminSidebarOpen: open }),
  setStorefrontViewMode: (mode) => set({ storefrontViewMode: mode }),
}));