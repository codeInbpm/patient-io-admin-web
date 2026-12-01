<template>
  <div class="report-page">
    <div class="page-head">
      <div>
        <h1>全病区 24 小时出入量汇总报表</h1>
        <p class="sub">
          按病区与临床统计日汇总全科患者入量、出量、净平衡与异常预警，支持一键导出 Excel 及打印标准 A4《24小时出入量护理记录单》。
        </p>
      </div>
      <div class="head-actions">
        <el-button type="success" plain @click="handleExportCsv" :disabled="filteredRows.length === 0">
          📥 导出汇总报表 (Excel/CSV)
        </el-button>
        <el-button type="primary" :loading="loading" @click="fetchReport">刷新数据</el-button>
      </div>
    </div>

    <!-- 筛选工具栏 -->
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" class="filter-form">
        <el-form-item label="病区：">
          <el-select v-model="selectedWardId" placeholder="全部病区" clearable style="width: 210px;" @change="fetchReport">
            <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="统计日期：">
          <el-date-picker
            v-model="selectedDate"
            type="date"
            value-format="YYYY-MM-DD"
            :disabled-date="disableFutureDate"
            style="width: 160px;"
            @change="fetchReport"
          />
        </el-form-item>

        <el-form-item label="患者检索：">
          <el-input
            v-model="keyword"
            placeholder="床号 / 姓名 / 住院号"
            clearable
            style="width: 200px;"
          />
        </el-form-item>

        <el-form-item>
          <el-checkbox v-model="onlyAbnormal">仅看异常预警患者</el-checkbox>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 概览统计条 -->
    <div class="kpi-strip">
      <div class="kpi-pill">
        <span class="k-label">统计患者数</span>
        <b class="k-val">{{ filteredRows.length }} 人</b>
      </div>
      <div class="kpi-pill danger">
        <span class="k-label">异常预警</span>
        <b class="k-val">{{ abnormalCount }} 人</b>
      </div>
      <div class="kpi-pill ok">
        <span class="k-label">总记录笔数</span>
        <b class="k-val">{{ totalRecords }} 笔</b>
      </div>
      <div class="kpi-pill info">
        <span class="k-label">当前查询日</span>
        <b class="k-val">{{ selectedDate }}</b>
      </div>
    </div>

    <!-- 主汇总表 -->
    <el-card shadow="never">
      <el-table
        :data="filteredRows"
        v-loading="loading"
        border
        stripe
        style="width: 100%;"
        empty-text="当前筛选条件下暂无出入量汇总数据"
      >
        <el-table-column prop="bedNo" label="床号" width="90" align="center" fixed="left">
          <template #default="{ row }">
            <el-tag type="primary" effect="dark">{{ row.bedNo || '-' }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="patientName" label="姓名" width="110" fixed="left">
          <template #default="{ row }">
            <strong>{{ row.patientName }}</strong>
          </template>
        </el-table-column>

        <el-table-column prop="hospitalNo" label="住院号" width="135" />

        <el-table-column label="总入量 (ml)" width="115" align="right">
          <template #default="{ row }">
            <span class="num-in">{{ row.totalIntake || 0 }}</span>
          </template>
        </el-table-column>

        <el-table-column label="入量分项（口服 / 输液 / 鼻饲）" min-width="200">
          <template #default="{ row }">
            <span class="sub-split">
              口 {{ row.oralIntake || 0 }} ·
              <span :class="{ 'warn-text': row.isIvAlert }">液 {{ row.ivIntake || 0 }}</span> ·
              鼻 {{ row.nasogastricIntake || 0 }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="总出量 (ml)" width="115" align="right">
          <template #default="{ row }">
            <span class="num-out">{{ row.totalOutput || 0 }}</span>
          </template>
        </el-table-column>

        <el-table-column label="出量分项（尿量 / 大便 / 引流）" min-width="200">
          <template #default="{ row }">
            <span class="sub-split">
              <span :class="{ 'danger-text': row.isUrineAlert }">尿 {{ row.urineOutput || 0 }}</span> ·
              便 {{ row.stoolOutput || 0 }} ·
              引 {{ row.drainageOutput || 0 }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="净平衡 (ml)" width="120" align="right">
          <template #default="{ row }">
            <span :class="['num-net', row.isBalanceAlert ? 'danger-text' : (Number(row.netBalance || 0) >= 0 ? 'pos' : 'neg')]">
              {{ Number(row.netBalance || 0) > 0 ? '+' : '' }}{{ row.netBalance || 0 }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="预警状态" min-width="180">
          <template #default="{ row }">
            <template v-if="row.isAbnormal">
              <el-tag v-if="row.isUrineAlert" type="danger" size="small" effect="dark" class="mr-4">少尿&lt;400</el-tag>
              <el-tag v-if="row.isBalanceAlert" type="danger" size="small" effect="dark" class="mr-4">差值&gt;1000</el-tag>
              <el-tag v-if="row.isIvAlert" type="warning" size="small" effect="dark">输液&gt;3000</el-tag>
            </template>
            <el-tag v-else type="success" size="small" effect="plain">正常</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="210" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openPatient360(row.patientId)">360°详情</el-button>
            <el-button link type="success" size="small" @click="openPrintPreview(row)">🖨️ 打印24h记录单</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <PatientDrawer v-model="drawerVisible" :patient-id="drawerPatientId" />

    <!-- 标准 A4《24小时出入量护理记录单》打印预览弹窗 -->
    <el-dialog
      v-model="printDialogVisible"
      title="标准 A4《24小时出入量护理记录单》打印预览"
      width="860px"
      destroy-on-close
    >
      <div v-loading="printLoading" class="print-sheet" id="io-print-sheet" v-if="printData">
        <div class="sheet-title">{{ hospitalName }}</div>
        <div class="sheet-subtitle">24 小时出入量护理记录单</div>
        <div class="sheet-meta">
          <span>姓名：<b>{{ printData.patientName }}</b></span>
          <span>床号：<b>{{ printData.bedNo }}</b></span>
          <span>住院号：<b>{{ printPatientRow?.hospitalNo || '-' }}</b></span>
          <span>统计周期：<b>{{ printData.periodLabel || printData.date }}</b></span>
        </div>

        <table class="sheet-table">
          <thead>
            <tr>
              <th style="width: 115px;">记录时间</th>
              <th style="width: 68px;">类别</th>
              <th>项目名称</th>
              <th style="width: 82px;">入量(ml)</th>
              <th style="width: 82px;">出量(ml)</th>
              <th style="width: 115px;">性状/颜色</th>
              <th>备注</th>
              <th style="width: 90px;">记录人</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in sortedPrintItems" :key="item.category + '-' + item.id">
              <td>{{ formatRecordTime(item.recordTime) }}</td>
              <td>{{ item.category === 'INTAKE' ? '入量' : '出量' }}</td>
              <td>{{ item.itemName }}</td>
              <td class="num">{{ item.category === 'INTAKE' ? item.amount : '' }}</td>
              <td class="num">{{ item.category === 'OUTPUT' ? item.amount : '' }}</td>
              <td>{{ item.natureOrColor || '-' }}</td>
              <td>{{ item.remark || '-' }}</td>
              <td>{{ item.recorderName || item.recorderText || '-' }}</td>
            </tr>
            <tr v-if="sortedPrintItems.length === 0">
              <td colspan="8" style="text-align: center; color: #8c8c8c; padding: 20px;">该统计周期内暂无出入量明细记录</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="summary-row">
              <td colspan="3"><b>24 小时合计</b>（口服 {{ printData.oralIntake || 0 }} / 输液 {{ printData.ivIntake || 0 }} / 鼻饲 {{ printData.nasogastricIntake || 0 }}；尿 {{ printData.urineOutput || 0 }} / 便 {{ printData.stoolOutput || 0 }} / 引流 {{ printData.drainageOutput || 0 }}）</td>
              <td class="num"><b>{{ printData.totalIntake || 0 }}</b></td>
              <td class="num"><b>{{ printData.totalOutput || 0 }}</b></td>
              <td colspan="3"><b>净平衡：{{ Number(printData.netBalance || 0) > 0 ? '+' : '' }}{{ printData.netBalance || 0 }} ml</b></td>
            </tr>
          </tfoot>
        </table>

        <div class="sheet-sign">
          <span>责任护士签名：__________________</span>
          <span>核对护士签名：__________________</span>
          <span>打印时间：{{ nowStamp }}</span>
        </div>
      </div>

      <template #footer>
        <el-button @click="printDialogVisible = false">关闭</el-button>
        <el-button type="primary" @click="doPrintSheet">🖨️ 立即打印 A4 记录单</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { ElMessage } from 'element-plus';
import request from '../../utils/request';
import { exportToCsvExcel, todayStamp } from '../../utils/export';
import { useWardStore } from '../../store/ward';
import PatientDrawer from '../../components/PatientDrawer.vue';

const wardStore = useWardStore();
const loading = ref(false);
const wardList = ref<any[]>([]);
const selectedWardId = ref<number | null>(wardStore.selectedWardId);
const keyword = ref('');
const onlyAbnormal = ref(false);
const rows = ref<any[]>([]);
const totalRecords = ref(0);

const formatLocalDate = (d = new Date()) => {
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const selectedDate = ref(formatLocalDate());
const disableFutureDate = (time: Date) => time.getTime() > Date.now();

const hospitalName = computed(() => localStorage.getItem('admin_hospital_name') || '夜婷护记合作医院');

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return rows.value.filter((r) => {
    if (onlyAbnormal.value && !r.isAbnormal) return false;
    if (!kw) return true;
    return (
      String(r.bedNo || '').toLowerCase().includes(kw) ||
      String(r.patientName || '').toLowerCase().includes(kw) ||
      String(r.hospitalNo || '').toLowerCase().includes(kw)
    );
  });
});

const abnormalCount = computed(() => filteredRows.value.filter((r) => r.isAbnormal).length);

const drawerVisible = ref(false);
const drawerPatientId = ref<number | null>(null);
const openPatient360 = (pid: number) => {
  drawerPatientId.value = pid;
  drawerVisible.value = true;
};

const printDialogVisible = ref(false);
const printLoading = ref(false);
const printData = ref<any>(null);
const printPatientRow = ref<any>(null);
const nowStamp = ref('');

const sortedPrintItems = computed(() => {
  const list = printData.value?.items || [];
  return [...list].sort((a: any, b: any) => String(a.recordTime || '').localeCompare(String(b.recordTime || '')));
});

const formatRecordTime = (t: string) => {
  if (!t) return '-';
  return String(t).replace('T', ' ').slice(5, 16);
};

const fetchWards = async () => {
  try {
    const list = (await request.get('/v1/wards/list', { params: { status: 1 } })) as any;
    wardList.value = Array.isArray(list) ? list : [];
  } catch {
    wardList.value = [];
  }
};

const fetchReport = async () => {
  loading.value = true;
  try {
    const payload: any = {
      startDate: selectedDate.value,
      endDate: selectedDate.value
    };
    if (selectedWardId.value) {
      payload.wardId = selectedWardId.value;
    }
    const res = (await request.post('/v1/fluid-records/query', payload)) as any;
    rows.value = Array.isArray(res?.patientSummaries) ? res.patientSummaries : [];
    totalRecords.value = Number(res?.recordCount || 0);
  } catch (e) {
    rows.value = [];
    totalRecords.value = 0;
  } finally {
    loading.value = false;
  }
};

const openPrintPreview = async (row: any) => {
  printPatientRow.value = row;
  printData.value = null;
  nowStamp.value = new Date().toLocaleString('zh-CN', { hour12: false });
  printDialogVisible.value = true;
  printLoading.value = true;
  try {
    printData.value = await request.get('/v1/fluid-records/daily-balance', {
      params: { patientId: row.patientId, date: selectedDate.value }
    });
  } catch {
    ElMessage.error('加载患者 24 小时明细失败');
  } finally {
    printLoading.value = false;
  }
};

const doPrintSheet = () => {
  const el = document.getElementById('io-print-sheet');
  if (!el) return;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    ElMessage.warning('请允许浏览器弹出窗口以打印记录单');
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>24小时出入量护理记录单 - ${printData.value?.patientName || ''}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: "Microsoft YaHei", "SimSun", sans-serif; color: #000; font-size: 12px; }
    .sheet-title { text-align: center; font-size: 18px; font-weight: bold; }
    .sheet-subtitle { text-align: center; font-size: 15px; font-weight: bold; margin: 4px 0 12px; }
    .sheet-meta { display: flex; justify-content: space-between; border-bottom: 1.5px solid #000; padding-bottom: 6px; margin-bottom: 10px; }
    .sheet-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .sheet-table th, .sheet-table td { border: 1px solid #333; padding: 5px 6px; text-align: left; }
    .sheet-table th { background: #f2f4f7; text-align: center; }
    .sheet-table td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .summary-row td { background: #fafafa; }
    .sheet-sign { display: flex; justify-content: space-between; margin-top: 22px; font-size: 12px; }
  </style>
</head>
<body>${el.innerHTML}</body>
</html>`);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    win.close();
  }, 200);
};

const handleExportCsv = () => {
  const headers = [
    '床号', '姓名', '住院号', '总入量(ml)', '口服(ml)', '静脉输液(ml)', '鼻饲(ml)',
    '总出量(ml)', '尿量(ml)', '大便(ml)', '引流(ml)', '净平衡(ml)', '预警状态'
  ];
  const data = filteredRows.value.map((r) => [
    r.bedNo || '',
    r.patientName || '',
    r.hospitalNo || '',
    r.totalIntake || 0,
    r.oralIntake || 0,
    r.ivIntake || 0,
    r.nasogastricIntake || 0,
    r.totalOutput || 0,
    r.urineOutput || 0,
    r.stoolOutput || 0,
    r.drainageOutput || 0,
    r.netBalance || 0,
    r.isAbnormal
      ? [r.isUrineAlert ? '少尿<400' : '', r.isBalanceAlert ? '差值>1000' : '', r.isIvAlert ? '输液>3000' : ''].filter(Boolean).join(' / ')
      : '正常'
  ]);
  exportToCsvExcel(`出入量24h汇总_${selectedDate.value}_${todayStamp()}.csv`, headers, data);
};

watch(
  () => wardStore.selectedWardId,
  (val) => {
    selectedWardId.value = val;
    fetchReport();
  }
);

onMounted(async () => {
  await fetchWards();
  await fetchReport();
});
</script>

<style scoped>
.report-page { padding: 4px 0; }
.page-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
}
.page-head h1 { margin: 0 0 6px; font-size: 20px; color: #1f2329; }
.sub { margin: 0; font-size: 13px; color: #64748b; }
.head-actions { display: flex; gap: 10px; flex-shrink: 0; }
.filter-card { margin-bottom: 14px; }
.filter-form { margin-bottom: -16px; }
.kpi-strip {
  display: flex;
  gap: 14px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.kpi-pill {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 18px;
  min-width: 150px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.kpi-pill.danger { border-color: #fecaca; background: #fef2f2; }
.kpi-pill.danger .k-val { color: #dc2626; }
.kpi-pill.ok .k-val { color: #16a34a; }
.kpi-pill.info .k-val { color: #2563eb; }
.k-label { font-size: 12px; color: #64748b; }
.k-val { font-size: 20px; color: #0f172a; }
.num-in { color: #16a34a; font-weight: 600; }
.num-out { color: #d97706; font-weight: 600; }
.num-net { font-weight: 700; }
.num-net.pos { color: #2563eb; }
.num-net.neg { color: #db2777; }
.danger-text { color: #dc2626 !important; font-weight: 700; }
.warn-text { color: #d97706; font-weight: 700; }
.sub-split { font-size: 12px; color: #475569; }
.mr-4 { margin-right: 4px; }

/* 标准 A4 预览样式 */
.print-sheet {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  padding: 20px 24px;
  color: #111827;
}
.sheet-title { text-align: center; font-size: 18px; font-weight: bold; }
.sheet-subtitle { text-align: center; font-size: 15px; font-weight: bold; margin: 4px 0 14px; }
.sheet-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  border-bottom: 2px solid #1f2937;
  padding-bottom: 8px;
  margin-bottom: 12px;
  font-size: 13px;
}
.sheet-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.sheet-table th, .sheet-table td { border: 1px solid #94a3b8; padding: 6px 8px; }
.sheet-table th { background: #f1f5f9; text-align: center; }
.sheet-table td.num { text-align: right; font-variant-numeric: tabular-nums; }
.summary-row td { background: #f8fafc; }
.sheet-sign {
  display: flex;
  justify-content: space-between;
  margin-top: 22px;
  font-size: 13px;
}
</style>
