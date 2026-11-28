<template>
  <div class="drug-container">
    <!-- 顶部统计 + 操作 -->
    <el-card class="filter-card" shadow="never">
      <div class="filter-header">
        <div class="page-title-box">
          <span class="page-title">补液药品字典</span>
          <span class="page-sub">护士端补液录入的联想词库，纯本地自维护，不依赖 HIS</span>
        </div>
        <div class="quick-actions">
          <el-button :icon="Refresh" @click="fetchAll">刷新</el-button>
          <el-button type="warning" plain :icon="MagicStick" @click="openMerge">合并重复项</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增药品</el-button>
        </div>
      </div>

      <!-- 状态胶囊既是统计，也是唯一的状态筛选入口，点一下即按该状态查询 -->
      <div class="stat-capsule">
        <button
          v-for="opt in statusOptions"
          :key="opt.value"
          type="button"
          class="stat-chip"
          :class="[`tone-${opt.tone}`, { active: statusFilter === opt.value }]"
          @click="pickStatus(opt.value)"
        >
          <span class="chip-label">{{ opt.label }}</span>
          <strong class="chip-num">{{ opt.count }}</strong>
        </button>
        <span class="stat-chip tone-alert is-static" title="高警示药品被护士选中时会强制二次确认，不计入状态筛选">
          <span class="chip-label">高警示</span>
          <strong class="chip-num">{{ stat.alertCount }}</strong>
        </span>
        <span v-if="statusFilter !== -1" class="stat-filter-tip">
          <el-icon><Filter /></el-icon>
          正在按「{{ currentStatusLabel }}」过滤
          <el-button link type="primary" size="small" @click="pickStatus(-1)">看全部</el-button>
        </span>
      </div>

      <div class="filter-form-row">
        <div class="filter-item">
          <span class="label">关键词:</span>
          <el-input
            v-model="keyword"
            placeholder="药名 / 别名 / 拼音首字母，如 tbqs"
            clearable
            style="width: 260px"
            :prefix-icon="Search"
            @clear="handleSearch"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="filter-item buttons">
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="RefreshLeft" @click="resetFilters">重置</el-button>
        </div>
      </div>
    </el-card>

    <!-- 列表 -->
    <el-card class="table-card" shadow="never">
      <div class="batch-bar">
        <span class="selected-tip">
          已选 <strong>{{ selectedRows.length }}</strong> 条
        </span>
        <el-button
          size="small"
          type="success"
          plain
          :disabled="!selectedRows.length"
          @click="batchStatus(1)"
        >
          批量确认启用
        </el-button>
        <el-button
          size="small"
          type="warning"
          plain
          :disabled="!selectedRows.length"
          @click="batchStatus(2)"
        >
          批量停用
        </el-button>
        <span class="batch-hint">待确认表示规格来自候选数据、尚未人工核对过</span>
      </div>

      <el-table
        ref="tableRef"
        :data="list"
        v-loading="loading"
        border
        stripe
        style="width: 100%"
        empty-text="没有匹配的药品，可点右上角新增"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="46" align="center" />

        <el-table-column label="药品名称" min-width="220">
          <template #default="{ row }">
            <div class="name-cell">
              <span :class="['drug-name', row.status === 2 ? 'drug-name-off' : '']">
                {{ row.genericName }}
              </span>
              <el-tag v-if="row.highAlert === 1" type="danger" size="small" effect="dark">高警示</el-tag>
              <el-tag v-if="row.pending" type="warning" size="small">待确认</el-tag>
            </div>
            <div class="name-sub" v-if="row.tradeName">商品名：{{ row.tradeName }}</div>
          </template>
        </el-table-column>

        <el-table-column prop="spec" label="规格" min-width="170">
          <template #default="{ row }">
            <span v-if="row.spec">{{ row.spec }}</span>
            <span v-else class="text-gray">未填规格</span>
          </template>
        </el-table-column>

        <el-table-column label="别名 / 检索词" min-width="180">
          <template #default="{ row }">
            <span v-if="row.aliasNames">{{ row.aliasNames }}</span>
            <span v-else class="text-gray">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="pinyinInitial" label="拼音首字母" width="120" align="center">
          <template #default="{ row }">
            <code v-if="row.pinyinInitial" class="pinyin-code">{{ row.pinyinInitial }}</code>
            <span v-else class="text-gray">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="useCount" label="使用次数" width="100" align="center">
          <template #default="{ row }">
            <span>{{ row.useCount || 0 }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.status === 1" type="success" size="small">已启用</el-tag>
            <el-tag v-else-if="row.status === 0" type="warning" size="small">待确认</el-tag>
            <el-tag v-else type="info" size="small">已停用</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="190" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link :type="row.status === 2 ? 'success' : 'warning'" @click="toggleStatus(row)">
              {{ row.status === 2 ? '启用' : '停用' }}
            </el-button>
            <el-button link type="danger" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager-row">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="size"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          background
          @current-change="fetchList"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>

    <!-- 新增 / 编辑 -->
    <el-dialog
      v-model="dialogVisible"
      :title="form.id ? '编辑药品' : '新增药品'"
      width="560px"
      :close-on-click-modal="false"
    >
      <el-form :model="form" label-width="96px">
        <el-form-item label="药品名称" required>
          <el-input v-model="form.genericName" placeholder="如 注射用头孢曲松钠（保存后自动生成拼音）" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="form.spec" placeholder="如 0.9% 250ml:2.25g、1g（只写包装规格，不写这袋给多少）" />
        </el-form-item>
        <el-form-item label="别名">
          <el-input v-model="form.aliasNames" placeholder="选填，英文逗号分隔，如 生理盐水,NS,头孢曲松" />
        </el-form-item>
        <el-form-item label="商品名">
          <el-input v-model="form.tradeName" placeholder="选填，如 罗氏芬" />
        </el-form-item>
        <el-form-item label="剂型">
          <el-select
            v-model="form.dosageForm"
            placeholder="选择剂型或直接输入"
            allow-create
            filterable
            clearable
            style="width: 100%"
          >
            <el-option v-for="o in dictOptions('drug_dosage_form')" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="单位">
          <el-select
            v-model="form.unit"
            placeholder="选择单位或直接输入"
            allow-create
            filterable
            clearable
            style="width: 100%"
          >
            <el-option v-for="o in dictOptions('drug_unit')" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="默认剂量">
          <el-input v-model="form.defaultDose" placeholder="选填，如 2g" />
        </el-form-item>
        <el-form-item label="给药途径">
          <el-select
            v-model="form.route"
            placeholder="选择给药途径或直接输入"
            allow-create
            filterable
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="o in dictOptions('drug_route')"
              :key="o.value"
              :label="`${o.label} (${o.value})`"
              :value="o.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="高警示">
          <el-switch v-model="form.isHighAlert" :active-value="1" :inactive-value="0" />
          <span class="form-hint">开启后护士端选中时会强制二次确认</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 重复药品归并：先预览再执行 -->
    <el-dialog v-model="mergeVisible" title="合并重复药品" width="860px" :close-on-click-modal="false">
      <div v-loading="mergeLoading">
        <el-alert
          v-if="mergeData.duplicateCount > 0"
          type="warning"
          show-icon
          :closable="false"
          style="margin-bottom: 12px"
          :title="`发现 ${mergeData.groupCount} 组重复，共 ${mergeData.duplicateCount} 条`"
        >
          <template #default>
            判定规则：通用名相同、且规格归一化后相同（忽略大小写、全角半角、空格、中文单位、克与毫克、OCR 把 l 认成 1）。
            保留每组的启用项，其余**停用不删除**，护士端立即不再列出；使用次数会累加到保留项。
          </template>
        </el-alert>

        <el-empty v-if="!mergeLoading && mergeData.duplicateCount === 0" description="没有发现重复药品，药品库很干净" />

        <el-table v-else :data="mergeData.groups" border size="small" max-height="460">
          <el-table-column prop="genericName" label="通用名" min-width="150" />
          <el-table-column label="归一规格" width="190">
            <template #default="{ row }">
              <code class="norm-code">{{ row.normSpec || '(空规格)' }}</code>
            </template>
          </el-table-column>
          <el-table-column label="保留" min-width="200">
            <template #default="{ row }">
              <div class="keep-cell">
                <span>{{ row.keep.spec || '未填规格' }}</span>
                <el-tag v-if="row.keep.status === 1" type="success" size="small">已启用</el-tag>
                <el-tag v-else type="warning" size="small">待确认</el-tag>
                <span class="use-tip">用过 {{ row.keep.useCount || 0 }} 次</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="将被停用" min-width="240">
            <template #default="{ row }">
              <div class="dup-cell">
                <span v-for="d in row.duplicates" :key="d.id" class="dup-item">
                  {{ d.spec || '未填规格' }}
                  <em v-if="d.status === 1">已启用</em>
                  <em v-else-if="d.status === 0">待确认</em>
                </span>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <template #footer>
        <el-button @click="mergeVisible = false">取消</el-button>
        <el-button
          type="warning"
          :loading="merging"
          :disabled="mergeData.duplicateCount === 0"
          @click="doMerge"
        >
          确认归并（停用 {{ mergeData.duplicateCount }} 条）
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Search, Refresh, RefreshLeft, MagicStick, Filter } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useDict } from '../../utils/dict';

