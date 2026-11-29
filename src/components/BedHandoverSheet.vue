<template>
  <div class="sheet-wrap" v-loading="loading">
    <!-- 全病区速览条（对应手写活页本右上角汇总） -->
    <div class="summary-bar" v-if="sheet">
      <div class="sum-chips">
        <span class="sum-chip">在院 <b>{{ sheet.summary.totalPatients }}</b> 人</span>
        <span class="sum-chip chip-blue" v-if="sheet.summary.newBeds.length">
          New新入：<b>{{ sheet.summary.newBeds.join('、') }}</b>
        </span>
        <span class="sum-chip chip-purple" v-if="sheet.summary.level1Beds.length">
          特/I级：<b>{{ sheet.summary.level1Beds.join('、') }}</b>
        </span>
        <span class="sum-chip chip-teal" v-if="sheet.summary.ioBeds.length">
          记出入量：<b>{{ sheet.summary.ioBeds.join('、') }}</b>
        </span>
        <span class="sum-chip chip-orange" v-if="sheet.summary.infusingBeds.length">
          在滴补液：<b>{{ sheet.summary.infusingBeds.join('、') }}</b>
        </span>
        <span class="sum-chip chip-red">
          待办未完 <b>{{ sheet.summary.pendingTodoCount }}</b> 项
        </span>
      </div>
      <div class="sum-links">
        <el-button link type="primary" size="small" @click="router.push('/special-handover')">
          打开图5《每日特殊事项簿》(已自动同步) →
        </el-button>
      </div>
    </div>

    <!-- 筛选与操作栏 -->
    <div class="sheet-toolbar">
      <div class="tb-left">
        <el-radio-group v-model="selectedGroupId" size="small" @change="loadSheet">
          <el-radio-button :label="null">全部床位</el-radio-button>
          <el-radio-button
            v-for="g in dutyGroups"
            :key="g.id"
            :label="g.id"
          >
            {{ g.groupName }}({{ g.bedRangeDesc }})
          </el-radio-button>
        </el-radio-group>

        <el-checkbox v-model="onlyHighlight" style="margin-left: 10px">仅看红字/待办</el-checkbox>

        <el-input
          v-model="keyword"
          size="small"
          placeholder="搜床号 / 姓名 / 诊断"
          clearable
          style="width: 170px; margin-left: 8px"
        />
      </div>

      <div class="tb-right">
        <el-button size="small" @click="loadSheet">刷新</el-button>
        <el-button size="small" type="warning" plain @click="printLooseLeafA4" :disabled="filteredBeds.length === 0">
          打印 A4 活页交班单
        </el-button>
        <el-button size="small" type="primary" :loading="generating" @click="handleGenerateReport">
          一键汇总生成交班报告
        </el-button>
      </div>
    </div>

    <!-- 逐床电子活页表（1:1 还原手写本黑字底稿 + 红字重点/待办） -->
    <div class="bed-list" v-if="filteredBeds.length > 0">
      <div
        v-for="b in filteredBeds"
        :key="b.patientId"
        class="bed-card"
        :class="{ 'is-star-bed': b.hasStar, 'has-red': b.hasRedHighlight }"
      >
        <!-- 左列：床号、姓名、诊断 -->
        <div class="col-bed">
          <div class="bed-no-line">
            <span v-if="b.hasStar" class="star-mark" title="重点关注">★</span>
            <span class="bed-no">{{ b.bedNo }}</span>
            <span class="p-name">{{ b.patientName }}</span>
            <span class="p-new" v-if="b.isNew">New</span>
          </div>
          <div class="bed-sub">
            <span class="diag" :title="b.diagnosis">{{ b.diagnosis || '暂无诊断' }}</span>
          </div>
          <div class="bed-meta">
            {{ b.hospitalNo }}
          </div>
        </div>

        <!-- 中列：黑字底稿（自动继承 + 图5右侧12项导管/巡视 + 手工底稿） -->
        <div class="col-base">
          <div class="col-caption">黑字底稿（自动延续 · 含图5导管/巡视）</div>
          <div class="tag-flow">
            <span v-for="(t, i) in b.autoBaseTags" :key="'ab-' + i" class="base-tag auto-tag">
              {{ t }}
            </span>
            <span
              v-for="n in b.baseNotes"
              :key="'bn-' + n.id"
              class="base-tag manual-tag"
            >
              {{ n.content }}
              <button type="button" class="mini-del" title="移除底稿" @click="removeNote(n.id)">×</button>
            </span>
            <span v-if="b.autoBaseTags.length === 0 && b.baseNotes.length === 0" class="muted-text">
              常规护理
            </span>
          </div>
        </div>

        <!-- 右列：红字重点 & 跨班待办（含图5左侧7项警示 + 在滴补液 + 出入量预警） -->
        <div class="col-red">
          <div class="col-caption red-caption">红字重点 & 明日待办（未完自动滚存下一班）</div>

          <!-- 自动带入警示（图5左侧7项 / 补液 / 出入量） -->
          <div class="alert-flow" v-if="b.autoRedAlerts.length > 0">
            <span v-for="(a, i) in b.autoRedAlerts" :key="'al-' + i" class="auto-alert-chip">
              {{ a }}
            </span>
          </div>

          <!-- 手工红字重点 -->
          <div class="note-lines" v-if="b.redNotes.length > 0">
            <div v-for="n in b.redNotes" :key="'rn-' + n.id" class="red-line">
              <button
                type="button"
                class="star-btn"
                :class="{ on: n.isStar }"
                title="切换重点标星"
                @click="toggleStar(n.id)"
              >★</button>
              <span class="red-text">{{ n.content }}</span>
              <span class="note-by">{{ n.createdByName }}</span>
              <button type="button" class="mini-del" title="删除" @click="removeNote(n.id)">×</button>
            </div>
          </div>

          <!-- 跨班滚存待办（明日检查/治疗/服泻药/复查） -->
          <div class="todo-lines" v-if="b.todos.length > 0">
            <div
              v-for="t in b.todos"
              :key="'td-' + t.id"
              class="todo-line"
              :class="{ done: t.status === 'DONE' }"
            >
              <el-checkbox
                :model-value="t.status === 'DONE'"
                @change="toggleDone(t.id)"
              />
              <span class="todo-badge">待办</span>
              <span class="todo-text">{{ t.content }}</span>
              <span class="note-by" v-if="t.status === 'DONE'">
                ✓ {{ t.doneByName }}
              </span>
              <span class="note-by" v-else>
                {{ t.shiftDate }}
              </span>
              <button type="button" class="mini-del" title="删除" @click="removeNote(t.id)">×</button>
            </div>
          </div>

          <div
            v-if="b.autoRedAlerts.length === 0 && b.redNotes.length === 0 && b.todos.length === 0"
            class="muted-text"
          >
            暂无红字重点或待办
          </div>
        </div>

        <!-- 最右：快捷录入 -->
        <div class="col-act">
          <el-button size="small" type="danger" plain @click="openAddDialog(b, 'RED')">+ 记红字</el-button>
          <el-button size="small" type="warning" plain @click="openAddDialog(b, 'TODO')">+ 加待办</el-button>
          <el-button size="small" plain @click="openAddDialog(b, 'BASE')">+ 底稿</el-button>
        </div>
      </div>
    </div>

    <el-empty v-else description="当前病区暂无在院病患（在「病患档案管理」收治患者后自动展示 1~38 床活页）" />

    <!-- 快捷录入弹窗 -->
    <el-dialog
      v-model="addDialogVisible"
      :title="`记录交班 · ${addTarget.bedNo} ${addTarget.patientName}`"
      width="560px"
    >
      <el-form :model="addForm" label-width="88px">
        <el-form-item label="记录类型">
          <el-radio-group v-model="addForm.noteType">
            <el-radio-button label="RED">红字重点（本班变化）</el-radio-button>
            <el-radio-button label="TODO">跨班待办（明日检查/治疗）</el-radio-button>
            <el-radio-button label="BASE">黑字底稿（持续延续）</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="常用速记词">
          <div class="quick-chips">
            <button
              v-for="tag in activeQuickTags"
              :key="tag"
              type="button"
              class="q-chip"
              @click="appendQuickTag(tag)"
            >
              + {{ tag }}
            </button>
          </div>
        </el-form-item>

        <el-form-item label="交班内容" required>
          <el-input
            v-model="addForm.content"
            type="textarea"
            :rows="3"
            maxlength="300"
            show-word-limit
            placeholder="可直接点上方速记词，或手工输入（例如：明行胃肠镜检查，今晚19:00服聚乙二醇两包并禁食）"
          />
        </el-form-item>

        <el-form-item label="重点标星" v-if="addForm.noteType !== 'BASE'">
          <el-checkbox v-model="addForm.isStarBool">标为 ★ 高危/重点关注床位</el-checkbox>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="addDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submittingNote" @click="submitNote">保存记录</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '../utils/request';

