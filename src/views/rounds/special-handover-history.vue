<template>
  <div class="handover-history-container">
    <!-- 顶部筛选操作卡片 -->
    <el-card class="filter-card" shadow="never">
      <div class="filter-header">
        <div class="page-title-box">
          <span class="page-title">特殊交接班历史清册</span>
          <el-tag :type="userRole === 'HEAD_NURSE' ? 'danger' : 'primary'" effect="plain">
            {{ userRole === 'HEAD_NURSE' ? '护士长全病区监管视角' : '责任护士交接视角' }}
          </el-tag>
        </div>
        <div class="quick-actions">
          <el-button type="primary" :icon="Plus" @click="goToTodayHandover">
            新建/填写今日交接表
          </el-button>
        </div>
      </div>

      <div class="filter-form-row">
        <!-- 病区筛选 -->
        <div class="filter-item">
          <span class="label">病区:</span>
          <el-select
            v-model="currentWardId"
            placeholder="选择病区"
            style="width: 200px"
            @change="handleSearch"
          >
            <el-option
              v-for="item in wardList"
              :key="item.id"
              :label="item.wardName"
              :value="item.id"
            />
          </el-select>
        </div>

        <!-- 日期范围 -->
        <div class="filter-item">
          <span class="label">交接日期:</span>
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 240px"
            @change="handleSearch"
          />
        </div>

        <!-- 护士交接视角（护士长查询所有，交接班护士可查看交的或者接的） -->
        <div class="filter-item">
          <span class="label">交接关系:</span>
          <el-radio-group v-model="relationType" @change="handleSearch">
            <el-radio-button label="ALL">全部记录</el-radio-button>
            <el-radio-button label="MY_HANDOVER">我交班的</el-radio-button>
            <el-radio-button label="MY_SUCCESSOR">我接班的</el-radio-button>
          </el-radio-group>
        </div>

        <!-- 状态筛选 -->
        <div class="filter-item">
          <span class="label">状态:</span>
          <el-select v-model="statusFilter" placeholder="全部状态" style="width: 140px" clearable @change="handleSearch">
            <el-option label="全部状态" value="" />
            <el-option label="待接班确认" value="SUBMITTED_PENDING" />
            <el-option label="已接班确认" value="CONFIRMED" />
            <el-option label="护士长已归档" value="LOCKED" />
            <el-option label="草稿中" value="DRAFT" />
          </el-select>
        </div>

        <div class="filter-item buttons">
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
        </div>
      </div>
    </el-card>

    <!-- 列表数据卡片 -->
    <el-card class="table-card" shadow="never">
      <el-table
        :data="pagedList"
        v-loading="loading"
        border
        stripe
        style="width: 100%"
        empty-text="暂无历史特殊交接班记录"
      >
        <el-table-column prop="handoverDate" label="交接日期" width="120" align="center" sortable>
          <template #default="{ row }">
            <span class="bold-date">{{ row.handoverDate }}</span>
          </template>
        </el-table-column>

        <el-table-column label="病区" min-width="150" align="center">
          <template #default="{ row }">
            <span>{{ getWardName(row.wardId) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="交接状态" width="130" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.status === 'LOCKED'" type="danger" effect="dark">
              已归档 (锁定)
            </el-tag>
            <el-tag v-else-if="row.successorConfirmTime" type="success" effect="dark">
              已接班确认
            </el-tag>
            <el-tag v-else-if="row.status === 'SUBMITTED'" type="warning" effect="dark">
              待接班确认
            </el-tag>
            <el-tag v-else type="info">
              草稿中
            </el-tag>
          </template>
        </el-table-column>

        <!-- 交班护士 & 时间 -->
        <el-table-column label="交班护士" min-width="140" align="center">
          <template #default="{ row }">
            <div class="nurse-cell">
              <span class="nurse-name">{{ row.handoverNurseName || row.lastEditorName || '当班护士' }}</span>
              <span class="cell-time" v-if="row.handoverTime">{{ formatTime(row.handoverTime) }}</span>
            </div>
          </template>
        </el-table-column>

        <!-- 接班护士 & 确认时间 -->
        <el-table-column label="接班护士" min-width="180" align="center">
          <template #default="{ row }">
            <div class="nurse-cell" v-if="row.successorNurseName">
              <span class="nurse-name">{{ row.successorNurseName }}</span>
              <span class="cell-time text-success" v-if="row.successorConfirmTime">
                已确认: {{ formatTime(row.successorConfirmTime) }}
              </span>
              <span class="cell-time text-warning" v-else-if="row.status === 'SUBMITTED'">
                待小程序手写签名
              </span>
              <el-image
                v-if="row.successorSignatureUrl"
                :src="row.successorSignatureUrl"
                :preview-src-list="[row.successorSignatureUrl]"
                preview-teleported
                fit="contain"
                style="height: 26px; width: 84px; margin-top: 4px; background: #fff; border: 1px solid #e2e8f0; border-radius: 4px; cursor: pointer;"
              />
            </div>
            <span v-else class="text-muted">待指定</span>
          </template>
        </el-table-column>

        <!-- 交班特别备忘 -->
        <el-table-column label="交接备忘 / 特殊关注" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.handoverNotes || row.specialCases || '无特殊备忘' }}</span>
          </template>
        </el-table-column>

        <!-- 护士长核签状态 -->
        <el-table-column label="护士长核签" width="120" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.headNurseSigned" type="success" size="small">
              已核签 ({{ formatTime(row.headNurseSignedTime) }})
            </el-tag>
            <span v-else class="text-muted">未核签</span>
          </template>
        </el-table-column>

        <!-- 操作栏 -->
        <el-table-column label="操作" width="140" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openHandoverDetail(row)">
              调取交接单
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 14px;" v-if="filteredList.length > 0">
        <span style="font-size: 12px; color: #64748b;">共 {{ filteredList.length }} 条记录</span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="filteredList.length"
          :page-sizes="[20, 50, 100]"
          v-model:page-size="pageSize"
          v-model:current-page="currentPage"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Plus, Search, Refresh } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useWardStore } from '../../store/ward';

