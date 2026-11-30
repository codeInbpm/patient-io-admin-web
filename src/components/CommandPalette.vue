<template>
  <el-dialog
    :model-value="ui.commandPaletteOpen"
    :show-close="false"
    width="620px"
    top="12vh"
    class="cmd-dialog"
    destroy-on-close
    @update:model-value="(v: boolean) => (v ? ui.openCommandPalette() : ui.closeCommandPalette())"
    @opened="onOpened"
  >
    <div class="cmd-wrap" @keydown="onKeydown">
      <div class="cmd-input-row">
        <el-icon class="cmd-search-icon"><Search /></el-icon>
        <input
          ref="inputRef"
          v-model="keyword"
          type="text"
          class="cmd-input"
          placeholder="输入床号、患者姓名、住院号、病区名或页面名称…"
          autocomplete="off"
        />
        <span v-if="loadingPatients" class="cmd-hint">检索中…</span>
        <kbd v-else class="cmd-esc" @click="ui.closeCommandPalette()">ESC</kbd>
      </div>

      <div class="cmd-body">
        <template v-if="flatItems.length === 0">
          <div class="cmd-empty">未找到与「{{ keyword }}」匹配的病患、病区或页面</div>
        </template>

        <template v-else>
          <div v-for="group in groupedItems" :key="group.key" class="cmd-group">
            <div class="cmd-group-title">{{ group.label }}</div>
            <button
              v-for="item in group.items"
              :key="item.uid"
              type="button"
              class="cmd-item"
              :class="{ active: activeUid === item.uid }"
              @mouseenter="activeUid = item.uid"
              @click="execute(item)"
            >
              <span class="cmd-item-badge" :class="'badge-' + item.kind">{{ item.badge }}</span>
              <span class="cmd-item-main">
                <span class="cmd-item-title">{{ item.title }}</span>
                <span v-if="item.sub" class="cmd-item-sub">{{ item.sub }}</span>
              </span>
              <span class="cmd-item-action">{{ item.actionText }}</span>
            </button>
          </div>
        </template>
      </div>

      <div class="cmd-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
        <span class="cmd-foot-tip">选中病患直接打开 360 概览抽屉</span>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Search } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import request from '../utils/request';
import { hasPerm } from '../utils/auth';
import { useUiStore } from '../store/ui';
import { useWardStore } from '../store/ward';

const emit = defineEmits<{
  (e: 'open-patient', patientId: number): void;
}>();

const router = useRouter();
const ui = useUiStore();
const wardStore = useWardStore();

const inputRef = ref<HTMLInputElement | null>(null);
const keyword = ref('');
const activeUid = ref('');
const patients = ref<any[]>([]);
const patientsLoadedAt = ref(0);
const loadingPatients = ref(false);
const PATIENT_CACHE_TTL_MS = 60 * 1000;

interface NavEntry {
  path: string;
  title: string;
  keywords: string;
  perm: string;
  group: string;
}

const NAV_ENTRIES: NavEntry[] = [
  { path: '/dashboard', title: '数据概览看板', keywords: 'dashboard 看板 首页 统计', perm: 'dashboard:view', group: '临床作业' },
  { path: '/rounds', title: '夜查房登记表', keywords: 'rounds 夜查房 查房 巡查', perm: 'rounds:view', group: '临床作业' },
  { path: '/handover', title: '交班工作台', keywords: 'handover 交班 交接班 草稿 签名', perm: 'handover:view', group: '临床作业' },
  { path: '/special-handover', title: '每日特殊交接班登记簿', keywords: 'special 特殊交接班 特殊交班', perm: 'handover:view', group: '临床作业' },
  { path: '/special-handover-history', title: '特殊交接班历史清册', keywords: 'history 历史清册 交接班历史', perm: 'handover:view', group: '临床作业' },
  { path: '/infusion', title: '患者补液监护管理', keywords: 'infusion 补液 输液 滴注 超时', perm: 'infusion:view', group: '临床作业' },
  { path: '/feedback', title: '反馈处理中心', keywords: 'feedback 反馈 更正 症状 家属', perm: 'feedback:view', group: '临床作业' },
  { path: '/patient', title: '病患档案管理', keywords: 'patient 患者 病患 档案 出院', perm: 'patient:view', group: '患者管理' },
  { path: '/assignment', title: '责任护士床位分配', keywords: 'assignment 责任护士 分配 排班 管床', perm: 'assignment:view', group: '患者管理' },
  { path: '/alerts', title: '告警中心', keywords: 'alerts 告警 预警 异常 失衡', perm: 'alert:view', group: '患者管理' },
  { path: '/department', title: '楼宇与病区管理', keywords: 'department 病区 楼宇 科室', perm: 'dept:manage', group: '资源配置' },
  { path: '/bed', title: '床位管理', keywords: 'bed 床位 病床', perm: 'bed:manage', group: '资源配置' },
  { path: '/nurse', title: '护士长/护士档案', keywords: 'nurse 护士 档案', perm: 'nurse:manage', group: '资源配置' },
  { path: '/drug', title: '补液药品字典', keywords: 'drug 药品 字典', perm: 'drug:manage', group: '基础字典' },
  { path: '/dict', title: '数据字典维护', keywords: 'dict 数据字典 字典', perm: 'dict:manage', group: '基础字典' },
  { path: '/hospital', title: '医院管理 (租户)', keywords: 'hospital 医院 租户', perm: 'hospital:manage', group: '平台管理' },
  { path: '/system/role', title: '角色与权限', keywords: 'role 角色 权限 rbac', perm: 'role:view', group: '系统管理' },
  { path: '/system/account', title: '账号与授权', keywords: 'account 账号 授权 密码', perm: 'account:view', group: '系统管理' },
  { path: '/system/audit', title: '审计日志', keywords: 'audit 审计 日志 操作记录', perm: 'audit:view', group: '系统管理' }
];

