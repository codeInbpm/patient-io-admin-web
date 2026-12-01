<template>
  <div class="container">
    <div class="handle-box">
      <span class="label">当前病区视窗：</span>
      <el-select v-model="selectedWardId" placeholder="请选择病房" @change="fetchWardAllData" style="width: 240px;">
        <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
      </el-select>
      <el-button type="primary" icon="Refresh" @click="fetchWardAllData">刷新床位与分配</el-button>
      <span class="tip-text">💡 护士长全景管理：直观查看全病区床位病患由谁负责，可直接在表格下拉中指派与调换责任护士</span>
    </div>

    <!-- 1. 顶部：在岗护士工作量负荷看板卡片 -->
    <div class="nurse-stat-row">
      <div class="stat-badge-title" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
        <div>
          在岗责任护士管床负荷统计（{{ includeCrossWardNurses ? '全院在岗' : '本病区在岗' }} {{ activeNurseList.length }} 人）
          <span class="load-threshold-tip">建议上限 {{ MAX_NURSE_LOAD }} 人/班，超限将触发二次确认</span>
        </div>
        <div style="display: flex; align-items: center; gap: 14px;">
          <el-checkbox v-model="onlyTodayScheduled" size="small">
            只看今日排班在岗（{{ todayScheduledNurseIds.size }} 人）
          </el-checkbox>
          <el-checkbox v-model="includeCrossWardNurses" size="small" @change="fetchNurses">
            包含跨病区支援护士
          </el-checkbox>
        </div>
      </div>
      <div class="nurse-cards" v-if="displayNurseList.length > 0">
        <el-card
          v-for="nurse in displayNurseList"
          :key="nurse.id"
          shadow="hover"
          class="nurse-card"
          :class="{
            'card-highlight': getNursePatientCount(nurse.id) > 0 && getNursePatientCount(nurse.id) <= MAX_NURSE_LOAD,
            'card-overload': getNursePatientCount(nurse.id) > MAX_NURSE_LOAD
          }"
        >
          <div class="n-name">
            {{ nurse.realName }} <span class="n-job">({{ nurse.jobNumber }})</span>
            <el-tag v-if="todayScheduledNurseIds.has(nurse.id)" type="success" size="small" effect="plain" style="margin-left: 4px;">今日当班</el-tag>
            <el-tag v-if="getNursePatientCount(nurse.id) > MAX_NURSE_LOAD" type="danger" size="small" effect="dark" style="margin-left: 4px;">超负荷</el-tag>
          </div>
          <div class="n-count">
            负责病患：<strong>{{ getNursePatientCount(nurse.id) }}</strong> 人
            <span class="n-bed">（{{ getNurseBedCount(nurse.id) }} 张床）</span>
          </div>
        </el-card>
      </div>
    </div>

    <!-- 2. 筛选过滤工具栏 -->
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" class="filter-form">
        <el-form-item label="责任护士：">
          <el-select v-model="filterNurseId" placeholder="全部护士" clearable style="width: 170px;">
            <el-option label="全部护士" value="" />
            <el-option label="⚠️ 未指派护士" :value="-1" />
            <el-option
              v-for="n in activeNurseList"
              :key="n.id"
              :label="`${n.realName} (${n.jobNumber})`"
              :value="n.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="分配状态：">
          <el-select v-model="filterAssignStatus" placeholder="全部状态" clearable style="width: 150px;">
            <el-option label="全部状态" value="" />
            <el-option label="已责任包干" value="ASSIGNED" />
            <el-option label="⚠️ 尚未指派" value="UNASSIGNED" />
            <el-option label="空床待收治" value="EMPTY" />
          </el-select>
        </el-form-item>

        <el-form-item label="床位状态：">
          <el-select v-model="filterOccupiedStatus" placeholder="全部床位" clearable style="width: 130px;">
            <el-option label="全部床位" value="" />
            <el-option label="🔴 已占用" value="OCCUPIED" />
            <el-option label="🟢 空床" value="EMPTY" />
          </el-select>
        </el-form-item>

        <el-form-item label="快捷搜索：">
          <el-input
            v-model="searchKeyword"
            placeholder="搜索床位号/病患姓名/住院号"
            clearable
            prefix-icon="Search"
            style="width: 250px;"
          />
        </el-form-item>

        <el-form-item>
          <el-button @click="resetFilters">重置</el-button>
          <span class="filter-result-tip">
            筛选结果：共 <strong>{{ filteredBedRows.length }}</strong> 张床位
          </span>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 3. 主体：全病区【床位 - 住院病患 - 责任护士】全景对照与指派表 -->
    <el-card shadow="never" style="margin-top: 16px;">
      <template #header>
        <div class="table-header">
          <div class="header-left-group">
            <span>病区床位病患与责任护士分配对照表</span>
            <el-tag type="info">全病区共 {{ bedTableList.length }} 张床位，当前已收治 {{ inPatientCount }} 位病患</el-tag>
          </div>
          <div class="batch-bar">
            <el-button size="small" plain @click="selectAllUnassigned">勾选未指派床位</el-button>
            <el-tag v-if="selectedRows.length > 0" type="primary" effect="plain">已选 {{ selectedRows.length }} 位病患</el-tag>
            <el-select
              v-model="batchNurseId"
              placeholder="批量指派给护士"
              size="small"
              clearable
              style="width: 180px;"
            >
              <el-option
                v-for="nurse in activeNurseList"
                :key="nurse.id"
                :label="`${nurse.realName}（当前 ${getNursePatientCount(nurse.id)} 人）`"
                :value="nurse.id"
              />
            </el-select>
            <el-button
              v-perm="'assignment:manage'"
              type="primary"
              size="small"
              :disabled="selectedRows.length === 0 || !batchNurseId"
              :loading="batchSubmitting"
              @click="handleBatchAssign"
            >
              批量指派
            </el-button>
            <TableToolbar
              :columns="assignColumns"
              v-model:density="tableDensity"
              v-model:visible-cols="visibleCols"
              @reset="resetCols"
            />
          </div>
        </div>
      </template>

      <el-table
        ref="tableRef"
        :data="pagedBedRows"
        :size="tableDensity"
        border
        stripe
        class="table"
        empty-text="没有符合筛选条件的床位分配数据"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="46" align="center" :selectable="isRowSelectable" fixed="left" />
        <el-table-column v-if="isColVisible('roomNo')" prop="roomNo" label="所属房间" width="110" align="center">
          <template #default="{ row }">
            <el-tag effect="plain" type="info">{{ row.roomNo || '-' }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="bedNo" label="床位编号" width="110" align="center" fixed="left">
          <template #default="{ row }">
            <el-tag :type="row.isOccupied ? 'danger' : 'info'" size="default" effect="dark">
              {{ row.bedNo }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="patientName" label="在床病患姓名" width="130">
          <template #default="{ row }">
            <span v-if="row.isOccupied && row.patientName" class="font-bold text-blue">
              {{ row.patientName }}
            </span>
            <span v-else-if="row.isOccupied" class="text-orange font-bold">
              在床收治患者
            </span>
            <span v-else class="text-gray">空床待收治</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('hospitalNo')" prop="hospitalNo" label="住院号" width="140">
          <template #default="{ row }">
            {{ row.hospitalNo || '-' }}
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('genderAge')" prop="genderAge" label="性别/年龄" width="110" align="center">
          <template #default="{ row }">
            <span v-if="row.isOccupied && row.gender">
              {{ row.gender === 1 ? '男' : '女' }} / {{ row.age }}岁
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('diagnosis')" prop="diagnosis" label="主要临床诊断" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.diagnosis || '-' }}
          </template>
        </el-table-column>

        <!-- 关键核心列：固定右侧，防止横向滚动找不到指派框 -->
        <el-table-column label="当前负责护士（调整需确认）" width="250" fixed="right">
          <template #default="{ row }">
            <el-select
              v-model="row.assignedNurseId"
              placeholder="指派责任护士"
              :disabled="!row.isOccupied"
              @change="(val: number) => handleAssignChange(row, val)"
              style="width: 100%;"
            >
              <el-option
                v-for="nurse in activeNurseList"
                :key="nurse.id"
                :label="`${nurse.realName} (${nurse.jobNumber})`"
                :value="nurse.id"
              />
            </el-select>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('assignStatus')" label="分配状态" width="115" align="center" fixed="right">
          <template #default="{ row }">
            <template v-if="!row.isOccupied">
              <el-tag type="info">空床</el-tag>
            </template>
            <template v-else-if="row.assignedNurseId">
              <el-tag type="success">已指派</el-tag>
            </template>
            <template v-else>
              <el-tag type="danger">尚未指派</el-tag>
            </template>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager-bar" v-if="filteredBedRows.length > 0">
        <span class="pager-info">共 {{ filteredBedRows.length }} 张床位</span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="filteredBedRows.length"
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
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '../../utils/request';
import { useWardStore } from '../../store/ward';
import { useTablePrefs, type TableColumnDef } from '../../utils/tablePrefs';
import TableToolbar from '../../components/TableToolbar.vue';

const assignColumns: TableColumnDef[] = [
  { key: 'roomNo', label: '所属房间' },
  { key: 'hospitalNo', label: '住院号' },
  { key: 'genderAge', label: '性别/年龄' },
  { key: 'diagnosis', label: '主要临床诊断' },
  { key: 'assignStatus', label: '分配状态' }
];
const { density: tableDensity, visibleCols, isColVisible, resetCols } = useTablePrefs('assignment_list', assignColumns);

const currentPage = ref(1);
const pageSize = ref(20);
const pagedBedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredBedRows.value.slice(start, start + pageSize.value);
});

