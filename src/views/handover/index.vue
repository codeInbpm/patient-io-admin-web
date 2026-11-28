<template>
  <div class="ho-page">
    <div class="page-head">
      <div>
        <h1>交班工作台</h1>
        <p class="sub">
          PC 端只记录交班人、时间与班次；接班护士在小程序端核对、签名并确认接班，签名回传存档。
        </p>
      </div>
      <div class="head-actions">
        <el-select v-model="wardId" placeholder="选择病区" style="width: 160px" @change="loadAll">
          <el-option v-for="w in wards" :key="w.id" :label="w.wardName" :value="w.id" />
        </el-select>
        <el-date-picker v-model="shiftDate" type="date" value-format="YYYY-MM-DD" style="width: 140px" @change="loadAll" />
        <el-radio-group v-model="shiftType" @change="loadAll">
          <el-radio-button label="NIGHT">夜班</el-radio-button>
          <el-radio-button label="DAY">白班</el-radio-button>
        </el-radio-group>
      </div>
    </div>

    <!-- 状态条 -->
    <div :class="['status-bar', statusClass]">
      <div class="status-left">
        <el-icon class="status-icon"><component :is="statusIcon" /></el-icon>
        <div>
          <b>{{ record ? record.statusLabel : '尚未创建交班' }}</b>
          <span v-if="record">
            {{ record.wardName }} · {{ record.shiftDate }} · {{ record.shiftTypeLabel }}
            <template v-if="record.submitByName"> · 提交人 {{ record.submitByName }}（{{ fmt(record.submitTime) }}）</template>
            <template v-if="record.receiverName"> · 接班人 {{ record.receiverName }}（{{ fmt(record.receiveTime) }}）</template>
          </span>
          <span v-else>填写下方内容并保存草稿，提交后即锁定</span>
        </div>
      </div>
      <div class="status-right">
        <span class="save-hint" v-if="dirty && editable">正在自动保存…</span>
        <span class="save-hint saved" v-else-if="lastSaved && editable">草稿已保存 {{ lastSaved }}</span>
        <el-button v-if="record && record.reopenable && canEdit" @click="reopen">撤销提交</el-button>
        <el-button v-if="editable" :loading="saving" @click="saveDraft(true)">保存草稿</el-button>
        <el-button v-if="record && record.submittable && canEdit" type="primary" @click="submit">提交交班</el-button>
      </div>
    </div>

    <div class="grid">
      <div class="editor">
        <section class="panel">
          <div class="panel-head">
            <span>护士长叮嘱</span>
            <span class="hint">夜班口头交代的关键事项，提交后随交班记录永久留存</span>
          </div>
          <el-input
            v-model="memo"
            type="textarea"
            :rows="6"
            :disabled="!editable"
            maxlength="2000"
            show-word-limit
            placeholder="例如：12 床夜间重点观察尿量，若 2 小时无尿立即联系值班医生"
          />
        </section>

        <section class="panel">
          <div class="panel-head">
            <span>交班报告</span>
            <span class="hint">可直接粘贴夜查房生成的报告，或手工补充</span>
          </div>
          <el-input
            v-model="reportText"
            type="textarea"
            :rows="12"
            :disabled="!editable"
            maxlength="8000"
            show-word-limit
            placeholder="一、病区概况&#10;二、重点患者&#10;三、待办事项"
          />
        </section>

        <section class="panel" v-if="record && record.statsJson">
          <div class="panel-head"><span>提交时统计快照</span></div>
          <div class="snapshot">
            <div class="snap" v-for="(v, k) in stats" :key="k">
              <b>{{ v }}</b>
              <span>{{ statsLabel(String(k)) }}</span>
            </div>
          </div>
        </section>

        <!-- 接班护士在小程序端签名后回传，PC 只读留痕 -->
        <section class="panel" v-if="record && (record.receiverName || record.signatureUrl)">
          <div class="panel-head">
            <span>接班签名</span>
            <span class="hint" v-if="record.receiveTime">确认于 {{ fmt(record.receiveTime) }}</span>
          </div>
          <div class="sign-panel">
            <div class="sign-meta">
              <span class="sign-name">{{ record.receiverName || '接班护士' }} 已确认接班</span>
              <el-tag v-if="record.signatureUrl" type="success" size="small" effect="plain">电子签名已归档</el-tag>
              <el-tag v-else type="info" size="small" effect="plain">未采集签名</el-tag>
            </div>
            <div class="sign-img-box" v-if="record.signatureUrl">
              <img :src="record.signatureUrl" class="sign-img" alt="接班电子签名" />
            </div>
          </div>
        </section>
      </div>

      <aside class="side">
        <section class="panel">
          <div class="panel-head">
            <span>在院患者（{{ patients.length }}）</span>
            <span class="hint">点击可插入叮嘱</span>
          </div>
          <div class="patient-list">
            <button v-for="p in patients" :key="p.id" class="patient-row" @click="insertPatient(p)">
              <span class="bed">{{ p.bedNo }}</span>
              <span class="pname">{{ p.patientName }}</span>
              <span class="plevel">{{ nursingLabel(p.nursingLevel) }}</span>
              <span class="pdiag">{{ p.diagnosis || '—' }}</span>
            </button>
            <div v-if="patients.length === 0" class="empty">该病区暂无在院患者</div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <span>历史交班</span>
            <el-button link type="primary" size="small" @click="loadHistory">刷新</el-button>
          </div>
          <div class="history">
            <div v-for="h in history" :key="h.id" class="h-row" @click="openHistory(h)">
              <div class="h-line1">
                <b>{{ h.shiftDate }} {{ h.shiftTypeLabel }}</b>
                <span :class="['h-status', 'hs-' + h.status.toLowerCase()]">{{ h.statusLabel }}</span>
              </div>
              <div class="h-line2">
                {{ h.submitByName || '未提交' }}
                <template v-if="h.receiverName"> → {{ h.receiverName }}</template>
                <span class="h-sign" v-if="h.signatureUrl">✍ 已签名</span>
              </div>
            </div>
            <div v-if="history.length === 0" class="empty">暂无历史记录</div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Edit, Finished, CircleCheck, Warning } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { isHeadNurse } from '../../utils/auth';