const { options: dictOptions } = useDict('drug_dosage_form', 'drug_unit', 'drug_route');

interface DrugRow {
  id: number;
  genericName: string;
  tradeName?: string;
  aliasNames?: string;
  spec?: string;
  dosageForm?: string;
  unit?: string;
  defaultDose?: string;
  route?: string;
  highAlert: number;
  pinyinInitial?: string;
  status: number;
  pending: boolean;
  useCount?: number;
}

const list = ref<DrugRow[]>([]);
const total = ref(0);
const page = ref(1);
const size = ref(20);
const keyword = ref('');
const statusFilter = ref(-1);
const loading = ref(false);
const selectedRows = ref<DrugRow[]>([]);
const tableRef = ref();

const stat = reactive({
  total: 0,
  activeCount: 0,
  pendingCount: 0,
  disabledCount: 0,
  alertCount: 0
});

/* 状态胶囊：统计与筛选共用一套，避免页面上出现两份“已启用/待确认/已停用” */
const STATUS_META = [
  { value: -1, label: '全部', tone: 'all', countKey: 'total' },
  { value: 1, label: '已启用', tone: 'active', countKey: 'activeCount' },
  { value: 0, label: '待确认', tone: 'pending', countKey: 'pendingCount' },
  { value: 2, label: '已停用', tone: 'disabled', countKey: 'disabledCount' }
] as const;

