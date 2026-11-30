<template>
  <div class="ho-page">
    <div class="page-head">
      <div>
        <h1>交班工作台</h1>
        <p class="sub">
          护士长做好排班即可；当班护士在小程序提交交班并指定接班人，接班护士手写签名后自动移交床位管辖权，PC 端用于监管留痕与 A4 打印归档。
        </p>
      </div>
      <div class="head-actions">
        <el-select v-model="wardId" placeholder="选择病区" style="width: 160px" @change="loadAll">
          <el-option v-for="w in wards" :key="w.id" :label="w.wardName" :value="w.id" />
        </el-select>
        <el-date-picker v-model="shiftDate" type="date" value-format="YYYY-MM-DD" style="width: 140px" @change="loadAll" />
        <el-radio-group v-model="shiftType" @change="loadAll">
          <el-radio-button label="DAY_7">日七班</el-radio-button>
          <el-radio-button label="NIGHT">夜班</el-radio-button>
          <el-radio-button label="DAY">日班</el-radio-button>
          <el-radio-button label="SPLIT">两头班</el-radio-button>
          <el-radio-button label="MORNING">早班</el-radio-button>
          <el-radio-button label="ELEVEN_7">十一七</el-radio-button>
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
            <template v-if="record.submitByName"> · 交班人 {{ record.submitByName }}（{{ fmt(record.submitTime) }}）</template>
            <template v-if="record.targetReceiverNames"> · 指定接班 {{ record.targetReceiverNames }}</template>
            <template v-if="record.receiverName"> · 实签接班 {{ record.receiverName }}（{{ fmt(record.receiveTime) }}）</template>
            <template v-if="record.handoverBedCount"> · 已自动移交 {{ record.handoverBedCount }} 床</template>
          </span>
          <span v-else>填写下方内容并保存草稿，提交后即锁定</span>
        </div>
      </div>
      <div class="status-right">
        <span class="save-hint" v-if="dirty && editable">正在自动保存…</span>
        <span class="save-hint saved" v-else-if="lastSaved && editable">草稿已保存 {{ lastSaved }}</span>
        <el-button @click="printA4" :disabled="!record && !memo.trim() && !reportText.trim()">
          A4 打印交班单
        </el-button>
        <el-button v-if="record && record.reopenable && canEdit" @click="reopen">撤销提交</el-button>
        <el-button v-if="editable" :loading="saving" @click="saveDraft(true)">保存草稿</el-button>
        <el-button v-if="record && record.submittable && canEdit" type="primary" @click="submit">提交交班</el-button>
      </div>
    </div>

    <!-- 排班联动条：自动带出当前当班交班护士与下一班接班护士 -->
    <div class="roster-bar" v-if="roster">
      <div class="roster-item">
        <span class="roster-label">当班交班：</span>
        <template v-if="roster.currentDuty && roster.currentDuty.length > 0">
          <el-tag
            v-for="n in roster.currentDuty"
            :key="n.nurseId"
            size="small"
            type="primary"
            effect="light"
            style="margin-right: 6px"
          >
            {{ n.realName }}<template v-if="n.dutyGroupName">({{ n.dutyGroupName }})</template>
          </el-tag>
        </template>
        <span v-else class="roster-empty">该班次暂未排班</span>
      </div>
      <div class="roster-item">
        <span class="roster-label">下班接班（{{ roster.handoverRule }}）：</span>
        <template v-if="roster.nextDuty && roster.nextDuty.length > 0">
          <el-tag
            v-for="n in roster.nextDuty"
            :key="n.nurseId"
            size="small"
            type="success"
            effect="light"
            style="margin-right: 6px"
          >
            {{ n.realName }}·{{ n.shiftName }}
          </el-tag>
        </template>
        <span v-else class="roster-empty">下一班暂未排班</span>
      </div>
      <el-button link type="primary" size="small" @click="router.push('/schedule')">前往排班表</el-button>
    </div>

    <!-- 主视图切换：电子活页交班本（逐床） vs 交班报告与叮嘱 -->
    <el-tabs v-model="activeViewTab" class="ho-tabs">
      <el-tab-pane label="📋 电子活页交班本（逐床黑红字 · 联动图5）" name="sheet">
        <BedHandoverSheet
          :ward-id="wardId"
          :shift-date="shiftDate"
          :shift-type="shiftType"
          :ward-name="currentWardName"
          @report-generated="onReportGenerated"
        />
      </el-tab-pane>
      <el-tab-pane label="📝 交班报告与签字存档" name="report">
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
              <el-tag v-if="record.handoverBedCount > 0" type="primary" size="small" effect="plain">
                已自动移交 {{ record.handoverBedCount }} 床{{ record.handoverBedNos ? `（${record.handoverBedNos}）` : '' }}
              </el-tag>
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
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Edit, Finished, CircleCheck, Warning } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { hasPerm } from '../../utils/auth';
import { useWardStore } from '../../store/ward';
import BedHandoverSheet from '../../components/BedHandoverSheet.vue';

