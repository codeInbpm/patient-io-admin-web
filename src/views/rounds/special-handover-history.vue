<template>
  <div class="handover-history-container">
    <!-- 顶部标题与 Tab 切换 -->
    <el-card class="header-card" shadow="never">
      <div class="header-top">
        <div class="page-title-box">
          <span class="page-title">交接班历史清册</span>
          <el-tag type="info" effect="plain">
            全病区交接留痕 · 含小程序电子签名与床位移交记录
          </el-tag>
        </div>
        <div class="quick-actions">
          <el-button :icon="Document" @click="goToHandoverWorkbench">
            交班工作台
          </el-button>
          <el-button type="primary" :icon="Plus" @click="goToTodaySpecial">
            每日特殊事项簿
          </el-button>
        </div>
      </div>

      <el-tabs v-model="activeTab" class="history-tabs" @tab-change="handleTabChange">
        <el-tab-pane label="班次交接记录" name="shift" />
        <el-tab-pane label="每日特殊事项簿历史" name="special" />
      </el-tabs>

      <!-- Tab 1 筛选栏：班次交接记录 -->
      <div v-if="activeTab === 'shift'" class="filter-form-row">
        <div class="filter-item">
          <span class="label">病区:</span>
          <el-select
            v-model="currentWardId"
            placeholder="全部病区"
            clearable
            style="width: 210px"
            @change="handleShiftSearch(true)"
          >
            <el-option
              v-for="item in wardList"
              :key="item.id"
              :label="item.wardName"
              :value="item.id"
            />
          </el-select>
        </div>

        <div class="filter-item">
          <span class="label">状态:</span>
          <el-select
            v-model="shiftStatus"
            placeholder="全部状态"
            clearable
            style="width: 150px"
            @change="handleShiftSearch(true)"
          >
            <el-option label="全部状态" value="" />
            <el-option label="待接班签名" value="SUBMITTED" />
            <el-option label="已签名确认" value="CONFIRMED" />
            <el-option label="草稿中" value="DRAFT" />
          </el-select>
        </div>

        <div class="filter-item">
          <span class="label">护士/床号:</span>
          <el-input
            v-model="shiftKeyword"
            placeholder="搜交班人/接班人/床号"
            clearable
            style="width: 190px"
          />
        </div>

        <div class="filter-item buttons">
          <el-button type="primary" :icon="Search" @click="handleShiftSearch(true)">查询</el-button>
          <el-button :icon="Refresh" @click="resetShiftFilters">重置</el-button>
        </div>
      </div>

      <!-- Tab 2 筛选栏：每日特殊事项簿历史 -->
      <div v-else class="filter-form-row">
        <div class="filter-item">
          <span class="label">病区:</span>
          <el-select
            v-model="specialWardId"
            placeholder="选择病区"
            style="width: 210px"
            @change="handleSpecialSearch"
          >
            <el-option
              v-for="item in wardList"
              :key="item.id"
              :label="item.wardName"
              :value="item.id"
            />
          </el-select>
        </div>

        <div class="filter-item">
          <span class="label">交接日期:</span>
          <el-date-picker
            v-model="specialDateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 240px"
            @change="handleSpecialSearch"
          />
        </div>

        <div class="filter-item">
          <span class="label">状态:</span>
          <el-select
            v-model="specialStatusFilter"
            placeholder="全部状态"
            clearable
            style="width: 150px"
            @change="specialPage = 1"
          >
            <el-option label="全部状态" value="" />
            <el-option label="待接班签名" value="SUBMITTED_PENDING" />
            <el-option label="已接班确认" value="CONFIRMED" />
            <el-option label="草稿中" value="DRAFT" />
          </el-select>
        </div>

        <div class="filter-item buttons">
          <el-button type="primary" :icon="Search" @click="handleSpecialSearch">查询</el-button>
          <el-button :icon="Refresh" @click="resetSpecialFilters">重置</el-button>
        </div>
      </div>
    </el-card>

    <!-- Tab 1 列表：班次交接记录 -->
    <el-card v-if="activeTab === 'shift'" class="table-card" shadow="never">
      <el-table
        :data="filteredShiftList"
        v-loading="shiftLoading"
        border
        stripe
        style="width: 100%"
        empty-text="暂无班次交接记录"
      >
        <el-table-column label="交班日期 / 班次" width="175" align="center">
          <template #default="{ row }">
            <div class="date-shift-cell">
              <span class="bold-date">{{ row.shiftDate }}</span>
              <el-tag size="small" effect="plain" type="primary" style="margin-top: 4px">
                {{ row.shiftTypeLabel || row.shiftType }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="病区" min-width="140" align="center">
          <template #default="{ row }">
            <span>{{ row.wardName || getWardName(row.wardId) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="115" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.status === 'CONFIRMED'" type="success" effect="dark">
              已签名确认
            </el-tag>
            <el-tag v-else-if="row.status === 'SUBMITTED'" type="warning" effect="dark">
              待接班签名
            </el-tag>
            <el-tag v-else type="info">
              草稿中
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="交班护士" min-width="140" align="center">
          <template #default="{ row }">
            <div class="nurse-cell">
              <span class="nurse-name">{{ row.submitByName || '未提交' }}</span>
              <span class="cell-time" v-if="row.submitTime">{{ formatTime(row.submitTime) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="指定接班人" min-width="135" align="center" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.targetReceiverNames" class="target-receivers">
              {{ row.targetReceiverNames }}
            </span>
            <span v-else class="text-muted">未指定</span>
          </template>
        </el-table-column>

        <el-table-column label="实签接班人 / 电子签名" min-width="190" align="center">
          <template #default="{ row }">
            <div class="nurse-cell" v-if="row.status === 'CONFIRMED'">
              <span class="nurse-name">{{ row.receiverName || '-' }}</span>
              <span class="cell-time text-success" v-if="row.receiveTime">
                {{ formatTime(row.receiveTime) }}
              </span>
              <el-image
                v-if="row.signatureUrl"
                :src="row.signatureUrl"
                :preview-src-list="[row.signatureUrl]"
                preview-teleported
                fit="contain"
                class="sig-thumb"
              />
            </div>
            <span v-else-if="row.status === 'SUBMITTED'" class="text-warning" style="font-size: 12px">
              等待小程序手写签名
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column label="自动移交床位" min-width="160" align="center" show-overflow-tooltip>
          <template #default="{ row }">
            <div v-if="row.handoverBedCount && row.handoverBedCount > 0" class="bed-transfer-cell">
              <el-tag size="small" type="success" effect="light">
                已移交 {{ row.handoverBedCount }} 床
              </el-tag>
              <span class="bed-nos-text">{{ row.handoverBedNos }}</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column label="重点叮嘱" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.memo || '无' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="120" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openShiftDetail(row)">
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-bar" v-if="shiftTotal > 0">
        <span class="total-text">共 {{ shiftTotal }} 条交班记录</span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="shiftTotal"
          :page-sizes="[20, 50, 100]"
          v-model:page-size="shiftPageSize"
          v-model:current-page="shiftPage"
          @size-change="handleShiftSearch(true)"
          @current-change="handleShiftSearch(false)"
        />
      </div>
    </el-card>

    <!-- Tab 2 列表：每日特殊事项簿历史 -->
    <el-card v-else class="table-card" shadow="never">
      <el-table
        :data="pagedSpecialList"
        v-loading="specialLoading"
        border
        stripe
        style="width: 100%"
        empty-text="暂无每日特殊事项簿历史记录"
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
            <el-tag v-if="row.successorConfirmTime" type="success" effect="dark">
              已接班确认
            </el-tag>
            <el-tag v-else-if="row.status === 'SUBMITTED'" type="warning" effect="dark">
              待接班签名
            </el-tag>
            <el-tag v-else type="info">
              草稿中
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="交班护士" min-width="140" align="center">
          <template #default="{ row }">
            <div class="nurse-cell">
              <span class="nurse-name">{{ row.handoverNurseName || row.lastEditorName || '当班护士' }}</span>
              <span class="cell-time" v-if="row.handoverTime">{{ formatTime(row.handoverTime) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="接班护士 / 电子签名" min-width="190" align="center">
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
                class="sig-thumb"
              />
            </div>
            <span v-else class="text-muted">待指定</span>
          </template>
        </el-table-column>

        <el-table-column label="交接备忘 / 特殊关注" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.handoverNotes || row.specialCases || '无特殊备忘' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="130" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openSpecialDetail(row)">
              调取事项簿
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-bar" v-if="filteredSpecialList.length > 0">
        <span class="total-text">共 {{ filteredSpecialList.length }} 条记录</span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="filteredSpecialList.length"
          :page-sizes="[20, 50, 100]"
          v-model:page-size="specialPageSize"
          v-model:current-page="specialPage"
        />
      </div>
    </el-card>

    <!-- 班次交接详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      title="班次交接归档详情"
      size="580px"
      destroy-on-close
    >
      <div v-if="activeRecord" class="detail-drawer-body">
        <div class="detail-summary-banner">
          <div class="banner-row">
            <span class="banner-title">
              {{ activeRecord.shiftDate }} · {{ activeRecord.shiftTypeLabel || activeRecord.shiftType }}
            </span>
            <el-tag
              :type="activeRecord.status === 'CONFIRMED' ? 'success' : activeRecord.status === 'SUBMITTED' ? 'warning' : 'info'"
              effect="dark"
            >
              {{ activeRecord.statusLabel || activeRecord.status }}
            </el-tag>
          </div>
          <div class="banner-sub">{{ activeRecord.wardName || getWardName(activeRecord.wardId) }}</div>
        </div>

        <el-descriptions :column="2" border size="small" class="detail-desc">
          <el-descriptions-item label="交班护士">
            {{ activeRecord.submitByName || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">
            {{ formatTime(activeRecord.submitTime) || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="指定接班人" :span="2">
            {{ activeRecord.targetReceiverNames || '未指定' }}
          </el-descriptions-item>
          <el-descriptions-item label="实签接班人">
            {{ activeRecord.receiverName || '待确认' }}
          </el-descriptions-item>
          <el-descriptions-item label="确认时间">
            {{ formatTime(activeRecord.receiveTime) || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="自动移交床位" :span="2">
            <span v-if="activeRecord.handoverBedCount && activeRecord.handoverBedCount > 0">
              共 {{ activeRecord.handoverBedCount }} 床（{{ activeRecord.handoverBedNos }}）
            </span>
            <span v-else class="text-muted">无自动移交记录</span>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 统计快照 -->
        <div v-if="activeRecord.stats" class="detail-section">
          <div class="section-label">交班时刻病区快照</div>
          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-num">{{ activeRecord.stats.patientCount ?? activeRecord.patientCount ?? 0 }}</div>
              <div class="stat-name">在院人数</div>
            </div>
            <div class="stat-box">
              <div class="stat-num warn">{{ activeRecord.stats.pendingFeedbackCount ?? 0 }}</div>
              <div class="stat-name">待处置反馈</div>
            </div>
            <div class="stat-box">
              <div class="stat-num danger">{{ activeRecord.stats.abnormalIoCount ?? 0 }}</div>
              <div class="stat-name">出入量异常</div>
            </div>
            <div class="stat-box">
              <div class="stat-num primary">{{ activeRecord.stats.runningInfusionCount ?? 0 }}</div>
              <div class="stat-name">在滴补液</div>
            </div>
          </div>
        </div>

        <!-- 重点叮嘱 -->
        <div class="detail-section">
          <div class="section-label">交班重点叮嘱</div>
          <div class="memo-box">{{ activeRecord.memo || '无特别叮嘱' }}</div>
        </div>

        <!-- 交班报告正文 -->
        <div class="detail-section">
          <div class="section-label">逐床交班报告正文</div>
          <pre class="report-pre">{{ activeRecord.reportText || '无交班报告内容' }}</pre>
        </div>

        <!-- 接班护士手写签名 -->
        <div class="detail-section" v-if="activeRecord.signatureUrl">
          <div class="section-label">接班护士电子手写签名</div>
          <div class="sig-preview-box">
            <el-image
              :src="activeRecord.signatureUrl"
              :preview-src-list="[activeRecord.signatureUrl]"
              preview-teleported
              fit="contain"
              style="max-height: 140px; width: 100%;"
            />
            <div class="sig-caption">
              签名人：{{ activeRecord.receiverName }} · {{ formatTime(activeRecord.receiveTime) }}（点击图片查看大图）
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <el-button @click="detailVisible = false">关闭</el-button>
          <el-button type="primary" :icon="Printer" @click="printActiveRecord">
            打印交班归档单
          </el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Plus, Search, Refresh, Document, Printer } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useWardStore } from '../../store/ward';

const router = useRouter();
const wardStore = useWardStore();

const activeTab = ref<'shift' | 'special'>('shift');
const wardList = ref<any[]>([]);

// --- Tab 1: 班次交接记录 ---
const currentWardId = ref<number | undefined>(undefined);
const shiftStatus = ref<string>('');
const shiftKeyword = ref<string>('');
const shiftPage = ref<number>(1);
const shiftPageSize = ref<number>(20);
const shiftTotal = ref<number>(0);
const shiftList = ref<any[]>([]);
const shiftLoading = ref<boolean>(false);

const detailVisible = ref<boolean>(false);
const activeRecord = ref<any>(null);

// --- Tab 2: 每日特殊事项簿历史 ---
const specialWardId = ref<number>(0);
const specialDateRange = ref<[string, string] | null>(null);
const specialStatusFilter = ref<string>('');
const specialPage = ref<number>(1);
const specialPageSize = ref<number>(20);
const specialRawList = ref<any[]>([]);
const specialLoading = ref<boolean>(false);

const getWardName = (wardId: number) => {
  const w = wardList.value.find(item => item.id === wardId);
  return w ? w.wardName : `病区#${wardId || '-'}`;
};

const formatTime = (timeStr: string) => {
  if (!timeStr) return '';
  return String(timeStr).replace('T', ' ').substring(0, 16);
};

// Tab 1 关键词前端快筛
const filteredShiftList = computed(() => {
  const kw = shiftKeyword.value.trim().toLowerCase();
  if (!kw) return shiftList.value;
  return shiftList.value.filter(item => {
    const fields = [
      item.submitByName,
      item.receiverName,
      item.targetReceiverNames,
      item.handoverBedNos,
      item.memo,
      item.shiftTypeLabel
    ];
    return fields.some(f => f && String(f).toLowerCase().includes(kw));
  });
});

// Tab 2 状态过滤与分页
const filteredSpecialList = computed(() => {
  return specialRawList.value.filter(item => {
    if (specialStatusFilter.value === 'CONFIRMED' && !item.successorConfirmTime) return false;
    if (specialStatusFilter.value === 'SUBMITTED_PENDING' && (item.status !== 'SUBMITTED' || item.successorConfirmTime)) return false;
    if (specialStatusFilter.value === 'DRAFT' && item.status !== 'DRAFT') return false;
    return true;
  });
});

const pagedSpecialList = computed(() => {
  const start = (specialPage.value - 1) * specialPageSize.value;
  return filteredSpecialList.value.slice(start, start + specialPageSize.value);
});

const fetchWards = async () => {
  try {
    wardList.value = await wardStore.loadWards();
    if (wardList.value.length > 0) {
      const eff = wardStore.effectiveWardId || wardList.value[0].id;
      currentWardId.value = eff;
      specialWardId.value = eff;
    }
  } catch (e) {}
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || wardStore.effectiveWardId;
    if (next && wardList.value.some((w: any) => w.id === next)) {
      currentWardId.value = next;
      specialWardId.value = next;
      if (activeTab.value === 'shift') {
        handleShiftSearch(true);
      } else {
        handleSpecialSearch();
      }
    }
  }
);

const handleShiftSearch = async (resetPage = false) => {
  if (resetPage) shiftPage.value = 1;
  shiftLoading.value = true;
  try {
    const params: Record<string, any> = {
      page: shiftPage.value,
      size: shiftPageSize.value
    };
    if (currentWardId.value) params.wardId = currentWardId.value;
    if (shiftStatus.value) params.status = shiftStatus.value;
    const res: any = await request.get('/admin/handover/history', { params });
    shiftList.value = res?.items || [];
    shiftTotal.value = res?.total || 0;
  } catch (e) {
    shiftList.value = [];
    shiftTotal.value = 0;
  } finally {
    shiftLoading.value = false;
  }
};

const resetShiftFilters = () => {
  shiftStatus.value = '';
  shiftKeyword.value = '';
  handleShiftSearch(true);
};

const handleSpecialSearch = async () => {
  if (!specialWardId.value) return;
  specialLoading.value = true;
  try {
    let url = `/handover/special/history?wardId=${specialWardId.value}`;
    if (specialDateRange.value && specialDateRange.value.length === 2) {
      url += `&startDate=${specialDateRange.value[0]}&endDate=${specialDateRange.value[1]}`;
    }
    const res: any = await request.get(url);
    specialRawList.value = res || [];
    specialPage.value = 1;
  } catch (e) {
    specialRawList.value = [];
  } finally {
    specialLoading.value = false;
  }
};

const resetSpecialFilters = () => {
  specialDateRange.value = null;
  specialStatusFilter.value = '';
  handleSpecialSearch();
};

const handleTabChange = (tab: any) => {
  if (tab === 'shift') {
    handleShiftSearch(false);
  } else {
    handleSpecialSearch();
  }
};

const openShiftDetail = (row: any) => {
  activeRecord.value = row;
  detailVisible.value = true;
};

const printActiveRecord = () => {
  if (!activeRecord.value) return;
  const r = activeRecord.value;
  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) return;
  const sigHtml = r.signatureUrl
    ? `<img src="${r.signatureUrl}" style="max-height:90px;border:1px solid #ddd;padding:4px;background:#fff;" />`
    : '<span>未签名</span>';
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>护理班次交接归档单 - ${r.shiftDate}</title>
      <style>
        body { font-family: "Microsoft YaHei", sans-serif; padding: 24px; color: #1e293b; font-size: 13px; }
        h2 { text-align: center; margin: 0 0 6px; font-size: 18px; }
        .sub { text-align: center; color: #64748b; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
        th { background: #f8fafc; width: 110px; color: #475569; }
        .block-title { font-weight: bold; margin: 12px 0 6px; border-left: 3px solid #2563eb; padding-left: 8px; }
        pre { white-space: pre-wrap; word-break: break-all; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; line-height: 1.6; font-family: inherit; }
        .sig-row { display: flex; align-items: center; justify-content: space-between; margin-top: 18px; padding-top: 12px; border-top: 1px dashed #cbd5e1; }
      </style>
    </head>
    <body>
      <h2>护理班次交接归档单</h2>
      <div class="sub">${r.wardName || getWardName(r.wardId)} · ${r.shiftDate} · ${r.shiftTypeLabel || r.shiftType}</div>
      <table>
        <tr><th>交班护士</th><td>${r.submitByName || '-'}</td><th>提交时间</th><td>${formatTime(r.submitTime) || '-'}</td></tr>
        <tr><th>指定接班人</th><td colspan="3">${r.targetReceiverNames || '-'}</td></tr>
        <tr><th>实签接班人</th><td>${r.receiverName || '-'}</td><th>确认时间</th><td>${formatTime(r.receiveTime) || '-'}</td></tr>
        <tr><th>移交床位</th><td colspan="3">${r.handoverBedCount ? `共 ${r.handoverBedCount} 床（${r.handoverBedNos}）` : '无'}</td></tr>
      </table>
      <div class="block-title">重点叮嘱</div>
      <pre>${r.memo || '无'}</pre>
      <div class="block-title">逐床交班报告</div>
      <pre>${r.reportText || '无'}</pre>
      <div class="sig-row">
        <div>接班确认签名：</div>
        <div>${sigHtml}</div>
      </div>
    </body>
    </html>
  `);
  win.document.close();
  setTimeout(() => win.print(), 300);
};

const goToHandoverWorkbench = () => {
  router.push('/handover');
};

const goToTodaySpecial = () => {
  router.push('/special-handover');
};

const openSpecialDetail = (row: any) => {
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
  await handleShiftSearch(true);
});
</script>

<style scoped>
.handover-history-container {
  padding: 16px;
  background-color: #f0f2f5;
  min-height: calc(100vh - 100px);
}

.header-card {
  margin-bottom: 16px;
  background: #ffffff;
}

.header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.page-title-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
}

.quick-actions {
  display: flex;
  gap: 8px;
}

.history-tabs {
  margin-bottom: 10px;
}

.history-tabs :deep(.el-tabs__header) {
  margin-bottom: 12px;
}

.filter-form-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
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

.date-shift-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.bold-date {
  font-weight: 600;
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

.target-receivers {
  color: #334155;
  font-size: 13px;
}

.sig-thumb {
  height: 28px;
  width: 88px;
  margin-top: 4px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  cursor: pointer;
}

.bed-transfer-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.bed-nos-text {
  font-size: 11px;
  color: #64748b;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}

.total-text {
  font-size: 12px;
  color: #64748b;
}

.text-success {
  color: #16a34a;
}

.text-warning {
  color: #d97706;
}

.text-muted {
  color: #94a3b8;
}

.detail-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-summary-banner {
  background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%);
  border: 1px solid #dbeafe;
  border-radius: 10px;
  padding: 14px 16px;
}

.banner-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.banner-title {
  font-size: 16px;
  font-weight: 700;
  color: #1e3a8a;
}

.banner-sub {
  margin-top: 4px;
  font-size: 13px;
  color: #64748b;
}

.detail-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-label {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  border-left: 3px solid #2563eb;
  padding-left: 8px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.stat-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 6px;
  text-align: center;
}

.stat-num {
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.stat-num.warn {
  color: #d97706;
}

.stat-num.danger {
  color: #dc2626;
}

.stat-num.primary {
  color: #2563eb;
}

.stat-name {
  font-size: 12px;
  color: #64748b;
  margin-top: 2px;
}

.memo-box {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  color: #92400e;
  line-height: 1.6;
}

.report-pre {
  margin: 0;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  font-size: 12.5px;
  color: #334155;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-all;
  font-family: inherit;
  max-height: 320px;
  overflow-y: auto;
}

.sig-preview-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}

.sig-caption {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}
</style>