const MAX_NURSE_LOAD = 8;
const route = useRoute();
const wardStore = useWardStore();

const tableRef = ref<any>(null);
const selectedRows = ref<any[]>([]);
const batchNurseId = ref<number | undefined>(undefined);
const batchSubmitting = ref(false);
const includeCrossWardNurses = ref(false);

const wardList = ref<any[]>([]);
const selectedWardId = ref<number | null>(null);

const activeNurseList = ref<any[]>([]);
const bedTableList = ref<any[]>([]);

// 筛选条件
const filterNurseId = ref<number | string>('');
const filterAssignStatus = ref('');
const filterOccupiedStatus = ref('');
const searchKeyword = ref('');

const resetFilters = () => {
  filterNurseId.value = '';
  filterAssignStatus.value = '';
  filterOccupiedStatus.value = '';
  searchKeyword.value = '';
};

const inPatientCount = computed(() => {
  return bedTableList.value.filter(b => b.isOccupied).length;
});

// 计算某个护士负责的病患数量和床位数
const getNursePatientCount = (nurseId: number) => {
  return bedTableList.value.filter(b => b.isOccupied && b.assignedNurseId === nurseId).length;
};
const getNurseBedCount = (nurseId: number) => {
  return bedTableList.value.filter(b => b.assignedNurseId === nurseId).length;
};

