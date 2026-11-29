<template>
  <div class="alert-page">
    <div class="page-head">
      <div>
        <h1>告警中心</h1>
        <p class="sub">
          出入量失衡、补液超时、床位未指派、交班未提交，四类风险统一收口。管理者负责通知与督办，责任护士负责处置；
          上报处理后 {{ autoCloseHours }} 小时未复核将自动关闭，关闭方式全程留痕。
        </p>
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
        <span>待通知</span>
        <b>{{ counts.open || 0 }}</b>
      </div>
      <div class="stat info">
        <span>已通知待接单</span>
        <b>{{ counts.notified || 0 }}</b>
      </div>
      <div class="stat warn">
        <span>处置中</span>
        <b>{{ counts.acked || 0 }}</b>
      </div>
      <div class="stat danger">
        <span>待复核</span>
        <b>{{ counts.resolved || 0 }}</b>
      </div>
      <div class="stat ok">
        <span>今日已关闭</span>
        <b>{{ counts.closedToday || 0 }}</b>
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
          <el-radio-button label="OPEN">待通知</el-radio-button>
          <el-radio-button label="NOTIFIED">已通知</el-radio-button>
          <el-radio-button label="ACKED">处置中</el-radio-button>
          <el-radio-button label="RESOLVED">待复核</el-radio-button>
          <el-radio-button label="CLOSED">已关闭</el-radio-button>
          <el-radio-button label="ALL">全部</el-radio-button>
        </el-radio-group>
      </div>

      <el-table :data="items" v-loading="loading" style="width: 100%" row-key="key">
        <el-table-column label="级别" width="62">
          <template #default="{ row }">
            <span :class="['lv', 'lv-' + (row.level || 'MID').toLowerCase()]">{{ row.levelLabel }}</span>
          </template>
        </el-table-column>

        <el-table-column label="告警" min-width="280">
          <template #default="{ row }">
            <div class="alert-title">
              <span class="type-tag">{{ row.typeLabel }}</span>
              <b>{{ row.title }}</b>
              <span v-if="row.archived" class="archived-tag">历史</span>
            </div>
            <div class="alert-detail">{{ row.detail }}</div>
          </template>
        </el-table-column>

        <el-table-column label="位置" width="160">
          <template #default="{ row }">
            <div class="loc">
              <span>{{ row.wardName || '—' }}</span>
              <span class="loc-sub" v-if="row.bedNo">{{ row.bedNo }}床 {{ row.patientName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="责任护士" width="128">
          <template #default="{ row }">
            <div class="nurse">
              <span v-if="row.primaryNurseName">{{ row.primaryNurseName }}</span>
              <span v-else-if="row.type === 'HANDOVER'" class="owner-none">—</span>
              <a v-else class="assign-link" title="点击去分配责任护士" @click="gotoAssign(row)">未指派</a>
              <span
                class="cell-meta"
                v-if="row.assigneeName && row.assigneeName !== row.primaryNurseName"
              >已通知 {{ row.assigneeName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="持续" width="88">
          <template #default="{ row }">
            <span :class="row.level === 'HIGH' && row.status !== 'CLOSED' ? 'dur-over' : 'dur'">
              {{ row.archived ? '—' : duration(row.minutes) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="处置" width="196">
          <template #default="{ row }">
            <div v-if="row.status === 'CLOSED'" class="close-cell">
              <span :class="['mode-tag', 'mode-' + (row.closeMode || 'force').toLowerCase()]">
                {{ row.closeModeLabel || '已关闭' }}
              </span>
              <span class="cell-meta">{{ row.closerName || '—' }} · {{ shortTime(row.closeTime) }}</span>
            </div>
            <div v-else class="status-cell">
              <span :class="['st', 'st-' + (row.status || 'open').toLowerCase()]">{{ row.statusLabel }}</span>
              <span class="cell-meta" v-if="row.status === 'RESOLVED'">{{ autoCloseText(row) }}</span>
              <span class="cell-meta" v-else-if="row.status === 'NOTIFIED' && row.notifiedAt">
                已通知 {{ shortTime(row.notifiedAt) }}
              </span>
              <span class="cell-meta" v-else-if="row.status === 'ACKED' && row.acceptTime">
                {{ shortTime(row.acceptTime) }} 接单
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="182" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'OPEN' && row.type === 'ASSIGN'"
              link
              type="primary"
              @click="locate(row)"
            >去指派</el-button>
            <el-button
              v-else-if="row.status === 'OPEN'"
              link
              type="primary"
              @click="notifyNurse(row)"
            >通知责任护士</el-button>
            <el-button
              v-else-if="row.status === 'NOTIFIED'"
              link
              type="warning"
              @click="notifyNurse(row)"
            >催办</el-button>
            <el-button
              v-else-if="row.status === 'ACKED'"
              link
              type="primary"
              @click="markResolved(row)"
            >标记已处理</el-button>
            <el-button
              v-else-if="row.status === 'RESOLVED'"
              link
              type="success"
              @click="openClose(row, 'REVIEW')"
            >复核关闭</el-button>
            <el-button v-else link @click="openDetail(row)">查看留痕</el-button>

            <el-dropdown trigger="click" @command="(cmd: string) => onCommand(cmd, row)">
              <el-button link class="more-btn">更多</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="detail" v-if="row.status !== 'CLOSED'">查看详情</el-dropdown-item>
                  <el-dropdown-item
                    command="resolve"
                    v-if="row.status !== 'CLOSED' && row.status !== 'RESOLVED'"
                  >标记已处理</el-dropdown-item>
                  <el-dropdown-item command="locate" v-if="!row.archived">定位</el-dropdown-item>
                  <el-dropdown-item command="force" divided v-if="row.status !== 'CLOSED'">强制关闭</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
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

    <el-dialog v-model="closeForm.visible" :title="closeForm.mode === 'REVIEW' ? '复核关闭告警' : '强制关闭告警'" width="520px">
      <div class="dialog-alert" v-if="closeForm.title">{{ closeForm.title }}</div>
      <el-form label-width="86px" label-position="left">
        <el-form-item label="关闭原因" required>
          <el-select v-model="closeForm.reason" placeholder="请选择" style="width: 100%">
            <el-option v-for="r in reasons" :key="r.value" :label="r.label" :value="r.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="处置措施">
          <el-checkbox-group v-model="closeForm.measures">
            <el-checkbox v-for="m in measures" :key="m" :label="m">{{ m }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="是否床旁">
          <el-radio-group v-model="closeForm.bedside">
            <el-radio :label="true">已床旁核实</el-radio>
            <el-radio :label="false">未到床旁</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="处理说明" required>
          <el-input
            v-model="closeForm.note"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="写清做了什么、依据是什么，便于交接班和事后追溯"
          />
        </el-form-item>
        <el-form-item v-if="closeForm.mode === 'FORCE'">
          <span class="force-hint">强制关闭会标记为「未经责任护士处置」，计入代关闭率。</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeForm.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitClose">确认关闭</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detail.visible" title="告警处置留痕" size="480px">
      <div v-if="detail.row" class="detail">
        <div class="detail-head">
          <span :class="['lv', 'lv-' + (detail.row.level || 'MID').toLowerCase()]">{{ detail.row.levelLabel }}</span>
          <b>{{ detail.row.title }}</b>
        </div>
        <div class="detail-line">{{ detail.row.typeLabel }} · {{ detail.row.wardName }} {{ detail.row.bedNo }}床 {{ detail.row.patientName }}</div>

        <div class="detail-grid">
          <span>责任护士</span><em>{{ detail.row.assigneeName || '未通知' }}</em>
          <span>当前状态</span><em>{{ detail.row.statusLabel }}</em>
          <span>通知时间</span><em>{{ detail.row.notifiedAt || '—' }}</em>
          <span>接单时间</span><em>{{ detail.row.acceptTime || '—' }}</em>
          <span>上报处理</span><em>{{ detail.row.resolveTime || '—' }}</em>
          <span>关闭方式</span><em>{{ detail.row.closeModeLabel || '—' }}</em>
          <span>关闭人</span><em>{{ detail.row.closerName || '—' }}</em>
          <span>关闭时间</span><em>{{ detail.row.closeTime || '—' }}</em>
          <span>自动关闭点</span><em>{{ detail.row.autoCloseAt || '—' }}</em>
        </div>

        <div class="detail-block" v-if="detail.row.closeReason || detail.row.closeNote">
          <h3>关闭留痕</h3>
          <p><span class="k">原因</span>{{ reasonLabel(detail.row.closeReason) }}</p>
          <p><span class="k">措施</span>{{ detail.row.closeMeasures || '—' }}</p>
          <p><span class="k">床旁</span>{{ detail.row.bedsideVerified === true ? '已床旁核实' : detail.row.bedsideVerified === false ? '未到床旁' : '—' }}</p>
          <p><span class="k">说明</span>{{ detail.row.closeNote || detail.row.note || '—' }}</p>
        </div>

        <div class="detail-block">
          <h3>处置时间线</h3>
          <el-timeline v-if="detail.timeline.length">
            <el-timeline-item
              v-for="(t, i) in detail.timeline"
              :key="i"
              :timestamp="t.create_time"
              placement="top"
            >
              <div class="tl-title">
                {{ actionLabel(t.action) }}
                <span class="tl-op">{{ t.operator_name }}<template v-if="t.operator_role">（{{ roleLabel(t.operator_role) }}）</template></span>
              </div>
              <div class="tl-note" v-if="t.note">{{ t.note }}</div>
            </el-timeline-item>
          </el-timeline>
          <p v-else class="tl-empty">暂无流水，告警刚生成</p>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh, CircleCheck } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useNoticeStore } from '../../store/notice';
import { useWardStore } from '../../store/ward';

const router = useRouter();
const notice = useNoticeStore();
const wardStore = useWardStore();

const wards = ref<any[]>([]);
const wardId = ref<number | undefined>(undefined);
const type = ref('ALL');
const status = ref('');
const items = ref<any[]>([]);
const counts = ref<any>({});
const loading = ref(false);
const stamp = ref('—');
const autoCloseHours = ref(6);
const nowTs = ref(Date.now());
let timer: number | undefined;

const types = [
  { value: 'ALL', label: '全部类型' },
  { value: 'BALANCE', label: '出入量失衡' },
  { value: 'INFUSION', label: '补液超时' },
  { value: 'ASSIGN', label: '未指派护士' },
  { value: 'HANDOVER', label: '交班未提交' }
];

const reasons = [
  { value: 'RESOLVED', label: '已处置完成' },
  { value: 'FALSE_ALARM', label: '误报' },
  { value: 'DUPLICATE', label: '重复告警' },
  { value: 'DISCHARGED', label: '患者出院/转科' },
  { value: 'DATA_FIXED', label: '数据已修正' },
  { value: 'ORDER_CHANGED', label: '医嘱变更' },
  { value: 'HANDOVER', label: '已交接给下一班' },
  { value: 'OTHER', label: '其他' }
];

const measures = ['床旁核实', '调整滴速', '更换输液', '通知医生', '复查出入量', '补录记录'];

const closeForm = reactive({
  visible: false,
  mode: 'REVIEW',
  key: '',
  title: '',
  reason: 'RESOLVED',
  measures: [] as string[],
  bedside: false,
  note: ''
});

const detail = reactive({
  visible: false,
  row: null as any,
  timeline: [] as any[]
});

const submitting = ref(false);

const loadWards = async () => {
  try {
    wards.value = await wardStore.loadWards();
    wardId.value = wardStore.selectedWardId || undefined;
  } catch {
    wards.value = [];
  }
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || undefined;
    if (next !== wardId.value) {
      wardId.value = next;
      load();
    }
  }
);

watch(wardId, (val) => {
  const normalized = val || null;
  if (normalized !== wardStore.selectedWardId) {
    wardStore.setWard(normalized);
  }
});

const load = async () => {
  loading.value = true;
  try {
    const res: any = await request.get('/admin/alerts', {
      params: { wardId: wardId.value, type: type.value, status: status.value || undefined }
    });
    items.value = res?.items || [];
    counts.value = res?.counts || {};
    if (res?.counts?.autoCloseHours) autoCloseHours.value = res.counts.autoCloseHours;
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

const parseTime = (s?: string) => (s ? new Date(s.replace(/-/g, '/')).getTime() : 0);

const shortTime = (s?: string) => {
  if (!s) return '—';
  const d = new Date(s.replace(/-/g, '/'));
  if (Number.isNaN(d.getTime())) return s;
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const autoCloseText = (row: any) => {
  const due = parseTime(row.autoCloseAt);
  if (!due) return '等待复核';
  const left = due - nowTs.value;
  if (left <= 0) return '已到期，等待自动关闭';
  const h = Math.floor(left / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  return h > 0 ? `${h} 小时 ${m} 分后自动关闭` : `${m} 分钟后自动关闭`;
};

const reasonLabel = (value?: string) => reasons.find((r) => r.value === value)?.label || '—';

const actionLabel = (action: string) => {
  const map: Record<string, string> = {
    NOTIFY: '通知责任护士',
    REMIND: '催办',
    ACCEPT: '责任护士接单',
    RESOLVE: '上报已处理',
    REVIEW_CLOSE: '护士长复核关闭',
    AUTO_CLOSE: '超时自动关闭',
    FORCE_CLOSE: '强制关闭'
  };
  return map[action] || action;
};

const roleLabel = (role?: string) => {
  if (!role) return '';
  const map: Record<string, string> = {
    SUPER_ADMIN: '平台超管',
    HOSPITAL_ADMIN: '院区管理员',
    HEAD_NURSE: '护士长',
    NURSE: '责任护士',
    SYSTEM: '系统'
  };
  return map[role] || role;
};

const notifyNurse = async (row: any) => {
  const who = row.assigneeName || row.primaryNurseName || '责任护士';
  const title = row.status === 'NOTIFIED' ? '催办提醒' : '通知责任护士';
  try {
    await ElMessageBox.confirm(
      row.type === 'ASSIGN'
        ? '该床位尚未指派责任护士，需先去「责任护士分配」指派后再通知。'
        : `将通过微信提醒 ${who}，并在护士端生成待办；对方接单后状态自动变为「处置中」。`,
      title,
      { confirmButtonText: '确认通知', cancelButtonText: '取消', type: 'info' }
    );
  } catch {
    return;
  }
  try {
    await request.post('/admin/alerts/notify', { key: row.key, channel: 'WECHAT' });
    ElMessage.success(row.status === 'NOTIFIED' ? '已催办' : '已通知责任护士');
    await load();
  } catch {
    // 拦截器已提示
  }
};

const markResolved = async (row: any) => {
  try {
    const { value } = await ElMessageBox.prompt(
      `上报后 ${autoCloseHours.value} 小时内无人复核，系统将自动关闭并标记为「超时自动关闭」。`,
      '标记已处理',
      {
        confirmButtonText: '确认上报',
        cancelButtonText: '取消',
        inputPlaceholder: '例如：已床旁核对手背，调慢滴速至 40 滴/分',
        inputValidator: (v: string) => (v && v.trim().length >= 6 ? true : '请填写处理说明（至少 6 个字）')
      }
    );
    await request.post('/admin/alerts/resolve', { key: row.key, note: value });
    ElMessage.success('已上报处理，进入待复核');
    await load();
  } catch {
    // 取消
  }
};

const openClose = (row: any, mode: 'REVIEW' | 'FORCE') => {
  closeForm.visible = true;
  closeForm.mode = mode;
  closeForm.key = row.key;
  closeForm.title = `${row.typeLabel} · ${row.bedNo ? row.bedNo + '床 ' : ''}${row.patientName || row.wardName || ''} · ${row.title}`;
  closeForm.reason = mode === 'REVIEW' ? 'RESOLVED' : 'OTHER';
  closeForm.measures = [];
  closeForm.bedside = false;
  closeForm.note = '';
};

const submitClose = async () => {
  if (!closeForm.reason) {
    ElMessage.warning('请选择关闭原因');
    return;
  }
  if (!closeForm.note.trim() || closeForm.note.trim().length < 6) {
    ElMessage.warning('请填写处理说明（至少 6 个字）');
    return;
  }
  submitting.value = true;
  try {
    if (closeForm.mode === 'REVIEW') {
      await request.post('/admin/alerts/review-close', {
        key: closeForm.key,
        reason: closeForm.reason,
        note: closeForm.note.trim(),
        measures: closeForm.measures.join(','),
        bedsideVerified: closeForm.bedside
      });
      ElMessage.success('已复核关闭');
    } else {
      await request.post('/admin/alerts/close', { key: closeForm.key, note: closeForm.note.trim() });
      ElMessage.success('已强制关闭，已记录留痕');
    }
    closeForm.visible = false;
    await load();
  } catch {
    // 拦截器已提示
  } finally {
    submitting.value = false;
  }
};

const openDetail = async (row: any) => {
  detail.visible = true;
  detail.row = row;
  detail.timeline = [];
  try {
    const res: any = await request.get('/admin/alerts/timeline', { params: { key: row.key } });
    detail.timeline = res || [];
  } catch {
    detail.timeline = [];
  }
};

const onCommand = (cmd: string, row: any) => {
  if (cmd === 'detail') openDetail(row);
  else if (cmd === 'locate') locate(row);
  else if (cmd === 'force') openClose(row, 'FORCE');
  else if (cmd === 'resolve') markResolved(row);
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

const gotoAssign = (row: any) => {
  router.push({ path: '/assignment', query: { wardId: String(row.wardId || '') } });
};

onMounted(async () => {
  timer = window.setInterval(() => {
    nowTs.value = Date.now();
  }, 60000);
  await loadWards();
  await load();
});

onUnmounted(() => {
  if (timer) window.clearInterval(timer);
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
  max-width: 780px;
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
  grid-template-columns: repeat(5, minmax(0, 1fr));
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
.stat.info b {
  color: #0284c7;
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
.archived-tag {
  font-size: 10px;
  color: #64748b;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  padding: 0 4px;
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
.nurse {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  color: #334155;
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
.status-cell,
.close-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.st {
  display: inline-block;
  width: fit-content;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 11px;
  background: #f1f5f9;
  color: #475569;
}
.st-notified {
  background: #e0f2fe;
  color: #0369a1;
}
.st-acked {
  background: #fef3c7;
  color: #b45309;
}
.st-resolved {
  background: #ede9fe;
  color: #6d28d9;
}
.mode-tag {
  display: inline-block;
  width: fit-content;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 500;
}
.mode-review {
  background: #dcfce7;
  color: #15803d;
}
.mode-auto {
  background: #fef3c7;
  color: #b45309;
}
.mode-force {
  background: #fee2e2;
  color: #b91c1c;
}
.cell-meta {
  font-size: 11px;
  color: #94a3b8;
}
.owner-none {
  font-size: 12px;
  color: #cbd5e1;
}
.assign-link {
  font-size: 12px;
  color: #d97706;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.more-btn {
  margin-left: 4px;
  color: #64748b;
}
.dialog-alert {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 12px;
  color: #475569;
  margin-bottom: 14px;
  line-height: 1.5;
}
.force-hint {
  font-size: 12px;
  color: #b45309;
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
.detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #0f172a;
}
.detail-line {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}
.detail-grid {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 6px 10px;
  margin: 16px 0;
  padding: 12px;
  background: #f8fafc;
  border-radius: 6px;
  font-size: 12px;
}
.detail-grid span {
  color: #94a3b8;
}
.detail-grid em {
  font-style: normal;
  color: #334155;
  word-break: break-all;
}
.detail-block {
  margin-top: 18px;
}
.detail-block h3 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.detail-block p {
  margin: 4px 0;
  font-size: 12px;
  color: #475569;
  line-height: 1.6;
}
.detail-block .k {
  display: inline-block;
  width: 44px;
  color: #94a3b8;
}
.tl-title {
  font-size: 12px;
  color: #334155;
}
.tl-op {
  color: #94a3b8;
  margin-left: 6px;
}
.tl-note {
  margin-top: 3px;
  font-size: 11.5px;
  color: #64748b;
  line-height: 1.5;
}
.tl-empty {
  font-size: 12px;
  color: #94a3b8;
}
</style>
