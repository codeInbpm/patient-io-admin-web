<template>
  <div class="fb-page">
    <!-- 页头：固定处理人身份，不做转交入口 -->
    <div class="page-head">
      <div class="title-group">
        <h1>反馈处理中心</h1>
        <p class="sub">护士端上报的症状、家属提出的更正与诉求，在这里统一核对、处置并回传结果</p>
      </div>
      <div class="head-actions">
        <span class="stamp">数据更新于 {{ stamp }}</span>
        <el-select
          v-model="wardId"
          placeholder="全部病区"
          clearable
          style="width: 150px"
          size="default"
          @change="reload"
        >
          <el-option v-for="w in wards" :key="w.id" :label="w.wardName" :value="w.id" />
        </el-select>
        <el-button :icon="Refresh" @click="reload">刷新</el-button>
      </div>
    </div>

    <!-- KPI -->
    <div class="kpi-row">
      <div class="kpi">
        <span class="kpi-label">待处理</span>
        <span class="kpi-val">{{ summary.pendingTotal || 0 }}<em>件</em></span>
        <span class="kpi-foot">更正 {{ summary.correction || 0 }} · 症状 {{ summary.symptom || 0 }} · 家属 {{ summary.family || 0 }}</span>
      </div>
      <div class="kpi danger">
        <span class="kpi-label">已超时</span>
        <span class="kpi-val">{{ summary.overdue || 0 }}<em>件</em></span>
        <span class="kpi-foot">症状 15 分钟 · 更正 4 小时 · 家属 2 小时</span>
      </div>
      <div class="kpi">
        <span class="kpi-label">今日已处理</span>
        <span class="kpi-val">{{ summary.handledToday || 0 }}<em>件</em></span>
        <span class="kpi-foot">含修正、核对、驳回、转交</span>
      </div>
      <div class="kpi">
        <span class="kpi-label">平均处理时长</span>
        <span class="kpi-val">{{ summary.avgHandleMinutes || 0 }}<em>分钟</em></span>
        <span class="kpi-foot">按今日已结案事项统计</span>
      </div>
    </div>

    <div class="split">
      <!-- 左：列表 -->
      <section class="panel list-panel">
        <div class="tabs">
          <button :class="['tab', tab === 'PENDING' ? 'on' : '']" @click="switchTab('PENDING')">
            待处理<span class="cnt">{{ summary.pendingTotal || 0 }}</span>
          </button>
          <button :class="['tab', tab === 'DONE' ? 'on' : '']" @click="switchTab('DONE')">
            已处理
          </button>
          <div class="tab-spacer"></div>
          <el-input
            v-model="keyword"
            placeholder="床号 / 姓名 / 住院号"
            clearable
            size="small"
            style="width: 180px"
            @keyup.enter="reload"
            @clear="reload"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
        </div>

        <div class="chips">
          <button
            v-for="c in categories"
            :key="c.value"
            :class="['chip', category === c.value ? 'on' : '']"
            @click="setCategory(c.value)"
          >
            {{ c.label }}
          </button>
          <span class="chips-hint" v-if="tab === 'PENDING'">按「超时 → 高优 → 等待最久」排序</span>
        </div>

        <div class="list-head">
          <span>患者 / 事项</span>
          <span>上报</span>
          <span>等待</span>
        </div>

        <div class="list-body" v-loading="loading">
          <button
            v-for="item in items"
            :key="item.id"
            :class="['row', { active: current && current.id === item.id, overdue: item.overdue }]"
            @click="select(item)"
          >
            <div class="row-main">
              <div class="row-line1">
                <span class="bed">{{ item.bedNo || '—' }}</span>
                <span class="name">{{ item.patientName }}</span>
                <span :class="['type', item.category === 'SYMPTOM' ? 't-sym' : (item.category === 'FAMILY' ? 't-fam' : 't-fix')]">
                  {{ item.typeLabel }}
                </span>
                <span v-if="item.level === 'HIGH'" class="lv">高优</span>
              </div>
              <div class="row-line2">{{ itemTitle(item) }}</div>
              <div class="row-line3">
                {{ item.reporter }} · {{ fmt(item.createTime) }}
                <span v-if="item.status !== 'PENDING'" class="done-tag">{{ statusLabel(item.status) }}</span>
              </div>
            </div>
            <div class="row-wait">
              <span :class="item.overdue ? 'wait-over' : 'wait-normal'">{{ waitText(item) }}</span>
              <span v-if="item.overdue" class="wait-sub">超时</span>
            </div>
          </button>

          <div v-if="!loading && items.length === 0" class="empty">
            <el-icon><CircleCheck /></el-icon>
            <p>{{ tab === 'PENDING' ? '当前没有待处理事项' : '还没有处理记录' }}</p>
            <span>{{ tab === 'PENDING' ? '护士端与家属端的新上报会自动出现在这里' : '' }}</span>
          </div>
        </div>

        <div class="pager" v-if="total > size">
          <span>共 {{ total }} 条</span>
          <el-pagination
            small
            layout="prev, pager, next"
            :total="total"
            :page-size="size"
            v-model:current-page="page"
            @current-change="load"
          />
        </div>
      </section>

      <!-- 右：详情与处置 -->
      <aside class="panel detail-panel" v-if="current">
        <div class="d-head">
          <div>
            <div class="d-code">{{ current.code }}</div>
            <div class="d-patient">
              <strong>{{ bedText(current.bedNo) }} {{ current.patientName }}</strong>
              <span>{{ current.wardName }} · {{ current.hospitalNo }}</span>
            </div>
          </div>
          <span :class="['d-status', current.status === 'PENDING' ? (current.overdue ? 's-over' : 's-pending') : 's-done']">
            {{ current.status === 'PENDING' ? (current.overdue ? '已超时' : '待处理') : statusLabel(current.status) }}
          </span>
        </div>

        <div class="d-body">
          <!-- 上报原话 -->
          <div class="block">
            <div class="block-title">
              {{ current.category === 'SYMPTOM' ? '症状描述' : (current.category === 'FAMILY' ? '家属诉求' : '反馈原因') }}
              <span class="block-meta">{{ current.reporter }} · {{ fmt(current.createTime) }}</span>
            </div>
            <div class="quote">{{ current.reason || '（未填写说明）' }}</div>
          </div>

          <!-- 更正类：原值 → 修正值 -->
          <div class="block" v-if="current.category === 'INTAKE' || current.category === 'OUTPUT'">
            <div class="block-title">原记录</div>
            <div class="diff">
              <div class="diff-row"><span>记录时间</span><b>{{ fmt(current.recordTime) }}</b></div>
              <div class="diff-row"><span>记录项目</span><b>{{ current.itemName || '—' }}</b></div>
              <div class="diff-row"><span>原记录值</span><b>{{ amountText(current.amount) }}</b></div>
              <div class="diff-row" v-if="current.correctedAmount !== null && current.correctedAmount !== undefined">
                <span>修正后</span>
                <b class="ok">{{ amountText(current.correctedAmount) }}</b>
              </div>
            </div>
          </div>

          <!-- 症状类：发生时间与量 -->
          <div class="block" v-if="current.category === 'SYMPTOM'">
            <div class="block-title">症状信息</div>
            <div class="diff">
              <div class="diff-row"><span>症状</span><b>{{ current.itemName }}</b></div>
              <div class="diff-row"><span>发生时间</span><b>{{ fmt(current.recordTime) }}</b></div>
              <div class="diff-row" v-if="current.amount !== null"><span>记录量</span><b>{{ amountText(current.amount) }}</b></div>
            </div>
          </div>

          <!-- 已处理：结果 -->
          <div class="block" v-if="current.status !== 'PENDING'">
            <div class="block-title">处理结果</div>
            <div class="result">
              <div class="result-row">
                <span>处理方式</span><b>{{ actionLabel(current.handleAction) }}</b>
              </div>
              <div class="result-row" v-if="current.handleNote">
                <span>处理说明</span><b>{{ current.handleNote }}</b>
              </div>
              <div class="result-row">
                <span>处理人</span><b>{{ current.handlerName || '—' }} · {{ fmt(current.handleTime) }}</b>
              </div>
              <div class="result-row">
                <span>处理用时</span><b>{{ current.handleMinutes != null ? current.handleMinutes + ' 分钟' : '—' }}</b>
              </div>
              <div class="result-row">
                <span>结果回传</span>
                <b class="ok">{{ current.syncStatus === 'SYNCED' ? '已同步至小程序端' : '待同步' }}</b>
              </div>
            </div>
          </div>

          <!-- 处置区 -->
          <div class="block" v-if="current.status === 'PENDING'">
            <div class="block-title">
              处理方式
              <span class="block-meta" v-if="!canHandle">当前角色只读</span>
            </div>

            <div class="readonly-tip" v-if="!canHandle">
              本院反馈由护士长统一处置，管理员可查看处理过程但不能改写临床记录。
            </div>

            <template v-else>
              <div class="opts">
                <button
                  v-for="opt in actionOptions"
                  :key="opt.value"
                  :class="['opt', action === opt.value ? 'on' : '']"
                  @click="chooseAction(opt.value)"
                >
                  <el-icon><component :is="opt.icon" /></el-icon>
                  <span>{{ opt.label }}</span>
                </button>
              </div>

              <!-- 修正数值 -->
              <div class="field" v-if="action === 'FIX'">
                <label>修正后数值 <i>*</i></label>
                <div class="amount-input">
                  <el-input v-model="form.to" placeholder="请输入核对后的数值" />
                  <span class="unit">ml</span>
                </div>
                <div class="diff-live" v-if="form.to !== ''">
                  <span class="old">{{ amountText(current.amount) }}</span>
                  <span class="arrow">→</span>
                  <span class="new">{{ form.to }} ml</span>
                </div>
              </div>

              <!-- 驳回原因 / 转交意见 / 回复内容 -->
              <div class="field" v-if="action === 'REJECT' || action === 'REFER' || action === 'REPLY' || action === 'CONFIRM'">
                <label>
                  {{ noteLabel }}
                  <i v-if="action !== 'CONFIRM'">*</i>
                </label>
                <el-input
                  v-model="form.note"
                  type="textarea"
                  :rows="3"
                  :placeholder="notePlaceholder"
                  maxlength="200"
                  show-word-limit
                />
              </div>

              <!-- 延后 -->
              <div class="field" v-if="action === 'DEFER'">
                <label>延后处理</label>
                <el-radio-group v-model="form.defer">
                  <el-radio-button :label="30">30 分钟</el-radio-button>
                  <el-radio-button :label="60">1 小时</el-radio-button>
                  <el-radio-button :label="120">2 小时</el-radio-button>
                </el-radio-group>
              </div>
            </template>
          </div>
        </div>

        <div class="d-foot" v-if="current.status === 'PENDING' && canHandle">
          <span class="foot-hint">{{ footHint }}</span>
          <el-button @click="select(current)">重置</el-button>
          <el-button type="primary" :loading="submitting" @click="submit">提交处理</el-button>
        </div>
      </aside>

      <aside class="panel detail-panel empty-detail" v-else>
        <el-icon><ChatLineSquare /></el-icon>
        <p>从左侧选择一条反馈</p>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Refresh,
  Search,
  CircleCheck,
  ChatLineSquare,
  EditPen,
  CircleCheckFilled,
  CloseBold,
  Promotion,
  ChatDotRound,
  Timer
} from '@element-plus/icons-vue';
import request from '../../utils/request';
import { hasPerm } from '../../utils/auth';
import { useNoticeStore } from '../../store/notice';
import { useWardStore } from '../../store/ward';
import { useRoute } from 'vue-router';