const statusOptions = computed(() =>
  STATUS_META.map((o) => ({ ...o, count: (stat as any)[o.countKey] as number }))
);

const currentStatusLabel = computed(
  () => STATUS_META.find((o) => o.value === statusFilter.value)?.label || '全部'
);

const pickStatus = (value: number) => {
  if (statusFilter.value === value) return;
  statusFilter.value = value;
  page.value = 1;
  fetchList();
};

const dialogVisible = ref(false);
const saving = ref(false);
const form = reactive({
  id: null as number | null,
  genericName: '',
  spec: '',
  aliasNames: '',
  tradeName: '',
  dosageForm: '',
  unit: '',
  defaultDose: '',
  route: '',
  isHighAlert: 0
});

const fetchList = async () => {
  loading.value = true;
  try {
    // status 只在选中具体状态时下发，-1 表示全部（不要让后端收到 -1 之外的怪值）
    const params: Record<string, any> = {
      kw: keyword.value.trim(),
      page: page.value,
      size: size.value
    };
    if (statusFilter.value !== -1) {
      params.status = statusFilter.value;
    }
    const data = (await request.get('/dict/drugs/library', { params })) as any;
    list.value = (data && data.list) || [];
    total.value = (data && data.total) || 0;
    // 删掉本页最后一条后自动回退一页，别停在空白页
    if (!list.value.length && total.value > 0 && page.value > 1) {
      page.value -= 1;
      await fetchList();
    }
  } catch (e) {
    list.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
};

const fetchStats = async () => {
  try {
    const data = (await request.get('/dict/drugs/stats')) as any;
    Object.assign(stat, {
      total: data?.total || 0,
      activeCount: data?.activeCount || 0,
      pendingCount: data?.pendingCount || 0,
      disabledCount: data?.disabledCount || 0,
      alertCount: data?.alertCount || 0
    });
  } catch (e) {
    // 统计失败不影响列表使用
  }
};

const fetchAll = () => {
  fetchList();
  fetchStats();
};

const handleSearch = () => {
  page.value = 1;
  fetchList();
};

const resetFilters = () => {
  keyword.value = '';
  statusFilter.value = -1;
  page.value = 1;
  fetchList();
};

const handleSizeChange = () => {
  page.value = 1;
  fetchList();
};

const onSelectionChange = (rows: DrugRow[]) => {
  selectedRows.value = rows;
};

const openCreate = () => {
  Object.assign(form, {
    id: null,
    genericName: '',
    spec: '',
    aliasNames: '',
    tradeName: '',
    dosageForm: '',
    unit: '',
    defaultDose: '',
    route: '',
    isHighAlert: 0
  });
  dialogVisible.value = true;
};

const openEdit = (row: DrugRow) => {
  Object.assign(form, {
    id: row.id,
    genericName: row.genericName || '',
    spec: row.spec || '',
    aliasNames: row.aliasNames || '',
    tradeName: row.tradeName || '',
    dosageForm: row.dosageForm || '',
    unit: row.unit || '',
    defaultDose: row.defaultDose || '',
    route: row.route || '',
    isHighAlert: row.highAlert === 1 ? 1 : 0
  });
  dialogVisible.value = true;
};

const submit = async () => {
  if (!form.genericName.trim()) {
    ElMessage.warning('请填写药品通用名');
    return;
  }
  saving.value = true;
  try {
    await request.post('/dict/drugs', {
      id: form.id,
      genericName: form.genericName.trim(),
      spec: form.spec.trim(),
      aliasNames: form.aliasNames.trim(),
      tradeName: form.tradeName.trim(),
      dosageForm: form.dosageForm.trim(),
      unit: form.unit.trim(),
      defaultDose: form.defaultDose.trim(),
      route: form.route.trim(),
      isHighAlert: form.isHighAlert
    });
    ElMessage.success(form.id ? '已保存修改' : '已新增，护士端可立即检索到');
    dialogVisible.value = false;
    fetchAll();
  } catch (e) {
    // request 层已提示
  } finally {
    saving.value = false;
  }
};

const toggleStatus = async (row: DrugRow) => {
  const next = row.status === 2 ? 1 : 2;
  try {
    await request.put(`/dict/drugs/${row.id}/status`, null, { params: { status: next } });
    ElMessage.success(next === 2 ? '已停用，护士端不再检索到' : '已启用');
    // 当前若正按状态筛选，改完状态的行应该立刻从列表里消失，所以整页重拉
    fetchAll();
  } catch (e) {
    // ignore
  }
};

const batchStatus = async (status: number) => {
  const ids = selectedRows.value.map((r) => r.id);
  if (!ids.length) return;
  const label = status === 1 ? '确认启用' : '停用';
  try {
    await ElMessageBox.confirm(
      `确定对选中的 ${ids.length} 条药品执行「${label}」吗？`,
      '批量操作',
      { type: 'warning' }
    );
  } catch (e) {
    return;
  }
  try {
    await request.put('/dict/drugs/batch-status', { ids, status });
    ElMessage.success(`已${label} ${ids.length} 条`);
    tableRef.value?.clearSelection();
    fetchAll();
  } catch (e) {
    // ignore
  }
};

const removeRow = async (row: DrugRow) => {  try {
    await ElMessageBox.confirm(
      `确定删除「${row.genericName} ${row.spec || ''}」吗？历史补液记录已存药名快照，不受影响。`,
      '删除药品',
      { type: 'warning', confirmButtonText: '删除', confirmButtonClass: 'el-button--danger' }
    );
  } catch (e) {
    return;
  }
  try {
    await request.delete(`/dict/drugs/${row.id}`);
    ElMessage.success('已删除');
    fetchAll();
  } catch (e) {
    // ignore
  }
};

/* ---------- 重复药品归并 ---------- */
const mergeVisible = ref(false);
const mergeLoading = ref(false);
const merging = ref(false);
const mergeData = reactive({
  groupCount: 0,
  duplicateCount: 0,
  groups: [] as any[]
});

const openMerge = async () => {
  mergeVisible.value = true;
  mergeLoading.value = true;
  mergeData.groupCount = 0;
  mergeData.duplicateCount = 0;
  mergeData.groups = [];
  try {
    const data = (await request.get('/dict/drugs/merge-preview')) as any;
    mergeData.groupCount = data?.groupCount || 0;
    mergeData.duplicateCount = data?.duplicateCount || 0;
    mergeData.groups = data?.groups || [];
  } catch (e) {
    mergeVisible.value = false;
  } finally {
    mergeLoading.value = false;
  }
};

const doMerge = async () => {
  const count = mergeData.duplicateCount;
  try {
    await ElMessageBox.confirm(
      `将停用 ${count} 条重复药品，保留每组的启用项，使用次数累加到保留项。历史补液记录不受影响，停用的可在列表里重新启用。`,
      '确认归并',
      { type: 'warning', confirmButtonText: '确认归并' }
    );
  } catch (e) {
    return;
  }
  merging.value = true;
  try {
    const disabled = (await request.post('/dict/drugs/merge-duplicates')) as any;
    ElMessage.success(`已停用 ${disabled ?? count} 条重复药品`);
    mergeVisible.value = false;
    fetchAll();
  } catch (e) {
    // request 层已提示
  } finally {
    merging.value = false;
  }
};

onMounted(fetchAll);
</script>

<style scoped>
.drug-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-card {
  background-color: #fafbfc;
}

.filter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title-box {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  font-size: 17px;
  font-weight: 700;
  color: #1e293b;
}

.page-sub {
  font-size: 12px;
  color: #94a3b8;
}

.quick-actions {
  display: flex;
  gap: 10px;
}

.stat-capsule {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 14px;
}

/* 状态胶囊：既是统计数字，也是状态筛选按钮（全页唯一一套） */
.stat-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border: 1px solid #dbe3ee;
  border-radius: 999px;
  background: #fff;
  font-family: inherit;
  font-size: 13px;
  color: #64748b;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.stat-chip:hover {
  border-color: #a8c0f2;
  background: #f5f9ff;
}

