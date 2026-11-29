<template>
  <div class="tbl-toolbar">
    <!-- 密度切换 -->
    <el-radio-group
      :model-value="density"
      size="small"
      @update:model-value="(v: any) => emit('update:density', v)"
    >
      <el-radio-button label="small">紧凑</el-radio-button>
      <el-radio-button label="default">标准</el-radio-button>
      <el-radio-button label="large">宽松</el-radio-button>
    </el-radio-group>

    <!-- 列显隐配置 -->
    <el-popover placement="bottom-end" :width="220" trigger="click">
      <template #reference>
        <el-button size="small" plain :icon="Setting">列配置</el-button>
      </template>
      <div class="col-pop">
        <div class="col-pop-head">
          <span>显示列（{{ visibleCols.length }}/{{ columns.length }}）</span>
          <el-button link type="primary" size="small" @click="emit('reset')">恢复默认</el-button>
        </div>
        <el-checkbox-group
          :model-value="visibleCols"
          class="col-check-list"
          @update:model-value="onCheckChange"
        >
          <el-checkbox
            v-for="col in columns"
            :key="col.key"
            :label="col.key"
            :disabled="visibleCols.length <= 1 && visibleCols.includes(col.key)"
          >
            {{ col.label }}
          </el-checkbox>
        </el-checkbox-group>
      </div>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { Setting } from '@element-plus/icons-vue';
import type { TableColumnDef, TableDensity } from '../utils/tablePrefs';

defineProps<{
  columns: TableColumnDef[];
  density: TableDensity;
  visibleCols: string[];
}>();

const emit = defineEmits<{
  (e: 'update:density', v: TableDensity): void;
  (e: 'update:visibleCols', v: string[]): void;
  (e: 'reset'): void;
}>();

const onCheckChange = (val: any) => {
  if (Array.isArray(val) && val.length > 0) {
    emit('update:visibleCols', val as string[]);
  }
};
</script>

<style scoped>
.tbl-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.col-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid #e2e8f0;
}
.col-check-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 280px;
  overflow-y: auto;
}
</style>