const canEdit = isHeadNurse();

const today = () => {
  const d = new Date();
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const wards = ref<any[]>([]);
const wardId = ref<number | undefined>(undefined);
const shiftDate = ref(today());
const shiftType = ref('NIGHT');
const record = ref<any>(null);
const memo = ref('');
const reportText = ref('');
const dirty = ref(false);
const saving = ref(false);
const lastSaved = ref('');
const patients = ref<any[]>([]);
const history = ref<any[]>([]);

const editable = computed(() => !record.value || record.value.editable);
const statusClass = computed(() => {
  if (!record.value) return 'st-none';
  if (record.value.status === 'DRAFT') return 'st-draft';
  if (record.value.status === 'CONFIRMED') return 'st-ok';
  return 'st-submitted';
});
const statusIcon = computed(() => {
  if (!record.value) return Edit;
  if (record.value.status === 'DRAFT') return Edit;
  if (record.value.status === 'CONFIRMED') return CircleCheck;
  return Finished;
});
const stats = computed(() => {
  if (!record.value || !record.value.statsJson) return {};
  try {
    return JSON.parse(record.value.statsJson);
  } catch {
    return {};
  }
});

const fmt = (s?: string) => (s ? s.replace('T', ' ').slice(0, 16) : '—');

const statsLabel = (key: string) => {
  const map: Record<string, string> = {
    patientCount: '在院人数',
    pendingFeedback: '待处理反馈',
    abnormalBalance: '失衡预警',
    infusing: '在滴补液'
  };
  return map[key] || key;
};

const nursingLabel = (v: string) => {
  const map: Record<string, string> = {
    SPECIAL: '特级',
    LEVEL_1: '一级',
    LEVEL_2: '二级',
    LEVEL_3: '三级'
  };
  return map[v] || '';
};

let saveTimer: number | undefined;
let loadingForm = false;
watch([memo, reportText], () => {
  if (loadingForm || !editable.value) return;
  dirty.value = true;
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => saveDraft(false), 1500);
});