const props = defineProps<{
  wardId?: number;
  shiftDate: string;
  shiftType: string;
  wardName?: string;
}>();

const emit = defineEmits<{
  (e: 'report-generated', reportText: string): void;
}>();

const router = useRouter();
const loading = ref(false);
const generating = ref(false);
const sheet = ref<any>(null);
const selectedGroupId = ref<number | null>(null);
const onlyHighlight = ref(false);
const keyword = ref('');

const dutyGroups = computed(() => sheet.value?.dutyGroups || []);
const beds = computed(() => sheet.value?.beds || []);

const filteredBeds = computed(() => {
  return beds.value.filter((b: any) => {
    if (onlyHighlight.value && !b.hasRedHighlight) return false;
    if (keyword.value.trim()) {
      const kw = keyword.value.trim().toLowerCase();
      const hit =
        String(b.bedNo || '').toLowerCase().includes(kw) ||
        String(b.patientName || '').toLowerCase().includes(kw) ||
        String(b.diagnosis || '').toLowerCase().includes(kw);
      if (!hit) return false;
    }
    return true;
  });
});

const loadSheet = async () => {
  if (!props.wardId) return;
  loading.value = true;
  try {
    sheet.value = await request.get('/admin/bed-handover/sheet', {
      params: {
        wardId: props.wardId,
        date: props.shiftDate,
        shiftCode: props.shiftType,
        dutyGroupId: selectedGroupId.value || undefined
      }
    });
  } finally {
    loading.value = false;
  }
};

