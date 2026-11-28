<template>
  <el-drawer
    :model-value="modelValue"
    size="560px"
    :with-header="false"
    destroy-on-close
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <div class="pd" v-loading="loading">
      <template v-if="data">
        <div class="pd-head">
          <div class="avatar">{{ data.patient.patientName?.slice(0, 1) }}</div>
          <div class="who">
            <div class="name-line">
              <b>{{ data.patient.patientName }}</b>
              <span class="bed">{{ data.patient.bedNo }}床</span>
              <span :class="['lv', data.patient.status === 1 ? 'in' : 'out']">
                {{ data.patient.status === 1 ? '在院' : '已出院' }}
              </span>
            </div>
            <div class="meta">
              {{ data.patient.wardName }} · {{ data.patient.hospitalNo }} ·
              {{ data.patient.gender === 2 ? '女' : '男' }} {{ data.patient.age || '—' }} 岁
            </div>
          </div>
          <el-button link class="close" @click="emit('update:modelValue', false)">
            <el-icon><Close /></el-icon>
          </el-button>
        </div>

        <!-- 今日出入量 -->
        <div class="sec">
          <div class="sec-title">
            今日出入量
            <span class="sec-hint" v-if="data.today?.date">{{ data.today.date }}</span>
          </div>
          <div class="io-grid">
            <div class="io">
              <span>入量</span>
              <b>{{ num(data.today?.intake) }}</b>
              <em>ml</em>
            </div>
            <div class="io">
              <span>出量</span>
              <b>{{ num(data.today?.output) }}</b>
              <em>ml</em>
            </div>
            <div class="io" :class="{ warn: data.today?.abnormal === 1 }">
              <span>净平衡</span>
              <b>{{ signed(data.today?.net) }}</b>
              <em>ml</em>
            </div>
            <div class="io" :class="{ warn: Number(data.today?.urine || 0) < 400 && data.today?.urine != null }">
              <span>尿量</span>
              <b>{{ num(data.today?.urine) }}</b>
              <em>ml</em>
            </div>
          </div>
          <div v-if="data.today?.abnormal === 1" class="warn-line">
            <el-icon><WarningFilled /></el-icon> 24h 出入量已触发失衡预警，请核对记录完整性
          </div>
        </div>

        <!-- 近 7 日趋势 -->
        <div class="sec" v-if="data.trend && data.trend.length">
          <div class="sec-title">近 7 日趋势<span class="sec-hint">单位 ml</span></div>
          <div class="chart">
            <div v-for="p in data.trend" :key="p.date" class="bar-col">
              <div class="bar-wrap">
                <div class="bar in" :style="{ height: barHeight(p.intake) }" :title="`入 ${num(p.intake)}`"></div>
                <div class="bar out" :style="{ height: barHeight(p.output) }" :title="`出 ${num(p.output)}`"></div>
              </div>
              <span class="bar-date">{{ (p.date || '').slice(5) }}</span>
            </div>
          </div>
          <div class="legend">
            <span><i class="dot in"></i>入量</span>
            <span><i class="dot out"></i>出量</span>
          </div>
        </div>

        <!-- 在滴补液 -->
        <div class="sec">
          <div class="sec-title">在滴补液<span class="sec-hint">{{ data.infusions?.length || 0 }} 组</span></div>
          <div v-if="data.infusions && data.infusions.length" class="inf-list">
            <div v-for="i in data.infusions" :key="i.id" :class="['inf', remainingClass(i.remainingMinutes)]">
              <div class="inf-main">
                <b>{{ i.capacity }} ml</b>
                <span>{{ i.usageType }}</span>
              </div>
              <div class="inf-side">
                <span class="inf-time">{{ timeOnly(i.estimatedEndTime) }} 预计结束</span>
                <span :class="['inf-remain', remainingClass(i.remainingMinutes)]">{{ remainText(i.remainingMinutes) }}</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-line">当前没有在滴补液</div>
        </div>

        <!-- 最近交班 -->
        <div class="sec">
          <div class="sec-title">最近交班<span class="sec-hint">本病区</span></div>
          <div v-if="data.handovers && data.handovers.length" class="ho-list">
            <div v-for="h in data.handovers" :key="h.id" class="ho">
              <div class="ho-line1">
                <b>{{ h.shiftDate }} {{ h.shiftType === 'DAY' ? '白班' : '夜班' }}</b>
                <span :class="['ho-st', 'st-' + (h.status || '').toLowerCase()]">{{ statusText(h.status) }}</span>
              </div>
              <div class="ho-line2">{{ h.submitByName || '未提交' }}<template v-if="h.receiverName"> → {{ h.receiverName }}</template></div>
              <div class="ho-memo" v-if="h.memo">{{ h.memo }}</div>
            </div>
          </div>
          <div v-else class="empty-line">暂无交班记录</div>
        </div>

        <!-- 基本信息 -->
        <div class="sec">
          <div class="sec-title">基本信息</div>
          <div class="kv-grid">
            <div class="kv"><span>入院日期</span><b>{{ data.patient.admissionDate || '—' }}</b></div>
            <div class="kv"><span>护理级别</span><b>{{ nursing(data.patient.nursingLevel) }}</b></div>
            <div class="kv"><span>责任护士</span><b>{{ data.nurses?.length ? data.nurses.join('、') : '未指派' }}</b></div>
            <div class="kv"><span>体重</span><b>{{ data.patient.weight || '—' }} kg</b></div>
            <div class="kv wide"><span>临床诊断</span><b>{{ data.patient.diagnosis || '—' }}</b></div>
            <div class="kv wide"><span>留置管路</span><b>{{ data.patient.drainageTubes || '无' }}</b></div>
          </div>
        </div>

        <!-- 快捷操作 -->
        <div class="actions">
          <el-button @click="go('/infusion', { wardId: data.patient.wardId })">补液监护</el-button>
          <el-button @click="go('/feedback', { wardId: data.patient.wardId })">
            反馈处理<template v-if="data.pendingFeedback">（{{ data.pendingFeedback }}）</template>
          </el-button>
          <el-button @click="go('/assignment', { wardId: data.patient.wardId })">分配护士</el-button>
          <el-button type="primary" @click="go('/patient')">患者档案</el-button>
        </div>
      </template>

      <div v-else-if="!loading" class="load-fail">
        <el-icon><WarningFilled /></el-icon>
        <p>未能加载患者概览</p>
        <span>患者可能已出院归档，请刷新列表后重试</span>
      </div>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Close, WarningFilled } from '@element-plus/icons-vue';