interface PaletteItem {
  uid: string;
  kind: 'patient' | 'recent' | 'page' | 'ward';
  badge: string;
  title: string;
  sub?: string;
  actionText: string;
  payload: any;
}

const allowedNavs = computed(() => NAV_ENTRIES.filter((n) => hasPerm(n.perm)));

const loadPatientsIfNeeded = async () => {
  if (!hasPerm('patient:view') || loadingPatients.value) return;
  if (Date.now() - patientsLoadedAt.value < PATIENT_CACHE_TTL_MS && patients.value.length > 0) return;
  loadingPatients.value = true;
  try {
    const res: any = await request.get('/patients/list');
    patients.value = Array.isArray(res) ? res : res?.records || [];
    patientsLoadedAt.value = Date.now();
  } catch {
    patients.value = [];
  } finally {
    loadingPatients.value = false;
  }
};

const onOpened = () => {
  keyword.value = '';
  nextTick(() => inputRef.value?.focus());
  loadPatientsIfNeeded();
  wardStore.loadWards();
};

const groupedItems = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const groups: { key: string; label: string; items: PaletteItem[] }[] = [];

  // 1. 有关键词时优先展示匹配的病患（床号 / 姓名 / 住院号）
  if (q && hasPerm('patient:view')) {
    const matchedPatients = patients.value
      .filter((p) => {
        const bed = String(p.bedNo || '').toLowerCase();
        const name = String(p.patientName || '').toLowerCase();
        const no = String(p.hospitalNo || '').toLowerCase();
        const ward = String(p.wardName || '').toLowerCase();
        return bed.includes(q) || name.includes(q) || no.includes(q) || ward.includes(q);
      })
      .slice(0, 8)
      .map((p): PaletteItem => ({
        uid: `p:${p.id}`,
        kind: 'patient',
        badge: `${p.bedNo || '—'}床`,
        title: p.patientName || '未命名',
        sub: `${p.wardName || ''} · ${p.hospitalNo || ''}${p.assignedNurseName ? ` · 责任护士 ${p.assignedNurseName}` : ''}`,
        actionText: '360 概览',
        payload: p
      }));
    if (matchedPatients.length > 0) {
      groups.push({ key: 'patients', label: '在院病患', items: matchedPatients });
    }
  }

  // 2. 空关键词时展示最近访问
  if (!q && ui.recentRoutes.length > 0) {
    const allowedSet = new Set(allowedNavs.value.map((n) => n.path));
    const recents = ui.recentRoutes
      .filter((r) => allowedSet.has(r.path))
      .map((r): PaletteItem => ({
        uid: `r:${r.path}`,
        kind: 'recent',
        badge: '最近',
        title: r.title,
        sub: r.path,
        actionText: '进入',
        payload: r.path
      }));
    if (recents.length > 0) {
      groups.push({ key: 'recent', label: '最近访问', items: recents });
    }
  }

  // 3. 页面直达
  const matchedNavs = allowedNavs.value
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.keywords.toLowerCase().includes(q) || n.path.toLowerCase().includes(q))
    .slice(0, q ? 8 : 6)
    .map((n): PaletteItem => ({
      uid: `n:${n.path}`,
      kind: 'page',
      badge: n.group,
      title: n.title,
      sub: n.path,
      actionText: '跳转',
      payload: n.path
    }));
  if (matchedNavs.length > 0) {
    groups.push({ key: 'pages', label: q ? '匹配页面' : '快捷页面', items: matchedNavs });
  }

  // 4. 切换全局病区
  if (q && wardStore.wards.length > 0) {
    const matchedWards = wardStore.wards
      .filter((w) =>
        `${w.building || ''} ${w.wardName || ''}`.toLowerCase().includes(q) ||
        '全部病区'.includes(q)
      )
      .slice(0, 5)
      .map((w): PaletteItem => ({
        uid: `w:${w.id}`,
        kind: 'ward',
        badge: '病区',
        title: w.building ? `${w.building} · ${w.wardName}` : w.wardName,
        sub: wardStore.selectedWardId === w.id ? '当前已选中' : '切换全局病区上下文',
        actionText: '切换',
        payload: w
      }));
    if ('全部病区'.includes(q)) {
      matchedWards.unshift({
        uid: 'w:ALL',
        kind: 'ward',
        badge: '病区',
        title: '全部病区',
        sub: '取消病区过滤，查看全院数据',
        actionText: '切换',
        payload: { id: null, wardName: '全部病区' }
      });
    }
    if (matchedWards.length > 0) {
      groups.push({ key: 'wards', label: '切换病区', items: matchedWards });
    }
  }

  return groups;
});