watch(
  () => [props.wardId, props.shiftDate, props.shiftType],
  () => {
    loadSheet();
  },
  { immediate: true }
);

// ===== 快捷录入 =====
const addDialogVisible = ref(false);
const submittingNote = ref(false);
const addTarget = reactive({ patientId: 0, bedNo: '', patientName: '' });
const addForm = reactive({
  noteType: 'RED',
  content: '',
  isStarBool: false
});

const activeQuickTags = computed(() => {
  if (addForm.noteType === 'BASE') {
    return sheet.value?.quickBaseTags || [];
  }
  return sheet.value?.quickRedTags || [];
});

const openAddDialog = (bed: any, type: 'BASE' | 'RED' | 'TODO') => {
  addTarget.patientId = bed.patientId;
  addTarget.bedNo = bed.bedNo;
  addTarget.patientName = bed.patientName;
  addForm.noteType = type;
  addForm.content = '';
  addForm.isStarBool = false;
  addDialogVisible.value = true;
};

const appendQuickTag = (tag: string) => {
  addForm.content = addForm.content ? `${addForm.content}，${tag}` : tag;
};

const submitNote = async () => {
  if (!addForm.content.trim()) {
    ElMessage.warning('请输入或点选交班内容');
    return;
  }
  submittingNote.value = true;
  try {
    await request.post('/admin/bed-handover/note', {
      wardId: props.wardId,
      patientId: addTarget.patientId,
      noteType: addForm.noteType,
      content: addForm.content.trim(),
      isStar: addForm.isStarBool ? 1 : 0,
      shiftDate: props.shiftDate,
      shiftCode: props.shiftType
    });
    ElMessage.success('已记录到活页交班本');
    addDialogVisible.value = false;
    loadSheet();
  } finally {
    submittingNote.value = false;
  }
};

