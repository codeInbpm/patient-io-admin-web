import { defineStore } from 'pinia';

export interface RecentRouteItem {
  path: string;
  title: string;
  visitedAt: number;
}

const COLLAPSE_KEY = 'admin_sidebar_collapsed';
const RECENT_KEY = 'admin_recent_routes';
const MAX_RECENT = 5;

const loadRecent = (): RecentRouteItem[] => {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
};

export const useUiStore = defineStore('ui', {
  state: () => ({
    sidebarCollapsed: localStorage.getItem(COLLAPSE_KEY) === '1',
    recentRoutes: loadRecent() as RecentRouteItem[],
    commandPaletteOpen: false
  }),
  actions: {
    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed;
      localStorage.setItem(COLLAPSE_KEY, this.sidebarCollapsed ? '1' : '0');
    },
    setSidebarCollapsed(collapsed: boolean) {
      this.sidebarCollapsed = collapsed;
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    },
    recordVisit(path: string, title?: string) {
      if (!path || path === '/login' || !title) return;
      const next: RecentRouteItem[] = [
        { path, title, visitedAt: Date.now() },
        ...this.recentRoutes.filter((r) => r.path !== path)
      ].slice(0, MAX_RECENT);
      this.recentRoutes = next;
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // 忽略存储配额错误
      }
    },
    openCommandPalette() {
      this.commandPaletteOpen = true;
    },
    closeCommandPalette() {
      this.commandPaletteOpen = false;
    },
    toggleCommandPalette() {
      this.commandPaletteOpen = !this.commandPaletteOpen;
    }
  }
});
