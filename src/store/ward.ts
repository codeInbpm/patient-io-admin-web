import { defineStore } from 'pinia';
import request from '../utils/request';

export interface WardItem {
  id: number;
  wardName: string;
  building?: string;
  floor?: string;
  [key: string]: any;
}

const STORAGE_KEY = 'admin_global_ward_id';

const readInitialWardId = (): number | null => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== null) {
    if (raw === '' || raw === 'ALL') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  // 首次迁移：兼容旧页面存过的病区选择，其次回落到护士长本人所属病区
  const legacy =
    Number(localStorage.getItem('last_ward_id') || 0) ||
    Number(sessionStorage.getItem('admin_selected_ward_id') || 0) ||
    Number(localStorage.getItem('admin_ward_id') || 0);
  return legacy > 0 ? legacy : null;
};

let inflight: Promise<WardItem[]> | null = null;

export const useWardStore = defineStore('ward', {
  state: () => ({
    wards: [] as WardItem[],
    selectedWardId: readInitialWardId() as number | null,
    loaded: false,
    loading: false
  }),
  getters: {
    /** 供必选单个病区的页面使用（夜查房、交班、补液、排班） */
    effectiveWardId(state): number | null {
      if (state.selectedWardId && state.wards.some((w) => w.id === state.selectedWardId)) {
        return state.selectedWardId;
      }
      const own = Number(localStorage.getItem('admin_ward_id') || 0);
      if (own && state.wards.some((w) => w.id === own)) {
        return own;
      }
      return state.wards.length > 0 ? state.wards[0].id : null;
    },
    currentWardName(state): string {
      if (!state.selectedWardId) return '全部病区';
      const hit = state.wards.find((w) => w.id === state.selectedWardId);
      return hit ? hit.wardName : '全部病区';
    }
  },
  actions: {
    async loadWards(force = false): Promise<WardItem[]> {
      if (this.loaded && !force) return this.wards;
      if (inflight && !force) return inflight;

      this.loading = true;
      inflight = (async () => {
        try {
          const res: any = await request.get('/wards/list');
          const list = Array.isArray(res) ? res : [];
          this.wards = list;
          this.loaded = true;

          // 如果当前选中的病区已不在本租户/授权范围内，自动回正
          if (this.selectedWardId && !list.some((w: WardItem) => w.id === this.selectedWardId)) {
            const own = Number(localStorage.getItem('admin_ward_id') || 0);
            const fallback = own && list.some((w: WardItem) => w.id === own) ? own : null;
            this.setWard(fallback);
          }
          return list;
        } catch {
          return this.wards;
        } finally {
          this.loading = false;
          inflight = null;
        }
      })();
      return inflight;
    },

    setWard(id: number | null | undefined) {
      const normalized = id && Number(id) > 0 ? Number(id) : null;
      if (this.selectedWardId === normalized) return;
      this.selectedWardId = normalized;
      if (normalized) {
        localStorage.setItem(STORAGE_KEY, String(normalized));
        localStorage.setItem('last_ward_id', String(normalized));
        sessionStorage.setItem('admin_selected_ward_id', String(normalized));
      } else {
        localStorage.setItem(STORAGE_KEY, 'ALL');
        sessionStorage.removeItem('admin_selected_ward_id');
      }
    },

    reset() {
      this.wards = [];
      this.selectedWardId = null;
      this.loaded = false;
      this.loading = false;
    }
  }
});