const route = useRoute();
const router = useRouter();
const wardStore = useWardStore();
const canEdit = hasPerm('handover:submit');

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
const roster = ref<any>(null);
const activeViewTab = ref<'sheet' | 'report'>('sheet');

const currentWardName = computed(() => {
  const hit = wards.value.find((w: any) => w.id === wardId.value);
  return hit ? hit.wardName : '';
});

const onReportGenerated = async (text: string) => {
  reportText.value = text;
  await loadCurrent();
  activeViewTab.value = 'report';
};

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
    wards.value = await wardStore.loadWards();
    if (!wardId.value && wards.value.length > 0) {
      wardId.value = wardStore.effectiveWardId || wards.value[0].id;
    }
  } catch {
    wards.value = [];
  }
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || wardStore.effectiveWardId;
    if (next && next !== wardId.value && wards.value.some((w: any) => w.id === next)) {
      wardId.value = next;
      loadAll();
    }
  }
);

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

const loadRoster = async () => {
  if (!wardId.value) return;
  try {
    roster.value = await request.get('/admin/schedule/handover-roster', {
      params: { wardId: wardId.value, date: shiftDate.value, shiftCode: shiftType.value }
    });
  } catch {
    roster.value = null;
  }
};

const loadAll = async () => {
  if (wardId.value) wardStore.setWard(wardId.value);
  await Promise.all([loadCurrent(), loadPatients(), loadHistory(), loadRoster()]);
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

const escapeHtml = (s?: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** A4 专用打印模板：隐藏系统导航，规范页眉页脚，直接嵌入小程序接班电子签名图 */
const printA4 = () => {
  const hospitalName = localStorage.getItem('admin_hospital_name') || '夜婷护记智慧临床护理平台';
  const wardName =
    record.value?.wardName ||
    wards.value.find((w: any) => w.id === wardId.value)?.wardName ||
    '未指定病区';
  const shiftLabelMap: Record<string, string> = {
    DAY_7: '日七班 (07:30-19:30)',
    NIGHT: '夜班 (19:30-次日07:30)',
    DAY: '日班 (07:30-11:30 / 13:30-17:00)',
    SPLIT: '两头班 (16:30-22:30 / 次日05:30-07:30)',
    MORNING: '早班 (07:30-15:30)',
    ELEVEN_7: '十一七 (11:30-19:30)'
  };
  const shiftLabel = shiftLabelMap[shiftType.value] || shiftType.value;
  const statusLabel = record.value?.statusLabel || '草稿';
  const printTime = new Date().toLocaleString('zh-CN', { hour12: false });

  const statsEntries = Object.entries(stats.value);
  const statsHtml = statsEntries.length
    ? `<div class="stats-grid">${statsEntries
        .map(
          ([k, v]) =>
            `<div class="stat-box"><div class="stat-val">${escapeHtml(String(v))}</div><div class="stat-lbl">${escapeHtml(statsLabel(k))}</div></div>`
        )
        .join('')}</div>`
    : '';

  const signImgHtml = record.value?.signatureUrl
    ? `<img src="${record.value.signatureUrl}" class="sign-img" alt="接班电子签名" />`
    : '<span class="sign-line"></span>';

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>护理交接班记录单 - ${escapeHtml(wardName)} - ${escapeHtml(shiftDate.value)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 16mm; }
    * { box-sizing: border-box; }
    body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #111827; font-size: 12px; line-height: 1.65; margin: 0; }
    .doc-head { text-align: center; border-bottom: 2px solid #1e293b; padding-bottom: 10px; margin-bottom: 14px; }
    .hosp { font-size: 13px; color: #475569; letter-spacing: 1px; }
    .title { font-size: 20px; font-weight: 700; margin: 4px 0 8px; letter-spacing: 2px; }
    .meta { display: flex; justify-content: space-between; font-size: 12px; color: #334155; flex-wrap: wrap; gap: 8px; }
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .stat-box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px; text-align: center; }
    .stat-val { font-size: 18px; font-weight: 700; color: #0f172a; }
    .stat-lbl { font-size: 11px; color: #64748b; }
    .sec { border: 1px solid #cbd5e1; border-radius: 4px; margin-bottom: 12px; page-break-inside: avoid; }
    .sec-title { background: #f1f5f9; border-bottom: 1px solid #cbd5e1; padding: 6px 10px; font-weight: 700; font-size: 13px; }
    .sec-body { padding: 10px 12px; white-space: pre-wrap; word-break: break-word; min-height: 54px; }
    .sign-area { margin-top: 20px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 12px 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; page-break-inside: avoid; }
    .sign-col { display: flex; flex-direction: column; gap: 6px; }
    .sign-row { display: flex; align-items: center; gap: 8px; min-height: 36px; }
    .sign-label { font-weight: 600; color: #334155; }
    .sign-line { display: inline-block; width: 140px; border-bottom: 1px solid #334155; height: 22px; }
    .sign-img { height: 42px; max-width: 160px; object-fit: contain; border-bottom: 1px solid #cbd5e1; }
    .doc-foot { margin-top: 14px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 6px; }
  </style>
</head>
<body>
  <div class="doc-head">
    <div class="hosp">${escapeHtml(hospitalName)}</div>
    <div class="title">护理交接班记录单</div>
    <div class="meta">
      <span><strong>病区：</strong>${escapeHtml(wardName)}</span>
      <span><strong>交班日期：</strong>${escapeHtml(shiftDate.value)}</span>
      <span><strong>班次：</strong>${escapeHtml(shiftLabel)}</span>
      <span><strong>状态：</strong>${escapeHtml(statusLabel)}</span>
    </div>
  </div>
  ${statsHtml}
  <div class="sec">
    <div class="sec-title">一、护士长叮嘱与重点注意事项</div>
    <div class="sec-body">${escapeHtml(memo.value.trim() || '（无特别叮嘱）')}</div>
  </div>
  <div class="sec">
    <div class="sec-title">二、交班报告正文</div>
    <div class="sec-body">${escapeHtml(reportText.value.trim() || '（未填写报告正文）')}</div>
  </div>
  <div class="sign-area">
    <div class="sign-col">
      <div class="sign-row"><span class="sign-label">交班人：</span><span>${escapeHtml(record.value?.submitByName || '________________')}</span></div>
      <div class="sign-row"><span class="sign-label">提交时间：</span><span>${escapeHtml(fmt(record.value?.submitTime))}</span></div>
      <div class="sign-row"><span class="sign-label">指定接班：</span><span>${escapeHtml(record.value?.targetReceiverNames || '—')}</span></div>
    </div>
    <div class="sign-col">
      <div class="sign-row"><span class="sign-label">接班人：</span><span>${escapeHtml(record.value?.receiverName || '（待小程序确认）')}</span></div>
      <div class="sign-row"><span class="sign-label">电子签名：</span>${signImgHtml}</div>
      <div class="sign-row"><span class="sign-label">确认时间：</span><span>${escapeHtml(fmt(record.value?.receiveTime))}</span></div>
      ${record.value?.handoverBedCount ? `<div class="sign-row"><span class="sign-label">移交床位：</span><span>共 ${record.value.handoverBedCount} 床（${escapeHtml(record.value.handoverBedNos || '')}）</span></div>` : ''}
    </div>
  </div>
  <div class="doc-foot">
    <span>单据编号：${escapeHtml(record.value?.id ? `HO-${record.value.id}` : '草稿未归档')}</span>
    <span>打印时间：${escapeHtml(printTime)}</span>
  </div>
</body>
</html>`);
  doc.close();

  const doPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1000);
  };

  // 等待签名图加载完成后再触发打印，避免签名空白
  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.onload = () => setTimeout(doPrint, 120);
    img.onerror = () => setTimeout(doPrint, 120);
  } else {
    setTimeout(doPrint, 200);
  }
};

const openHistory = async (h: any) => {
  shiftDate.value = h.shiftDate;
  shiftType.value = h.shiftType;
  await loadCurrent();
};

onMounted(async () => {
  const qWard = Number(route.query.wardId || 0);
  if (qWard > 0) wardId.value = qWard;
  if (typeof route.query.shiftDate === 'string' && route.query.shiftDate) {
    shiftDate.value = route.query.shiftDate;
  }
  if (route.query.shiftType === 'DAY' || route.query.shiftType === 'NIGHT') {
    shiftType.value = route.query.shiftType;
  }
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
.roster-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 18px;
  padding: 10px 14px;
  margin-bottom: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
}
.roster-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.roster-label {
  color: #475569;
  font-weight: 500;
}
.roster-empty {
  color: #94a3b8;
  font-size: 12px;
}
</style>