// 筛选后的列表
const filteredBedRows = computed(() => {
  return bedTableList.value.filter(row => {
    // 责任护士筛选
    if (filterNurseId.value !== '') {
      if (filterNurseId.value === -1) {
        // 未指派护士且已占用
        if (!row.isOccupied || row.assignedNurseId) return false;
      } else {
        if (row.assignedNurseId !== filterNurseId.value) return false;
      }
    }

    // 分配状态筛选
    if (filterAssignStatus.value) {
      if (filterAssignStatus.value === 'ASSIGNED' && (!row.isOccupied || !row.assignedNurseId)) return false;
      if (filterAssignStatus.value === 'UNASSIGNED' && (!row.isOccupied || row.assignedNurseId)) return false;
      if (filterAssignStatus.value === 'EMPTY' && row.isOccupied) return false;
    }

    // 床位占用状态
    if (filterOccupiedStatus.value) {
      if (filterOccupiedStatus.value === 'OCCUPIED' && !row.isOccupied) return false;
      if (filterOccupiedStatus.value === 'EMPTY' && row.isOccupied) return false;
    }

    // 模糊搜索
    if (searchKeyword.value.trim()) {
      const kw = searchKeyword.value.trim().toLowerCase();
      const matchBed = (row.bedNo || '').toLowerCase().includes(kw);
      const matchPatient = (row.patientName || '').toLowerCase().includes(kw);
      const matchHosp = (row.hospitalNo || '').toLowerCase().includes(kw);
      if (!matchBed && !matchPatient && !matchHosp) return false;
    }

    return true;
  });
});

const fetchWards = async () => {
  const res = await wardStore.loadWards();
  wardList.value = res;
  if (res && res.length > 0) {
    const qWard = Number(route.query.wardId || 0);
    if (qWard && res.some((w: any) => w.id === qWard)) {
      selectedWardId.value = qWard;
      wardStore.setWard(qWard);
    } else {
      selectedWardId.value = wardStore.effectiveWardId || res[0].id;
    }
    await fetchWardAllData();
  }
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || wardStore.effectiveWardId;
    if (next && next !== selectedWardId.value && wardList.value.some((w: any) => w.id === next)) {
      selectedWardId.value = next;
      fetchWardAllData();
    }
  }
);

watch(selectedWardId, (wid) => {
  if (wid && wid !== wardStore.selectedWardId) {
    wardStore.setWard(wid);
  }
});

const onlyTodayScheduled = ref(false);
const todayScheduledNurseIds = ref<Set<number>>(new Set());