const router = useRouter();
const wardStore = useWardStore();

const userRole = ref<string>(localStorage.getItem('admin_role') || 'HEAD_NURSE');
const currentNurseName = ref<string>(localStorage.getItem('admin_real_name') || localStorage.getItem('real_name') || '');
const currentWardId = ref<number>(0);
const dateRange = ref<[string, string] | null>(null);
const relationType = ref<string>('ALL'); // ALL, MY_HANDOVER, MY_SUCCESSOR
const statusFilter = ref<string>('');
const currentPage = ref(1);
const pageSize = ref(20);

const wardList = ref<any[]>([]);
const rawList = ref<any[]>([]);
const loading = ref<boolean>(false);

const getWardName = (wardId: number) => {
  const w = wardList.value.find(item => item.id === wardId);
  return w ? w.wardName : `病区#${wardId || '-'}`;
};

const formatTime = (timeStr: string) => {
  if (!timeStr) return '';
  return timeStr.replace('T', ' ').substring(0, 16);
};

// 根据筛选条件过滤列表
const filteredList = computed(() => {
  return rawList.value.filter(item => {
    // 1. 关系视角筛选（交的 vs 接的）
    if (relationType.value === 'MY_HANDOVER') {
      const isMyHandover = item.handoverNurseName === currentNurseName.value || item.lastEditorName === currentNurseName.value;
      if (!isMyHandover) return false;
    } else if (relationType.value === 'MY_SUCCESSOR') {
      const isMySuccessor = item.successorNurseName === currentNurseName.value;
      if (!isMySuccessor) return false;
    }

    // 2. 状态筛选
    if (statusFilter.value === 'LOCKED' && item.status !== 'LOCKED') return false;
    if (statusFilter.value === 'CONFIRMED' && !item.successorConfirmTime) return false;
    if (statusFilter.value === 'SUBMITTED_PENDING' && (item.status !== 'SUBMITTED' || item.successorConfirmTime)) return false;
    if (statusFilter.value === 'DRAFT' && item.status !== 'DRAFT') return false;

    return true;
  });
});

const pagedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredList.value.slice(start, start + pageSize.value);
});

const fetchWards = async () => {
  try {
    wardList.value = await wardStore.loadWards();
    if (wardList.value.length > 0) {
      currentWardId.value = wardStore.effectiveWardId || wardList.value[0].id;
    }
  } catch (e) {}
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || wardStore.effectiveWardId;
    if (next && next !== currentWardId.value && wardList.value.some((w: any) => w.id === next)) {
      currentWardId.value = next;
      currentPage.value = 1;
      handleSearch();
    }
  }
);

watch(currentWardId, (wid) => {
  if (wid && wid !== wardStore.selectedWardId) {
    wardStore.setWard(wid);
  }
});

const handleSearch = async () => {
  loading.value = true;
  try {
    let url = `/handover/special/history?wardId=${currentWardId.value}`;
    if (dateRange.value && dateRange.value.length === 2) {
      url += `&startDate=${dateRange.value[0]}&endDate=${dateRange.value[1]}`;
    }
    const res: any = await request.get(url);
    rawList.value = res || [];
  } catch (e) {
  } finally {
    loading.value = false;
  }
};

const resetFilters = () => {
  dateRange.value = null;
  relationType.value = 'ALL';
  statusFilter.value = '';
  handleSearch();
};

const goToTodayHandover = () => {
  router.push('/special-handover');
};

const openHandoverDetail = (row: any) => {
  router.push({
    path: '/special-handover',
    query: {
      wardId: row.wardId,
      date: row.handoverDate
    }
  });
};

onMounted(async () => {
  await fetchWards();
  await handleSearch();
});
</script>

<style scoped>
.handover-history-container {
  padding: 16px;
  background-color: #f0f2f5;
  min-height: calc(100vh - 100px);
}

.filter-card {
  margin-bottom: 16px;
  background: #ffffff;
}

.filter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  border-bottom: 1px solid #ebeef5;
  padding-bottom: 12px;
}

.page-title-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: bold;
  color: #303133;
}

.filter-form-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-item .label {
  font-size: 13px;
  color: #606266;
  white-space: nowrap;
}

.table-card {
  background: #ffffff;
}

.bold-date {
  font-weight: bold;
  color: #1677ff;
}

.nurse-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.nurse-name {
  font-weight: 500;
  color: #303133;
}

.cell-time {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}

.text-success {
  color: #67c23a;
}

.text-warning {
  color: #e6a23c;
}

.text-muted {
  color: #909399;
}
</style>