const flatItems = computed(() => groupedItems.value.flatMap((g) => g.items));

watch(
  flatItems,
  (list) => {
    if (list.length === 0) {
      activeUid.value = '';
    } else if (!list.some((i) => i.uid === activeUid.value)) {
      activeUid.value = list[0].uid;
    }
  },
  { immediate: true }
);

const execute = (item: PaletteItem) => {
  ui.closeCommandPalette();
  if (item.kind === 'patient') {
    emit('open-patient', item.payload.id);
    return;
  }
  if (item.kind === 'ward') {
    wardStore.setWard(item.payload.id);
    ElMessage.success(`已切换全局病区：${item.payload.wardName}`);
    return;
  }
  router.push(item.payload);
};

const onKeydown = (e: KeyboardEvent) => {
  const list = flatItems.value;
  if (e.key === 'Escape') {
    e.preventDefault();
    ui.closeCommandPalette();
    return;
  }
  if (!list.length) return;
  const idx = list.findIndex((i) => i.uid === activeUid.value);
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeUid.value = list[(idx + 1) % list.length].uid;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeUid.value = list[(idx - 1 + list.length) % list.length].uid;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const target = list[idx >= 0 ? idx : 0];
    if (target) execute(target);
  }
};
</script>

<style scoped>
.cmd-wrap {
  display: flex;
  flex-direction: column;
}
.cmd-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid #e2e8f0;
}
.cmd-search-icon {
  font-size: 18px;
  color: #64748b;
}
.cmd-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 15px;
  color: #0f172a;
  background: transparent;
}
.cmd-input::placeholder {
  color: #94a3b8;
}
.cmd-hint {
  font-size: 12px;
  color: #64748b;
}
.cmd-esc {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid #cbd5e1;
  color: #64748b;
  cursor: pointer;
}
.cmd-body {
  max-height: 420px;
  overflow-y: auto;
  padding: 8px;
}
.cmd-empty {
  padding: 36px 16px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
}
.cmd-group + .cmd-group {
  margin-top: 8px;
}
.cmd-group-title {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  padding: 4px 10px;
}
.cmd-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s;
}
.cmd-item.active {
  background: #eff6ff;
}
.cmd-item-badge {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  min-width: 54px;
  text-align: center;
}
.badge-patient {
  background: #fee2e2;
  color: #b91c1c;
}
.badge-recent {
  background: #e0f2fe;
  color: #0369a1;
}
.badge-page {
  background: #f1f5f9;
  color: #475569;
}
.badge-ward {
  background: #dcfce7;
  color: #15803d;
}
.cmd-item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cmd-item-title {
  font-size: 14px;
  font-weight: 500;
  color: #0f172a;
}
.cmd-item-sub {
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cmd-item-action {
  font-size: 12px;
  color: #2563eb;
  flex-shrink: 0;
}
.cmd-foot {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 16px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  font-size: 11px;
  color: #64748b;
}
.cmd-foot kbd {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: 1px 4px;
  border-radius: 3px;
  border: 1px solid #cbd5e1;
  background: #fff;
  margin-right: 3px;
}
.cmd-foot-tip {
  margin-left: auto;
  color: #94a3b8;
}
</style>

<style>
.cmd-dialog .el-dialog__header {
  display: none;
}
.cmd-dialog .el-dialog__body {
  padding: 0;
}
</style>