.stat-chip.is-static,
.stat-chip.is-static:hover {
  cursor: default;
  border-color: #e6ebf3;
  background: #fff;
}

.chip-num {
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.tone-all .chip-num {
  color: #2563eb;
}
.tone-active .chip-num {
  color: #16a34a;
}
.tone-pending .chip-num {
  color: #d97706;
}
.tone-disabled .chip-num {
  color: #94a3b8;
}
.tone-alert .chip-num {
  color: #dc2626;
}

/* 选中态放最后，覆盖上面的数字颜色 */
.stat-chip.active {
  color: #fff;
  border-color: transparent;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
}
.stat-chip.active .chip-label,
.stat-chip.active .chip-num {
  color: #fff;
}
.tone-all.active {
  background: #2563eb;
}
.tone-active.active {
  background: #16a34a;
}
.tone-pending.active {
  background: #d97706;
}
.tone-disabled.active {
  background: #64748b;
}

.stat-filter-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 4px;
  font-size: 12px;
  color: #64748b;
}

.filter-form-row {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-item .label {
  font-size: 13px;
  color: #475569;
}

.batch-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed #e2e8f0;
  margin-bottom: 12px;
}

.selected-tip {
  font-size: 13px;
  color: #475569;
}

.selected-tip strong {
  color: #2563eb;
}

.batch-hint {
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.drug-name {
  font-weight: 600;
  color: #0f172a;
}

.drug-name-off {
  color: #b0b7c3;
  text-decoration: line-through;
}

.name-sub {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 2px;
}

.pinyin-code {
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  color: #475569;
  background: #f1f5f9;
  border-radius: 3px;
  padding: 1px 5px;
}

.text-gray {
  color: #b0b7c3;
}

.pager-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.form-hint {
  margin-left: 10px;
  font-size: 12px;
  color: #94a3b8;
}

.norm-code {
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  color: #475569;
  background: #f1f5f9;
  border-radius: 3px;
  padding: 2px 6px;
  word-break: break-all;
}

.keep-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.use-tip {
  font-size: 12px;
  color: #94a3b8;
}

.dup-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dup-item {
  font-size: 13px;
  color: #b45309;
}

.dup-item em {
  font-style: normal;
  font-size: 11px;
  color: #94a3b8;
  margin-left: 4px;
}
</style>