import request from '../utils/request';

const props = defineProps<{
  modelValue: boolean;
  patientId?: number | null;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>();

const router = useRouter();
const loading = ref(false);
const data = ref<any>(null);

const load = async () => {
  if (!props.patientId) return;
  loading.value = true;
  data.value = null;
  try {
    data.value = await request.get(`/admin/patients/${props.patientId}/overview`);
  } catch {
    data.value = null;
  } finally {
    loading.value = false;
  }
};

watch(
  () => [props.modelValue, props.patientId],
  ([visible]) => {
    if (visible) load();
  }
);

const maxIo = computed(() => {
  const list = data.value?.trend || [];
  const values = list.flatMap((p: any) => [Number(p.intake || 0), Number(p.output || 0)]);
  return Math.max(1000, ...values);
});

const barHeight = (v: any) => {
  const value = Number(v || 0);
  return `${Math.max(2, Math.round((value / maxIo.value) * 68))}px`;
};

const num = (v: any) => (v === null || v === undefined ? '—' : Number(v));

const signed = (v: any) => {
  if (v === null || v === undefined) return '—';
  const n = Number(v);
  return n > 0 ? `+${n}` : `${n}`;
};

const timeOnly = (s?: string) => (s ? s.replace('T', ' ').slice(11, 16) : '—');

const remainText = (m: number | null) => {
  if (m === null || m === undefined) return '—';
  if (m < 0) return `超时 ${Math.abs(m)} 分`;
  return `剩 ${m} 分`;
};

const remainingClass = (m: number | null) => {
  if (m === null || m === undefined) return '';
  if (m < 0) return 'is-over';
  if (m <= 15) return 'is-warn';
  return '';
};

const nursing = (v: string) => {
  const map: Record<string, string> = {
    SPECIAL: '特级护理',
    LEVEL_1: '一级护理',
    LEVEL_2: '二级护理',
    LEVEL_3: '三级护理'
  };
  return map[v] || '—';
};

const statusText = (s: string) => {
  if (s === 'DRAFT') return '草稿';
  if (s === 'SUBMITTED') return '已提交';
  if (s === 'CONFIRMED') return '已确认';
  return s || '—';
};

const go = (path: string, query?: Record<string, any>) => {
  emit('update:modelValue', false);
  router.push({ path, query });
};
</script>

<style scoped>
.pd {
  padding: 4px 4px 20px;
  font-size: 13px;
  color: #0f172a;
}
.pd-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid #f1f5f9;
}
.avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.who {
  flex: 1;
  min-width: 0;
}
.name-line {
  display: flex;
  align-items: center;
  gap: 7px;
}
.name-line b {
  font-size: 17px;
}
.bed {
  background: #f1f5f9;
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 11px;
  color: #334155;
}
.lv {
  font-size: 10px;
  border-radius: 3px;
  padding: 1px 6px;
}
.lv.in {
  background: #dcfce7;
  color: #15803d;
}
.lv.out {
  background: #f1f5f9;
  color: #64748b;
}
.meta {
  margin-top: 3px;
  font-size: 11.5px;
  color: #64748b;
}
.close {
  color: #94a3b8;
  font-size: 16px;
}