interface FeedbackItem {
  id: number;
  code: string;
  category: string;
  typeLabel: string;
  level: string;
  patientId: number;
  patientName: string;
  bedNo: string;
  wardName: string;
  hospitalNo: string;
  amount: number | null;
  correctedAmount: number | null;
  itemName: string;
  recordTime: string;
  reason: string;
  status: string;
  handleAction: string;
  handleNote: string;
  handlerName: string;
  syncStatus: string;
  reporter: string;
  createTime: string;
  handleTime: string;
  waitMinutes: number;
  overdue: boolean;
  overdueMinutes: number;
  handleMinutes: number | null;
}

const route = useRoute();
const notice = useNoticeStore();
const wardStore = useWardStore();
const canHandle = hasPerm('feedback:handle');

const wards = ref<any[]>([]);
const wardId = ref<number | undefined>(undefined);
const items = ref<FeedbackItem[]>([]);
const summary = ref<any>({});
const total = ref(0);
const page = ref(1);
const size = 12;
const tab = ref<'PENDING' | 'DONE'>('PENDING');
const category = ref('ALL');
const keyword = ref('');
const loading = ref(false);
const submitting = ref(false);
const current = ref<FeedbackItem | null>(null);
const action = ref('');
const stamp = ref('—');

const form = reactive({
  to: '',
  note: '',
  defer: 30
});

