import { ref, watch } from 'vue';

export interface TableColumnDef {
  key: string;
  label: string;
  defaultVisible?: boolean;
}

export type TableDensity = 'large' | 'default' | 'small';

export function useTablePrefs(storageKey: string, columns: TableColumnDef[]) {
  const defaultVisibleKeys = columns
    .filter((c) => c.defaultVisible !== false)
    .map((c) => c.key);

  const loadDensity = (): TableDensity => {
    const raw = localStorage.getItem(`tbl_density:${storageKey}`);
    if (raw === 'large' || raw === 'default' || raw === 'small') return raw;
    return 'default';
  };

  const loadVisible = (): string[] => {
    try {
      const raw = localStorage.getItem(`tbl_cols:${storageKey}`);
      if (!raw) return [...defaultVisibleKeys];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = new Set(columns.map((c) => c.key));
        const filtered = parsed.filter((k) => valid.has(k));
        return filtered.length > 0 ? filtered : [...defaultVisibleKeys];
      }
    } catch {
      // ignore
    }
    return [...defaultVisibleKeys];
  };

  const density = ref<TableDensity>(loadDensity());
  const visibleCols = ref<string[]>(loadVisible());

  watch(density, (v) => {
    localStorage.setItem(`tbl_density:${storageKey}`, v);
  });

  watch(
    visibleCols,
    (v) => {
      localStorage.setItem(`tbl_cols:${storageKey}`, JSON.stringify(v));
    },
    { deep: true }
  );

  const isColVisible = (key: string) => visibleCols.value.includes(key);

  const resetCols = () => {
    visibleCols.value = [...defaultVisibleKeys];
  };

  return {
    density,
    visibleCols,
    isColVisible,
    resetCols
  };
}