.sec {
  padding: 14px 0;
  border-bottom: 1px solid #f1f5f9;
}
.sec-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 9px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.sec-hint {
  font-size: 11px;
  font-weight: 400;
  color: #94a3b8;
}
.io-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.io {
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.io span {
  font-size: 11px;
  color: #64748b;
}
.io b {
  font-size: 19px;
  font-weight: 600;
}
.io em {
  font-style: normal;
  font-size: 10px;
  color: #94a3b8;
}
.io.warn {
  background: #fff7ed;
  border-color: #fed7aa;
}
.io.warn b {
  color: #c2410c;
}
.warn-line {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #b45309;
  background: #fffbeb;
  border-radius: 4px;
  padding: 6px 8px;
}

.chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 96px;
  padding: 0 2px;
}
.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.bar-wrap {
  height: 72px;
  display: flex;
  align-items: flex-end;
  gap: 3px;
}
.bar {
  width: 9px;
  border-radius: 2px 2px 0 0;
  transition: height 0.3s;
}
.bar.in {
  background: #7dd3fc;
}
.bar.out {
  background: #fbbf24;
}
.bar-date {
  font-size: 10px;
  color: #94a3b8;
}
.legend {
  display: flex;
  gap: 14px;
  margin-top: 6px;
  font-size: 11px;
  color: #64748b;
}
.legend .dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 2px;
  margin-right: 4px;
}
.dot.in {
  background: #7dd3fc;
}
.dot.out {
  background: #fbbf24;
}

.inf-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.inf {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px 10px;
  background: #fff;
}
.inf.is-warn {
  border-color: #fcd34d;
  background: #fffdf5;
}
.inf.is-over {
  border-color: #fca5a5;
  background: #fff5f5;
}
.inf-main {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.inf-main b {
  font-size: 14px;
}
.inf-main span {
  font-size: 11.5px;
  color: #64748b;
}
.inf-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
}
.inf-time {
  font-size: 10.5px;
  color: #94a3b8;
}
.inf-remain {
  font-size: 12px;
  font-weight: 600;
  color: #15803d;
}
.inf-remain.is-warn {
  color: #b45309;
}
.inf-remain.is-over {
  color: #b91c1c;
}

.ho-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ho {
  border-left: 2px solid #e2e8f0;
  padding-left: 9px;
}
.ho-line1 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.ho-st {
  font-size: 10px;
  border-radius: 3px;
  padding: 0 5px;
}
.st-draft {
  background: #fef3c7;
  color: #b45309;
}
.st-submitted {
  background: #e0f2fe;
  color: #0369a1;
}
.st-confirmed {
  background: #dcfce7;
  color: #15803d;
}
.ho-line2 {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 1px;
}
.ho-memo {
  font-size: 11.5px;
  color: #475569;
  margin-top: 3px;
  line-height: 1.5;
}

.kv-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 14px;
}
.kv {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.kv.wide {
  grid-column: 1 / -1;
}
.kv span {
  font-size: 11px;
  color: #94a3b8;
}
.kv b {
  font-size: 12.5px;
  font-weight: 500;
}

.actions {
  display: flex;
  gap: 8px;
  padding-top: 14px;
  flex-wrap: wrap;
}
.empty-line {
  font-size: 12px;
  color: #94a3b8;
  padding: 6px 0;
}
.load-fail {
  padding: 80px 0;
  text-align: center;
  color: #94a3b8;
}
.load-fail .el-icon {
  font-size: 32px;
  color: #fcd34d;
}
.load-fail p {
  margin: 8px 0 2px;
  color: #475569;
}
.load-fail span {
  font-size: 11px;
}
</style>
