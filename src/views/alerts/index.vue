<template>
  <div class="alert-page">
    <div class="page-head">
      <div>
        <h1>告警中心</h1>
        <p class="sub">出入量失衡、补液超时、床位未指派、交班未提交，四类风险统一收口。告警由实时规则生成，处置轨迹留痕。</p>
      </div>
      <div class="head-actions">
        <span class="stamp">数据更新于 {{ stamp }}</span>
        <el-select v-model="wardId" placeholder="全部病区" clearable style="width: 150px" @change="load">
          <el-option v-for="w in wards" :key="w.id" :label="w.wardName" :value="w.id" />
        </el-select>
        <el-button :icon="Refresh" @click="load">刷新</el-button>
      </div>
    </div>

    <div class="stat-row">
      <div class="stat">
        <span>待处理</span>
        <b>{{ counts.open || 0 }}</b>
      </div>
      <div class="stat warn">
        <span>处理中</span>
        <b>{{ counts.acked || 0 }}</b>
      </div>
      <div class="stat danger">
        <span>高优未闭环</span>
        <b>{{ counts.high || 0 }}</b>
      </div>
      <div class="stat ok">
        <span>已关闭</span>
        <b>{{ counts.closed || 0 }}</b>
      </div>
    </div>

    <div class="panel">
      <div class="toolbar">
        <div class="type-tabs">
          <button
            v-for="t in types"
            :key="t.value"
            :class="['tt', type === t.value ? 'on' : '']"
            @click="setType(t.value)"
          >
            {{ t.label }}
          </button>
        </div>
        <el-radio-group v-model="status" size="small" @change="load">
          <el-radio-button label="">未关闭</el-radio-button>
          <el-radio-button label="OPEN">待处理</el-radio-button>
          <el-radio-button label="ACKED">处理中</el-radio-button>
          <el-radio-button label="CLOSED">已关闭</el-radio-button>
          <el-radio-button label="ALL">全部</el-radio-button>
        </el-radio-group>
      </div>

      <el-table :data="items" v-loading="loading" style="width: 100%" row-key="key">
        <el-table-column label="级别" width="66">
          <template #default="{ row }">
            <span :class="['lv', 'lv-' + row.level.toLowerCase()]">{{ row.levelLabel }}</span>
          </template>
        </el-table-column>

        <el-table-column label="告警" min-width="300">
          <template #default="{ row }">
            <div class="alert-title">
              <span class="type-tag">{{ row.typeLabel }}</span>
              <b>{{ row.title }}</b>
            </div>
            <div class="alert-detail">{{ row.detail }}</div>
          </template>
        </el-table-column>

        <el-table-column label="位置" width="170">
          <template #default="{ row }">
            <div class="loc">
              <span>{{ row.wardName || '—' }}</span>
              <span class="loc-sub" v-if="row.bedNo">{{ row.bedNo }}床 {{ row.patientName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="持续" width="94">
          <template #default="{ row }">
            <span :class="row.level === 'HIGH' && row.status !== 'CLOSED' ? 'dur-over' : 'dur'">{{ duration(row.minutes) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="处置" width="180">
          <template #default="{ row }">
            <div v-if="row.status === 'CLOSED'" class="owner">
              <el-icon class="ok-icon"><CircleCheck /></el-icon>
              <span>{{ row.ownerName || '—' }} 已关闭</span>
            </div>
            <div v-else-if="row.ownerName" class="owner">
              <span>{{ row.ownerName }} 处理中</span>
            </div>
            <span v-else class="owner-none">未认领</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'OPEN'" link type="primary" @click="ack(row)">认领</el-button>
            <el-button v-if="row.status !== 'CLOSED'" link type="success" @click="close(row)">关闭</el-button>
            <el-button link @click="locate(row)">定位</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <div class="empty">
            <el-icon><CircleCheck /></el-icon>
            <p>当前没有需要处理的告警</p>
            <span>规则每 60 秒重新计算，新风险会自动出现</span>
          </div>
        </template>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh, CircleCheck } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useNoticeStore } from '../../store/notice';

const router = useRouter();
const notice = useNoticeStore();

const wards = ref<any[]>([]);
const wardId = ref<number | undefined>(undefined);
const type = ref('ALL');
const status = ref('');
const items = ref<any[]>([]);
const counts = ref<any>({});
const loading = ref(false);
const stamp = ref('—');

const types = [
  { value: 'ALL', label: '全部类型' },
  { value: 'BALANCE', label: '出入量失衡' },
  { value: 'INFUSION', label: '补液超时' },
  { value: 'ASSIGN', label: '未指派护士' },
  { value: 'HANDOVER', label: '交班未提交' }
];

const loadWards = async () => {
  try {
    wards.value = ((await request.get('/wards/list')) as any) || [];
  } catch {
    wards.value = [];
  }
};

const load = async () => {
  loading.value = true;
  try {
    const res: any = await request.get('/admin/alerts', {
      params: { wardId: wardId.value, type: type.value, status: status.value || undefined }
    });
    items.value = res?.items || [];
    counts.value = res?.counts || {};
    stamp.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    notice.refresh();
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false;
  }
};

const setType = (t: string) => {
  type.value = t;
  load();
};

const duration = (minutes: number) => {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes} 分钟`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} 小时`;
  return `${Math.floor(minutes / 1440)} 天`;
};

const ack = async (row: any) => {
  try {
    await request.post('/admin/alerts/ack', { key: row.key });
    ElMessage.success('已认领，请尽快处理');
    await load();
  } catch {
    // ignore
  }
};

const close = async (row: any) => {
  try {
    const { value } = await ElMessageBox.prompt('关闭前请简单说明处理结果，便于交接班追溯', '关闭告警', {
      confirmButtonText: '确认关闭',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：已床旁核实并调整滴速',
      inputValidator: (v: string) => (v && v.trim() ? true : '请填写处理说明')
    });
    await request.post('/admin/alerts/close', { key: row.key, note: value });
    ElMessage.success('告警已关闭');
    await load();
  } catch {
    // 取消
  }
};

const locate = (row: any) => {
  if (row.target === 'patient' && row.patientId) {
    router.push({ path: '/patient', query: { openId: String(row.patientId) } });
  } else if (row.target === 'infusion') {
    router.push({ path: '/infusion', query: { wardId: String(row.wardId || '') } });
  } else if (row.target === 'assignment') {
    router.push({ path: '/assignment', query: { wardId: String(row.wardId || '') } });
  } else {
    router.push({ path: '/handover', query: { wardId: String(row.wardId || '') } });
  }
};

onMounted(async () => {
  await loadWards();
  await load();
});
</script>

<style scoped>
.alert-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 13px;
}
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}
.page-head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
}
.page-head .sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #64748b;
  max-width: 720px;
  line-height: 1.6;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stamp {
  font-size: 11px;
  color: #94a3b8;
}
.stat-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.stat {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 14px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.stat span {
  font-size: 12px;
  color: #64748b;
}
.stat b {
  font-size: 22px;
  font-weight: 600;
}
.stat.warn b {
  color: #d97706;
}
.stat.danger b {
  color: #dc2626;
}
.stat.ok b {
  color: #059669;
}
.panel {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid #f1f5f9;
  gap: 12px;
  flex-wrap: wrap;
}
.type-tabs {
  display: flex;
  gap: 4px;
}
.tt {
  border: 1px solid transparent;
  background: transparent;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  color: #64748b;
  cursor: pointer;
}
.tt:hover {
  background: #f8fafc;
}
.tt.on {
  background: #e0f2fe;
  color: #0369a1;
  border-color: #bae6fd;
  font-weight: 500;
}
.alert-title {
  display: flex;
  align-items: center;
  gap: 7px;
}
.alert-title b {
  font-weight: 600;
  font-size: 13px;
  color: #0f172a;
}
.type-tag {
  font-size: 10px;
  color: #475569;
  background: #f1f5f9;
  border-radius: 3px;
  padding: 1px 5px;
  white-space: nowrap;
}
.alert-detail {
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 2px;
}
.lv {
  display: inline-block;
  border-radius: 3px;
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 600;
}
.lv-high {
  background: #fee2e2;
  color: #b91c1c;
}
.lv-mid {
  background: #fef3c7;
  color: #b45309;
}
.lv-low {
  background: #e2e8f0;
  color: #475569;
}
.loc {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  color: #334155;
}
.loc-sub {
  font-size: 11px;
  color: #94a3b8;
}
.dur {
  font-size: 12px;
  color: #475569;
}
.dur-over {
  font-size: 12px;
  color: #dc2626;
  font-weight: 600;
}
.owner {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #334155;
}
.ok-icon {
  color: #10b981;
}
.owner-none {
  font-size: 12px;
  color: #cbd5e1;
}
.empty {
  padding: 36px 0;
  text-align: center;
  color: #94a3b8;
}
.empty .el-icon {
  font-size: 30px;
  color: #86efac;
}
.empty p {
  margin: 8px 0 2px;
  color: #475569;
}
.empty span {
  font-size: 11px;
}
</style>