const categories = [
  { value: 'ALL', label: '全部' },
  { value: 'CORRECTION', label: '数据更正' },
  { value: 'SYMPTOM', label: '症状上报' },
  { value: 'FAMILY', label: '家属反馈' }
];

const actionOptions = computed(() => {
  if (!current.value) return [];
  if (current.value.category === 'SYMPTOM') {
    return [
      { value: 'CONFIRM', label: '已处置', icon: CircleCheckFilled },
      { value: 'REFER', label: '通知医生', icon: Promotion },
      { value: 'DEFER', label: '延后处理', icon: Timer }
    ];
  }
  if (current.value.category === 'FAMILY') {
    return [
      { value: 'REPLY', label: '已回复家属', icon: ChatDotRound },
      { value: 'REFER', label: '转交处理', icon: Promotion },
      { value: 'DEFER', label: '延后处理', icon: Timer }
    ];
  }
  return [
    { value: 'FIX', label: '修正数值', icon: EditPen },
    { value: 'CONFIRM', label: '核对无误', icon: CircleCheckFilled },
    { value: 'REJECT', label: '驳回重记', icon: CloseBold },
    { value: 'DEFER', label: '延后处理', icon: Timer }
  ];
});

const noteLabel = computed(() => {
  if (action.value === 'REJECT') return '驳回原因';
  if (action.value === 'REFER') return '转交意见';
  if (action.value === 'REPLY') return '回复内容';
  return '核对说明';
});