const toggleDone = async (id: number) => {
  await request.post(`/admin/bed-handover/note/${id}/toggle-done`);
  loadSheet();
};

const toggleStar = async (id: number) => {
  await request.post(`/admin/bed-handover/note/${id}/toggle-star`);
  loadSheet();
};

const removeNote = async (id: number) => {
  await request.delete(`/admin/bed-handover/note/${id}`);
  loadSheet();
};

const handleGenerateReport = async () => {
  if (!props.wardId) return;
  generating.value = true;
  try {
    const res: any = await request.post('/admin/bed-handover/generate-report', {
      wardId: props.wardId,
      shiftDate: props.shiftDate,
      shiftCode: props.shiftType
    });
    ElMessage.success(`已汇总 ${res.bedCount || 0} 张床位到交班报告草稿`);
    emit('report-generated', res.reportText || '');
  } finally {
    generating.value = false;
  }
};

const esc = (s?: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** 按手写活页本样式打印 A4 逐床交班单（黑字底稿 + 红字重点/待办） */
const printLooseLeafA4 = () => {
  const s = sheet.value;
  if (!s) return;
  const shiftMap: Record<string, string> = {
    DAY_7: '日七班', NIGHT: '夜班', DAY: '日班',
    SPLIT: '两头班', MORNING: '早班', ELEVEN_7: '十一七'
  };
  const currentNames = (s.roster?.currentDuty || []).map((n: any) => n.realName).join('、') || '________';
  const nextNames = (s.roster?.nextDuty || []).map((n: any) => n.realName).join('、') || '________';

  const rowsHtml = filteredBeds.value
    .map((b: any) => {
      const baseParts = [
        b.diagnosis || '',
        ...(b.autoBaseTags || []),
        ...(b.baseNotes || []).map((n: any) => n.content)
      ].filter(Boolean);
      const redParts = [
        ...(b.autoRedAlerts || []),
        ...(b.redNotes || []).map((n: any) => (n.isStar ? '★' : '') + n.content),
        ...(b.todos || [])
          .filter((t: any) => t.status === 'ACTIVE')
          .map((t: any) => '【待办】' + t.content)
      ].filter(Boolean);

      return `<tr>
        <td class="c-bed">${b.hasStar ? '<span class="red">★</span>' : ''}<b>${esc(b.bedNo)}</b> ${esc(b.patientName)}</td>
        <td class="c-base">${esc(baseParts.join(' · ') || '常规')}</td>
        <td class="c-red">${redParts.length ? `<span class="red">${esc(redParts.join('；'))}</span>` : ''}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>电子活页交班单</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    body { font-family: "Microsoft YaHei", sans-serif; color: #111; font-size: 11px; margin: 0; }
    .head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 8px; }
    .head h1 { margin: 0; font-size: 16px; }
    .meta { font-size: 11px; color: #333; margin-bottom: 6px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #888; padding: 4px 6px; text-align: left; vertical-align: top; line-height: 1.45; }
    th { background: #f1f5f9; font-size: 11px; }
    .c-bed { width: 18%; white-space: nowrap; }
    .c-base { width: 40%; }
    .c-red { width: 42%; }
    .red { color: #dc2626; font-weight: 600; }
  </style></head><body>
  <div class="head">
    <h1>${esc(props.wardName || '病区')} · 电子活页交班单</h1>
    <span>日期：${esc(props.shiftDate)} ｜ 班次：${esc(shiftMap[props.shiftType] || props.shiftType)}</span>
  </div>
  <div class="meta">
    <span>交班：${esc(currentNames)}</span>
    <span>接班：${esc(nextNames)}</span>
    <span>在院：${s.summary.totalPatients}人 ｜ 特/I级：${esc(s.summary.level1Beds.join('、') || '无')} ｜ 记出入量：${esc(s.summary.ioBeds.join('、') || '无')}</span>
  </div>
  <table>
    <thead><tr><th>床号 / 姓名</th><th>黑字底稿（诊断 / 护理 / 导管）</th><th>红字重点 & 明日待办</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  </body></html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => document.body.removeChild(iframe), 1000);
  }, 200);
};
</script>

<style scoped>
.sheet-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.summary-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.sum-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.sum-chip {
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #1e293b;
}
.chip-blue { background: #dbeafe; color: #1d4ed8; }
.chip-purple { background: #ede9fe; color: #6d28d9; }
.chip-teal { background: #ccfbf1; color: #0f766e; }
.chip-orange { background: #ffedd5; color: #c2410c; }
.chip-red { background: #fee2e2; color: #b91c1c; }

.sheet-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.tb-left, .tb-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.bed-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bed-card {
  display: grid;
  grid-template-columns: 165px 1fr 1.25fr 185px;
  gap: 12px;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #cbd5e1;
  border-radius: 6px;
  align-items: start;
}
.bed-card.has-red {
  border-left-color: #f97316;
}
.bed-card.is-star-bed {
  border-left-color: #dc2626;
  background: #fffafa;
}
.bed-no-line {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
}
.star-mark {
  color: #dc2626;
  font-size: 15px;
}
.bed-no {
  font-weight: 700;
  color: #0f172a;
}
.p-name {
  font-weight: 600;
  color: #1e293b;
}
.p-new {
  font-size: 11px;
  background: #2563eb;
  color: #fff;
  padding: 0 5px;
  border-radius: 3px;
}
.bed-sub {
  margin-top: 4px;
  font-size: 12px;
  color: #334155;
}
.bed-meta {
  margin-top: 2px;
  font-size: 11px;
  color: #94a3b8;
  font-family: monospace;
}

.col-caption {
  font-size: 11px;
  color: #64748b;
  margin-bottom: 5px;
}
.red-caption {
  color: #dc2626;
}
.tag-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.base-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  padding: 2px 7px;
  border-radius: 4px;
  color: #0f172a;
}
.auto-tag {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
}
.manual-tag {
  background: #fff;
  border: 1px solid #94a3b8;
}

.alert-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 5px;
}
.auto-alert-chip {
  font-size: 12px;
  padding: 2px 7px;
  border-radius: 4px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-weight: 600;
}

.note-lines, .todo-lines {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 4px;
}
.red-line, .todo-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  line-height: 1.4;
}
.red-text {
  color: #dc2626;
  font-weight: 600;
}
.todo-badge {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 3px;
  background: #fff7ed;
  border: 1px solid #fdba74;
  color: #c2410c;
  flex-shrink: 0;
}
.todo-text {
  color: #b91c1c;
  font-weight: 500;
}
.todo-line.done .todo-text {
  text-decoration: line-through;
  color: #94a3b8;
  font-weight: 400;
}
.note-by {
  font-size: 11px;
  color: #94a3b8;
  margin-left: auto;
  white-space: nowrap;
}
.star-btn {
  border: none;
  background: transparent;
  cursor: pointer;
  color: #cbd5e1;
  font-size: 14px;
  padding: 0;
}
.star-btn.on {
  color: #dc2626;
}
.mini-del {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 14px;
  padding: 0 2px;
}
.mini-del:hover {
  color: #ef4444;
}
.muted-text {
  font-size: 12px;
  color: #94a3b8;
}
.col-act {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: flex-end;
}
.quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.q-chip {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 12px;
  cursor: pointer;
  color: #1e293b;
}
.q-chip:hover {
  border-color: #ef4444;
  color: #dc2626;
  background: #fef2f2;
}
</style>