const displayNurseList = computed(() => {
  if (!onlyTodayScheduled.value || todayScheduledNurseIds.value.size === 0) {
    return activeNurseList.value;
  }
  return activeNurseList.value.filter((n: any) => todayScheduledNurseIds.value.has(n.id));
});

const fetchTodaySchedule = async () => {
  todayScheduledNurseIds.value = new Set();
  if (!selectedWardId.value) return;
  try {
    const d = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const res = (await request.get('/admin/schedule/week', {
      params: { wardId: selectedWardId.value, startDate: today, endDate: today }
    })) as any;
    const ids = new Set<number>();
    const list = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
    list.forEach((item: any) => {
      if (item.nurseId && item.shiftCode && item.shiftCode !== 'OFF' && item.shiftCode !== 'REST') {
        ids.add(Number(item.nurseId));
      }
    });
    todayScheduledNurseIds.value = ids;
  } catch {
    // 排班拉取失败不影响主分配流程
  }
};

const fetchNurses = async () => {
  if (includeCrossWardNurses.value || !selectedWardId.value) {
    const res = (await request.get('/nurses/manage-list')) as any;
    activeNurseList.value = (Array.isArray(res) ? res : []).filter((n: any) => n.status === 1);
  } else {
    const res = (await request.get('/nurses/options', {
      params: { wardId: selectedWardId.value }
    })) as any;
    activeNurseList.value = (Array.isArray(res) ? res : []).filter((n: any) => n.status === undefined || n.status === 1);
  }
};

// 获取床位病患分配全量数据（使用 visual-matrix 保证床位+病患+护士一体化返回）
const fetchWardAllData = async () => {
  if (!selectedWardId.value) return;

  const [visualBeds] = await Promise.all([
    request.get(`/beds/visual-matrix/${selectedWardId.value}`) as Promise<any>,
    fetchNurses(),
    fetchTodaySchedule()
  ]);

  bedTableList.value = visualBeds.map((b: any) => {
    // 优先使用后端返回的 assignedNurseId，或者根据 assignedNurseName 查找
    let nurseId = b.assignedNurseId;
    if (!nurseId && b.assignedNurseName) {
      const found = activeNurseList.value.find(n => n.realName === b.assignedNurseName);
      if (found) nurseId = found.id;
    }

    return {
      bedId: b.bedId,
      roomNo: b.roomNo,
      bedNo: b.bedNo,
      isOccupied: b.status === 1,
      patientId: b.patientId,
      patientName: b.patientName || '',
      hospitalNo: b.hospitalNo || '',
      gender: b.gender,
      age: b.age,
      diagnosis: b.diagnosis || '',
      assignedNurseId: nurseId,
      prevAssignedNurseId: nurseId,
      assignedNurseName: b.assignedNurseName || ''
    };
  });
  selectedRows.value = [];
};

const isRowSelectable = (row: any) => Boolean(row.isOccupied && row.patientId);

const onSelectionChange = (rows: any[]) => {
  selectedRows.value = rows;
};

const selectAllUnassigned = () => {
  if (!tableRef.value) return;
  tableRef.value.clearSelection();
  const targets = filteredBedRows.value.filter((r: any) => r.isOccupied && r.patientId && !r.assignedNurseId);
  if (targets.length === 0) {
    ElMessage.info('当前筛选范围内没有未指派责任护士的在床病患');
    return;
  }
  targets.forEach((r: any) => tableRef.value.toggleRowSelection(r, true));
};

// 单行调整责任护士：增加确认与负荷超限提示，取消则还原原值
const handleAssignChange = async (row: any, nurseId: number) => {
  if (!row.patientId) {
    row.assignedNurseId = row.prevAssignedNurseId;
    ElMessage.warning('当前床位尚未绑定在院病患，无需分配责任护士');
    return;
  }
  if (nurseId === row.prevAssignedNurseId) return;

  const targetNurse = activeNurseList.value.find((n) => n.id === nurseId);
  const currentLoad = getNursePatientCount(nurseId);
  const afterLoad = currentLoad + 1;
  const overload = afterLoad > MAX_NURSE_LOAD;

  const msg = overload
    ? `护士【${targetNurse?.realName || ''}】当前已负责 ${currentLoad} 位病患，本次指派后将达到 ${afterLoad} 人（超过建议上限 ${MAX_NURSE_LOAD} 人）。仍确认将【${row.bedNo}】${row.patientName} 指派给该护士吗？`
    : `确认将【${row.bedNo}】${row.patientName} 的责任护士指派为【${targetNurse?.realName || ''}】？`;

  try {
    await ElMessageBox.confirm(msg, overload ? '超负荷指派二次确认' : '确认指派责任护士', {
      type: overload ? 'warning' : 'info',
      confirmButtonText: overload ? '仍要指派' : '确认指派',
      cancelButtonText: '取消'
    });
  } catch {
    row.assignedNurseId = row.prevAssignedNurseId;
    return;
  }

  try {
    await request.post('/patients/assign-nurse', {
      patientId: row.patientId,
      nurseId
    });
    ElMessage.success(`已将【${row.bedNo}】${row.patientName} 指派给 ${targetNurse?.realName || ''}`);
    await fetchWardAllData();
  } catch (e: any) {
    row.assignedNurseId = row.prevAssignedNurseId;
    console.error(e);
  }
};