const loadWards = async () => {
  try {
    wards.value = ((await request.get('/wards/list')) as any) || [];
    if (!wardId.value && wards.value.length > 0) {
      // 优先沿用上次选择，其次回落到护士长本人所属病区，最后才取第一个
      const stored = Number(localStorage.getItem('last_ward_id') || 0);
      const own = Number(localStorage.getItem('admin_ward_id') || 0);
      const prefer = stored || own;
      wardId.value = prefer && wards.value.some((w: any) => w.id === prefer) ? prefer : wards.value[0].id;
    }
  } catch {
    wards.value = [];
  }
};

const loadCurrent = async () => {
  if (!wardId.value) return;
  try {
    const res: any = await request.get('/admin/handover/current', {
      params: { wardId: wardId.value, shiftDate: shiftDate.value, shiftType: shiftType.value }
    });
    loadingForm = true;
    record.value = res || null;
    memo.value = res?.memo || '';
    reportText.value = res?.reportText || '';
    dirty.value = false;
    setTimeout(() => {
      loadingForm = false;
    }, 0);
    lastSaved.value = res?.updateTime ? fmt(res.updateTime).slice(11) : '';
  } catch {
    record.value = null;
  }
};

const loadPatients = async () => {
  if (!wardId.value) return;
  try {
    const res: any = await request.get('/patients/list', { params: { wardId: wardId.value } });
    patients.value = Array.isArray(res) ? res : res?.records || [];
  } catch {
    patients.value = [];
  }
};

const loadHistory = async () => {
  try {
    const res: any = await request.get('/admin/handover/history', {
      params: { wardId: wardId.value, page: 1, size: 8 }
    });
    history.value = res?.items || [];
  } catch {
    history.value = [];
  }
};

const loadAll = async () => {
  localStorage.setItem('last_ward_id', String(wardId.value || ''));
  await loadCurrent();
  await loadPatients();
  await loadHistory();
};