const notePlaceholder = computed(() => {
  if (action.value === 'REJECT') return '说明哪里记错了，家属端会看到这段文字并按要求重记';
  if (action.value === 'REFER') return '写明需要医生关注的问题';
  if (action.value === 'REPLY') return '写下已回复给家属的内容，便于追溯';
  return '可补充核对依据（选填）';
});

const footHint = computed(() => {
  if (!action.value) return '请选择处理方式';
  if (action.value === 'FIX') return '提交后将改写原记录并写入审计';
  if (action.value === 'REJECT') return '提交后将删除该条记录，并通知家属重记';
  if (action.value === 'DEFER') return '延后期间不计入超时';
  return '提交后结果将回传小程序端';
});

const fmt = (s?: string) => (s ? s.replace('T', ' ').slice(0, 16) : '—');

const bedText = (b?: string) => (b ? (b.endsWith('床') ? b : `${b}床`) : '—');

const amountText = (v: number | null) => {
  if (v === null || v === undefined) return '—';
  return `${Number(v)} ml`;
};

const waitText = (item: FeedbackItem) => {
  if (item.status !== 'PENDING') return '已结案';
  const m = item.waitMinutes;
  if (m < 60) return `${m} 分钟`;
  if (m < 1440) return `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
  return `${Math.floor(m / 1440)} 天`;
};

const itemTitle = (item: FeedbackItem) => {
  if (item.category === 'SYMPTOM') return `${item.itemName}，请尽快床旁核查`;
  if (item.category === 'FAMILY') return item.itemName || '家属诉求';
  return `${item.itemName} 记录为 ${amountText(item.amount)}`;
};

const statusLabel = (status: string) => {
  if (status === 'HANDLED') return '已处理';
  if (status === 'REJECTED') return '已驳回';
  if (status === 'RECORDED') return '已重记';
  return '待处理';
};

const actionLabel = (a: string) => {
  const map: Record<string, string> = {
    FIX: '通过并修正数值',
    CONFIRM: '核对无误，原记录成立',
    REJECT: '驳回，退回重新记录',
    REFER: '转交值班医生',
    REPLY: '已回复家属',
    DEFER: '延后处理'
  };
  return map[a] || '—';
};

const loadWards = async () => {
  try {
    wards.value = await wardStore.loadWards();
    const qWard = Number(route.query.wardId || 0);
    if (qWard > 0) {
      wardId.value = qWard;
      wardStore.setWard(qWard);
    } else {
      wardId.value = wardStore.selectedWardId || undefined;
    }
  } catch (e) {
    wards.value = [];
  }
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    const next = newId || undefined;
    if (next !== wardId.value) {
      wardId.value = next;
      reload();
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
    const res: any = await request.get('/admin/feedback/list', {
      params: {
        wardId: wardId.value,
        category: category.value,
        status: tab.value,
        keyword: keyword.value || undefined,
        page: page.value,
        size
      }
    });
    items.value = res?.items || [];
    total.value = res?.total || 0;
    summary.value = res?.summary || {};
    stamp.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    if (current.value) {
      const still = items.value.find((i) => i.id === current.value!.id);
      current.value = still || items.value[0] || null;
      if (current.value) select(current.value, true);
    } else {
      current.value = items.value[0] || null;
      if (current.value) select(current.value, true);
    }
    notice.refresh();
  } catch (e) {
    // 拦截器已提示
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  page.value = 1;
  load();
};

const switchTab = (t: 'PENDING' | 'DONE') => {
  tab.value = t;
  page.value = 1;
  current.value = null;
  load();
};

const setCategory = (c: string) => {
  category.value = c;
  page.value = 1;
  load();
};

const select = (item: FeedbackItem, keepAction = false) => {
  current.value = item;
  if (!keepAction) {
    form.to = '';
    form.note = '';
    form.defer = 30;
    action.value = '';
  }
};

const chooseAction = (value: string) => {
  action.value = value;
  form.note = '';
  if (value === 'FIX' && current.value && current.value.amount !== null) {
    form.to = String(current.value.amount);
  }
};

const submit = async () => {
  if (!current.value) return;
  if (!action.value) {
    ElMessage.warning('请先选择处理方式');
    return;
  }
  if (action.value === 'FIX') {
    if (form.to === '' || Number.isNaN(Number(form.to))) {
      ElMessage.warning('请填写修正后数值');
      return;
    }
    if (Number(form.to) < 0) {
      ElMessage.warning('修正后数值不能为负数');
      return;
    }
  }
  if (['REJECT', 'REFER', 'REPLY'].includes(action.value) && !form.note.trim()) {
    ElMessage.warning(noteLabel.value + '不能为空');
    return;
  }

  if (action.value === 'REJECT') {
    try {
      await ElMessageBox.confirm(
        '驳回会删除该条原始记录，并通知家属重新填写。确认继续？',
        '确认驳回',
        { type: 'warning', confirmButtonText: '确认驳回', cancelButtonText: '再想想' }
      );
    } catch {
      return;
    }
  }

  submitting.value = true;
  const targetId = current.value.id;
  const doneAction = action.value;
  try {
    await request.post(`/admin/feedback/${targetId}/handle`, {
      action: doneAction,
      correctedAmount: doneAction === 'FIX' ? Number(form.to) : undefined,
      note: form.note,
      deferMinutes: doneAction === 'DEFER' ? form.defer : undefined
    });
    ElMessage.success(doneAction === 'DEFER' ? '已延后，稍后继续处理' : '处理完成，结果已回传小程序端');
    action.value = '';
    form.note = '';
    form.to = '';

    // 处理完的事项移到「已处理」，直接切过去让人看到结果，而不是留在待办里凭空消失
    if (doneAction !== 'DEFER') {
      tab.value = 'DONE';
      page.value = 1;
    }
    await load();
    const next = items.value.find((i) => i.id === targetId);
    if (next) {
      current.value = next;
      select(next, true);
    }
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false;
  }
};

onMounted(async () => {
  await loadWards();
  await load();
});
</script>

<style scoped>
.fb-page {
  --primary: #0ea5e9;
  --primary-dark: #0369a1;
  --primary-bg: #e0f2fe;
  --line: #e2e8f0;
  --line-soft: #f1f5f9;
  --text: #0f172a;
  --muted: #64748b;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100%;
  color: var(--text);
  font-size: 13px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}
.title-group h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.title-group .sub {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 12px;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stamp {
  color: #94a3b8;
  font-size: 11px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.kpi {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.kpi.danger {
  border-color: #fecaca;
  background: #fffafa;
}
.kpi-label {
  color: var(--muted);
  font-size: 12px;
}
.kpi-val {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--text);
}
.kpi-val em {
  font-style: normal;
  font-size: 12px;
  font-weight: 400;
  color: var(--muted);
  margin-left: 4px;
}
.kpi.danger .kpi-val {
  color: #dc2626;
}
.kpi-foot {
  font-size: 11px;
  color: #94a3b8;
}

.split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 420px;
  gap: 12px;
  align-items: start;
  flex: 1;
  min-height: 0;
}
.panel {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px 0;
  border-bottom: 1px solid var(--line-soft);
}
.tab {
  background: none;
  border: none;
  padding: 8px 12px 10px;
  font-size: 13px;
  color: var(--muted);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  display: flex;
  align-items: center;
  gap: 6px;
}
.tab.on {
  color: var(--primary-dark);
  border-bottom-color: var(--primary);
  font-weight: 600;
}
.tab .cnt {
  background: var(--primary-bg);
  color: var(--primary-dark);
  border-radius: 9px;
  padding: 0 6px;
  font-size: 11px;
}
.tab-spacer {
  flex: 1;
}

.chips {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--line-soft);
  flex-wrap: wrap;
}
.chip {
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 14px;
  padding: 3px 11px;
  font-size: 12px;
  color: var(--muted);
  cursor: pointer;
}
.chip.on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-dark);
  font-weight: 500;
}
.chips-hint {
  margin-left: auto;
  font-size: 11px;
  color: #94a3b8;
}

.list-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 74px;
  padding: 7px 14px;
  font-size: 11px;
  color: #94a3b8;
  background: #fafcff;
  border-bottom: 1px solid var(--line-soft);
}
.list-head span:last-child {
  text-align: right;
}

.list-body {
  flex: 1;
  min-height: 280px;
  max-height: calc(100vh - 420px);
  overflow-y: auto;
}
.row {
  width: 100%;
  text-align: left;
  background: #fff;
  border: none;
  border-bottom: 1px solid var(--line-soft);
  border-left: 3px solid transparent;
  padding: 10px 14px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 74px;
  gap: 10px;
  cursor: pointer;
}
.row:hover {
  background: #f8fafc;
}
.row.active {
  background: #f0f9ff;
  border-left-color: var(--primary);
}
.row.overdue .bed {
  background: #fee2e2;
  color: #b91c1c;
}
.row-line1 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 3px;
}
.bed {
  background: #f1f5f9;
  color: #334155;
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
}
.name {
  font-weight: 600;
  font-size: 13px;
}
.type {
  font-size: 10px;
  border-radius: 3px;
  padding: 1px 5px;
  border: 1px solid;
}
.t-fix {
  color: #0369a1;
  border-color: #bae6fd;
  background: #f0f9ff;
}
.t-sym {
  color: #b91c1c;
  border-color: #fecaca;
  background: #fef2f2;
}
.t-fam {
  color: #92400e;
  border-color: #fde68a;
  background: #fffbeb;
}
.lv {
  font-size: 10px;
  color: #b91c1c;
  background: #fee2e2;
  border-radius: 3px;
  padding: 1px 5px;
}
.row-line2 {
  font-size: 12.5px;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row-line3 {
  margin-top: 3px;
  font-size: 11px;
  color: #94a3b8;
}
.done-tag {
  margin-left: 8px;
  color: #059669;
}
.row-wait {
  text-align: right;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}
.wait-normal {
  font-size: 12px;
  color: #475569;
}
.wait-over {
  font-size: 12px;
  color: #dc2626;
  font-weight: 600;
}
.wait-sub {
  font-size: 10px;
  color: #dc2626;
}

.empty {
  padding: 48px 0;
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
  font-size: 13px;
}
.empty span {
  font-size: 11px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  border-top: 1px solid var(--line-soft);
  font-size: 12px;
  color: var(--muted);
}

.detail-panel {
  max-height: calc(100vh - 168px);
}
.d-head {
  padding: 12px 14px;
  border-bottom: 1px solid var(--line-soft);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.d-code {
  font-size: 11px;
  color: #94a3b8;
  letter-spacing: 0.4px;
}
.d-patient {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 2px;
}
.d-patient strong {
  font-size: 15px;
}
.d-patient span {
  font-size: 11px;
  color: var(--muted);
}
.d-status {
  font-size: 11px;
  border-radius: 10px;
  padding: 2px 9px;
  white-space: nowrap;
}
.s-pending {
  background: #eff6ff;
  color: #1d4ed8;
}
.s-over {
  background: #fef2f2;
  color: #b91c1c;
}
.s-done {
  background: #ecfdf5;
  color: #047857;
}

.d-body {
  flex: 1;
  overflow-y: auto;
  padding: 0 14px 14px;
}
.block {
  padding: 11px 0;
  border-bottom: 1px dashed var(--line-soft);
}
.block:last-child {
  border-bottom: none;
}
.block-title {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.block-meta {
  font-weight: 400;
  font-size: 11px;
  color: #94a3b8;
}
.quote {
  background: #f8fafc;
  border-left: 2px solid #cbd5e1;
  padding: 8px 10px;
  border-radius: 0 4px 4px 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: #334155;
  white-space: pre-wrap;
}

.diff {
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
}
.diff-row {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 8px;
  padding: 6px 10px;
  font-size: 12px;
  border-bottom: 1px solid var(--line-soft);
}
.diff-row:last-child {
  border-bottom: none;
}
.diff-row span {
  color: var(--muted);
}
.diff-row b {
  font-weight: 500;
  color: #1e293b;
}
.diff-row b.ok {
  color: #047857;
}

.result {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 8px 10px;
}
.result-row {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 8px;
  font-size: 12px;
  padding: 3px 0;
}
.result-row span {
  color: #15803d;
}
.result-row b {
  font-weight: 500;
  color: #14532d;
}
.result-row b.ok {
  color: #047857;
}

.readonly-tip {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
}

.opts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.opt {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 6px;
  font-size: 12px;
  color: #334155;
  cursor: pointer;
}
.opt:hover {
  border-color: #bae6fd;
}
.opt.on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-dark);
  font-weight: 500;
}
.opts .opt:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.field {
  margin-top: 10px;
}
.field label {
  display: block;
  font-size: 12px;
  color: #334155;
  margin-bottom: 5px;
}
.field label i {
  color: #dc2626;
  font-style: normal;
}
.amount-input {
  display: flex;
  align-items: center;
  gap: 6px;
}
.amount-input .unit {
  font-size: 12px;
  color: var(--muted);
}
.diff-live {
  margin-top: 6px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.diff-live .old {
  color: #94a3b8;
  text-decoration: line-through;
}
.diff-live .arrow {
  color: #cbd5e1;
}
.diff-live .new {
  color: #047857;
  font-weight: 600;
}

.d-foot {
  padding: 10px 14px;
  border-top: 1px solid var(--line-soft);
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
}
.foot-hint {
  flex: 1;
  font-size: 11px;
  color: #94a3b8;
}

.empty-detail {
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  padding: 60px 0;
}
.empty-detail .el-icon {
  font-size: 34px;
  color: #cbd5e1;
}
.empty-detail p {
  font-size: 12px;
}

@media (max-width: 1280px) {
  .split {
    grid-template-columns: minmax(0, 1fr) 380px;
  }
  .kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