// 批量指派责任护士（含负荷超限二次确认）
const handleBatchAssign = async () => {
  if (selectedRows.value.length === 0 || !batchNurseId.value) return;
  const targetNurse = activeNurseList.value.find((n) => n.id === batchNurseId.value);
  const todo = selectedRows.value.filter((r) => r.patientId && r.assignedNurseId !== batchNurseId.value);
  if (todo.length === 0) {
    ElMessage.info('所选病患已全部指派给该护士');
    return;
  }

  const currentLoad = getNursePatientCount(batchNurseId.value);
  const afterLoad = currentLoad + todo.length;
  const overload = afterLoad > MAX_NURSE_LOAD;

  const msg = overload
    ? `护士【${targetNurse?.realName || ''}】当前已负责 ${currentLoad} 位病患，本次批量指派 ${todo.length} 人后将达到 ${afterLoad} 人（超过建议上限 ${MAX_NURSE_LOAD} 人）。确认继续批量指派？`
    : `确认将选中的 ${todo.length} 位病患批量指派给【${targetNurse?.realName || ''}】？`;

  try {
    await ElMessageBox.confirm(msg, overload ? '超负荷批量指派确认' : '确认批量指派', {
      type: overload ? 'warning' : 'info',
      confirmButtonText: overload ? '仍要批量指派' : '确认批量指派',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }

  batchSubmitting.value = true;
  let ok = 0;
  let fail = 0;
  try {
    for (const row of todo) {
      try {
        await request.post('/patients/assign-nurse', {
          patientId: row.patientId,
          nurseId: batchNurseId.value
        });
        ok++;
      } catch {
        fail++;
      }
    }
    if (fail === 0) {
      ElMessage.success(`批量指派完成：共 ${ok} 位病患已指派给 ${targetNurse?.realName || ''}`);
    } else {
      ElMessage.warning(`批量指派部分完成：成功 ${ok} 位，失败 ${fail} 位`);
    }
    batchNurseId.value = undefined;
    await fetchWardAllData();
  } finally {
    batchSubmitting.value = false;
  }
};

onMounted(() => {
  fetchWards();
});
</script>

<style scoped>
.handle-box {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.label {
  font-size: 14px;
  color: #374151;
}
.tip-text {
  font-size: 13px;
  color: #6b7280;
}

.nurse-stat-row {
  margin-bottom: 16px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px 16px;
}
.stat-badge-title {
  font-size: 14px;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 10px;
}
.nurse-cards {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.nurse-card {
  width: 190px;
  background: #ffffff;
  border-radius: 6px;
  transition: all 0.2s;
}
.card-highlight {
  border-left: 4px solid #3b82f6;
}
.card-overload {
  border-left: 4px solid #ef4444;
  background: #fef2f2;
}
.load-threshold-tip {
  font-size: 12px;
  font-weight: 400;
  color: #64748b;
  margin-left: 6px;
}
.header-left-group {
  display: flex;
  align-items: center;
  gap: 10px;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}
.pager-info {
  font-size: 12px;
  color: #64748b;
}
.n-name {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}
.n-job {
  font-size: 12px;
  color: #64748b;
  font-weight: normal;
}
.n-count {
  margin-top: 6px;
  font-size: 13px;
  color: #475569;
}
.n-bed {
  font-size: 12px;
  color: #94a3b8;
}

.filter-card {
  margin-bottom: 16px;
  background-color: #fafbfc;
}
.filter-form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}
.filter-result-tip {
  margin-left: 14px;
  font-size: 13px;
  color: #6b7280;
}

.table-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.table {
  width: 100%;
}
.font-bold {
  font-weight: bold;
}
.text-blue {
  color: #2563eb;
}
.text-orange {
  color: #f59e0b;
}
.text-gray {
  color: #9ca3af;
}
</style>