const saveDraft = async (manual = false) => {
  if (!wardId.value || !editable.value) return;
  if (!memo.value && !reportText.value) {
    if (manual) ElMessage.warning('请先填写叮嘱或交班报告');
    return;
  }
  saving.value = true;
  try {
    const res: any = await request.post('/admin/handover/draft', {
      wardId: wardId.value,
      shiftDate: shiftDate.value,
      shiftType: shiftType.value,
      memo: memo.value,
      reportText: reportText.value
    });
    record.value = res;
    dirty.value = false;
    lastSaved.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    if (manual) ElMessage.success('草稿已保存');
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
};

const submit = async () => {
  if (!record.value) {
    await saveDraft(false);
    if (!record.value) return;
  }
  try {
    await ElMessageBox.confirm(
      '提交后交班内容将锁定，等待接班护士在小程序端签名确认。确认提交？',
      '提交交班',
      { confirmButtonText: '确认提交', cancelButtonText: '再检查一下', type: 'warning' }
    );
  } catch {
    return;
  }
  try {
    const res: any = await request.post(`/admin/handover/${record.value.id}/submit`);
    record.value = res;
    ElMessage.success('交班已提交并锁定');
    await loadHistory();
  } catch {
    // ignore
  }
};

const reopen = async () => {
  try {
    await ElMessageBox.confirm('撤销后接班护士将看到「未提交」状态，确认撤销？', '撤销提交', {
      type: 'warning'
    });
  } catch {
    return;
  }
  try {
    const res: any = await request.post(`/admin/handover/${record.value.id}/reopen`);
    record.value = res;
    ElMessage.success('已撤销，可继续修改');
  } catch {
    // ignore
  }
};

const insertPatient = (p: any) => {
  if (!editable.value) {
    ElMessage.info('交班已提交，撤销后才能修改');
    return;
  }
  const line = `${p.bedNo}床 ${p.patientName}：`;
  memo.value = memo.value ? `${memo.value}\n${line}` : line;
};

const openHistory = async (h: any) => {
  shiftDate.value = h.shiftDate;
  shiftType.value = h.shiftType;
  await loadCurrent();
};

onMounted(async () => {
  await loadWards();
  await loadAll();
});

onBeforeUnmount(() => {
  if (saveTimer) window.clearTimeout(saveTimer);
  if (dirty.value && editable.value) {
    // 离开页面前尽力保存一次
    saveDraft(false);
  }
});
</script>

<style scoped>
.ho-page {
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
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-radius: 8px;
  padding: 10px 14px;
  border: 1px solid #e2e8f0;
  background: #fff;
}
.status-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.status-icon {
  font-size: 20px;
}
.status-left b {
  display: block;
  font-size: 13px;
}
.status-left span {
  font-size: 11.5px;
  color: #64748b;
}
.status-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.save-hint {
  font-size: 11px;
  color: #94a3b8;
}
.save-hint.saved {
  color: #059669;
}
.st-none {
  border-color: #e2e8f0;
}
.st-draft {
  border-color: #fde68a;
  background: #fffdf5;
}
.st-draft .status-icon {
  color: #d97706;
}
.st-submitted {
  border-color: #bae6fd;
  background: #f0f9ff;
}
.st-submitted .status-icon {
  color: #0284c7;
}
.st-ok {
  border-color: #bbf7d0;
  background: #f0fdf4;
}
.st-ok .status-icon {
  color: #059669;
}

.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 12px;
  align-items: start;
}
.editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.panel {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
}
.panel-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid #f1f5f9;
  font-weight: 600;
  font-size: 13px;
}
.panel-head .hint {
  font-weight: 400;
  font-size: 11px;
  color: #94a3b8;
}
.panel :deep(.el-textarea__inner) {
  border: none;
  box-shadow: none;
  padding: 12px 14px;
  font-size: 13px;
  line-height: 1.7;
}
.snapshot {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 12px 14px;
}
.snap {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap b {
  font-size: 20px;
  font-weight: 600;
  color: #0f172a;
}
.snap span {
  font-size: 11px;
  color: #94a3b8;
}

.side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.patient-list {
  max-height: 380px;
  overflow-y: auto;
}
.patient-row {
  width: 100%;
  border: none;
  background: #fff;
  border-bottom: 1px solid #f8fafc;
  padding: 7px 12px;
  display: grid;
  grid-template-columns: 40px 58px 40px 1fr;
  gap: 6px;
  align-items: center;
  text-align: left;
  cursor: pointer;
  font-size: 12px;
}
.patient-row:hover {
  background: #f8fafc;
}
.bed {
  background: #f1f5f9;
  border-radius: 3px;
  text-align: center;
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  padding: 1px 0;
}
.pname {
  font-weight: 500;
}
.plevel {
  font-size: 10px;
  color: #0369a1;
  background: #e0f2fe;
  border-radius: 3px;
  padding: 1px 4px;
  text-align: center;
}
.pdiag {
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
}
.history {
  max-height: 280px;
  overflow-y: auto;
}
.h-row {
  padding: 8px 12px;
  border-bottom: 1px solid #f8fafc;
  cursor: pointer;
}
.h-row:hover {
  background: #f8fafc;
}
.h-line1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.h-line2 {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
}

.h-sign {
  margin-left: 6px;
  color: #15803d;
}

.sign-panel {
  padding: 12px 14px 16px;
}

.sign-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: #334155;
}

.sign-name {
  font-weight: 600;
}

.sign-img-box {
  margin-top: 10px;
  padding: 10px;
  border: 1px solid var(--line-soft, #eef2f7);
  border-radius: 6px;
  background: #fbfdff;
  display: flex;
  justify-content: center;
}

.sign-img {
  max-width: 320px;
  height: 110px;
  object-fit: contain;
}
.h-status {
  font-size: 10px;
  border-radius: 3px;
  padding: 1px 5px;
}
.hs-draft {
  background: #fef3c7;
  color: #b45309;
}
.hs-submitted {
  background: #e0f2fe;
  color: #0369a1;
}
.hs-confirmed {
  background: #dcfce7;
  color: #15803d;
}
.empty {
  padding: 24px 12px;
  text-align: center;
  color: #94a3b8;
  font-size: 12px;
}

@media (max-width: 1280px) {
  .grid {
    grid-template-columns: minmax(0, 1fr) 280px;
  }
}
</style>
