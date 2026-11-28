<template>
  <div class="role-page">
    <el-card shadow="never" class="role-list-card">
      <template #header>
        <div class="panel-head">
          <span class="panel-title">角色</span>
          <el-tag size="small" type="info">{{ roles.length }} 个</el-tag>
          <div class="grow"></div>
          <el-button v-if="canManage" type="primary" plain size="small" icon="Plus" @click="openCreate">新建</el-button>
        </div>
      </template>

      <div class="role-list" v-loading="loading">
        <div
          v-for="r in roles"
          :key="r.id"
          :class="['role-item', { active: r.id === activeId }]"
          @click="selectRole(r)"
        >
          <div class="role-name">
            <span>{{ r.roleName }}</span>
            <el-tag v-if="r.builtin === 1" size="small" type="info" effect="plain">内置</el-tag>
            <el-tag v-else size="small" type="warning" effect="plain">自建</el-tag>
            <el-tag v-if="r.status !== 1" size="small" type="danger" effect="plain">停用</el-tag>
          </div>
          <div class="role-sub">
            <span>{{ r.userCount || 0 }} 人</span>
            <span class="dot">·</span>
            <span>{{ r.permCount || 0 }} 项权限</span>
          </div>
        </div>
        <el-empty v-if="!loading && roles.length === 0" description="尚未初始化角色，请先执行 migration_rbac.sql" :image-size="70" />
      </div>
    </el-card>

    <el-card shadow="never" class="role-detail-card">
      <template #header>
        <div class="panel-head">
          <span class="panel-title">{{ active?.roleName || '权限矩阵' }}</span>
          <el-tag v-if="active" size="small" effect="plain">{{ active.roleCode }}</el-tag>
          <span v-if="active" class="scope-text">数据范围：{{ scopeLabel(active.dataScope) }}</span>
          <div class="grow"></div>
          <el-button v-if="active && active.builtin !== 1" size="small" @click="openEdit">编辑角色</el-button>
          <el-button v-if="active" size="small" @click="copyRole">复制为新角色</el-button>
          <el-button
            v-if="active && active.builtin !== 1 && canManage"
            size="small"
            :type="active.status === 1 ? 'danger' : 'success'"
            plain
            @click="toggleRole"
          >{{ active.status === 1 ? '停用' : '启用' }}</el-button>
          <el-button
            v-if="active && !isProtected && canManage"
            size="small"
            type="danger"
            plain
            @click="removeRole"
          >删除</el-button>
        </div>
      </template>

      <div v-if="!active" class="empty-wrap">
        <el-empty description="从左侧选择一个角色" :image-size="80" />
      </div>

      <template v-else>
        <el-alert v-if="active.builtin === 1" type="warning" :closable="false" show-icon class="builtin-tip">
          内置角色的权限不可修改（如需调整请「复制为新角色」后编辑）。除超级管理员外，内置角色可以删除。
        </el-alert>
        <div class="role-desc">{{ active.roleDesc || '暂无说明' }}</div>

        <div class="perm-body" v-loading="permLoading">
          <div v-for="mod in groupedPerms" :key="mod.key" class="perm-mod">
            <div class="mod-head">
              <el-checkbox
                :model-value="isModuleChecked(mod)"
                :indeterminate="isModuleIndeterminate(mod)"
                :disabled="readonly"
                @change="(v: any) => toggleModule(mod, !!v)"
              />
              <span class="mod-name">{{ mod.name }}</span>
              <span class="mod-count">{{ countChecked(mod) }} / {{ mod.items.length }}</span>
            </div>
            <div class="perm-grid">
              <el-checkbox
                v-for="p in mod.items"
                :key="p.permCode"
                :model-value="selected.includes(p.permCode)"
                :disabled="readonly"
                @change="(v: any) => togglePerm(p.permCode, !!v)"
              >
                <span class="perm-label">{{ p.permName }}</span>
                <el-tag v-if="p.riskLevel === 3" size="small" type="danger" effect="plain" class="risk">高危</el-tag>
                <el-tag v-else-if="p.riskLevel === 2" size="small" type="info" effect="plain" class="risk">敏感</el-tag>
              </el-checkbox>
            </div>
          </div>
        </div>

        <div class="detail-foot">
          <span class="diff">{{ diffText }}</span>
          <div class="grow"></div>
          <el-button :disabled="readonly" @click="resetSelection">重置</el-button>
          <el-button type="primary" :disabled="readonly || !dirty" :loading="saving" @click="savePerms">保存权限</el-button>
        </div>
      </template>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑角色' : '新建角色'" width="480px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="角色编码" required>
          <el-input v-model="form.roleCode" :disabled="!!form.id" placeholder="大写字母开头，如 WARD_CLERK" />
        </el-form-item>
        <el-form-item label="角色名称" required>
          <el-input v-model="form.roleName" placeholder="如 病区文员" />
        </el-form-item>
        <el-form-item label="数据范围">
          <el-select v-model="form.dataScope" style="width: 100%">
            <el-option v-for="s in scopeOptions" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.roleDesc" type="textarea" :rows="2" placeholder="这个角色在院内对应什么岗位" />
        </el-form-item>
        <el-form-item v-if="!form.id" label="复制权限">
          <el-switch v-model="copyPerms" active-text="沿用当前角色勾选" inactive-text="空白模板" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRole">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '../../../utils/request';
import { hasPerm } from '../../../utils/auth';

interface Role {
  id: number;
  roleCode: string;
  roleName: string;
  roleDesc?: string;
  dataScope: string;
  builtin: number;
  status: number;
  userCount?: number;
  permCount?: number;
}

interface Perm {
  permCode: string;
  permName: string;
  module: string;
  riskLevel: number;
}

const MODULE_NAMES: Record<string, string> = {
  dashboard: '数据概览',
  patient: '患者档案',
  record: '出入量记录',
  infusion: '补液监护',
  handover: '交班管理',
  rounds: '夜查房',
  feedback: '反馈处理中心',
  alert: '告警中心',
  assignment: '床位分配',
  bed: '床位管理',
  dept: '楼宇与病区',
  nurse: '人员档案',
  drug: '药品字典',
  dict: '数据字典',
  hospital: '医院租户',
  system: '系统管理',
  export: '数据导出'
};

const scopeOptions = [
  { value: 'ALL', label: '全平台（ALL）' },
  { value: 'HOSPITAL', label: '本院（HOSPITAL）' },
  { value: 'DEPT', label: '本科室（DEPT）' },
  { value: 'WARD', label: '本病区（WARD）' },
  { value: 'SELF', label: '仅本人（SELF）' }
];

const roles = ref<Role[]>([]);
const perms = ref<Perm[]>([]);
const activeId = ref<number>(0);
const selected = ref<string[]>([]);
const original = ref<string[]>([]);
const loading = ref(false);
const permLoading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const copyPerms = ref(true);

const canManage = computed(() => hasPerm('role:manage'));

const form = reactive<any>({
  id: null,
  roleCode: '',
  roleName: '',
  roleDesc: '',
  dataScope: 'WARD'
});

const active = computed(() => roles.value.find(r => r.id === activeId.value) || null);
/** 内置超级管理员是唯一的「不可删除」角色 */
const PROTECTED_CODE = 'SUPER_ADMIN';
const isProtected = computed(() => active.value?.roleCode === PROTECTED_CODE);
const readonly = computed(() => !active.value || active.value.builtin === 1 || !canManage.value);
const dirty = computed(() => {
  const a = [...selected.value].sort().join(',');
  const b = [...original.value].sort().join(',');
  return a !== b;
});

const added = computed(() => selected.value.filter(c => !original.value.includes(c)));
const removed = computed(() => original.value.filter(c => !selected.value.includes(c)));
const diffText = computed(() => {
  if (!dirty.value) return '暂无变更';
  return `变更：+${added.value.length} / −${removed.value.length}`;
});

const groupedPerms = computed(() => {
  const map = new Map<string, Perm[]>();
  perms.value.forEach(p => {
    if (!map.has(p.module)) map.set(p.module, []);
    map.get(p.module)!.push(p);
  });
  return Array.from(map.entries()).map(([key, items]) => ({
    key,
    name: MODULE_NAMES[key] || key,
    items
  }));
});

const scopeLabel = (v?: string) => scopeOptions.find(s => s.value === v)?.label || v || '-';

const isModuleChecked = (mod: { items: Perm[] }) => mod.items.every(p => selected.value.includes(p.permCode));
const isModuleIndeterminate = (mod: { items: Perm[] }) => {
  const n = countChecked(mod);
  return n > 0 && n < mod.items.length;
};
const countChecked = (mod: { items: Perm[] }) => mod.items.filter(p => selected.value.includes(p.permCode)).length;

const fetchRoles = async (keep = false) => {
  loading.value = true;
  try {
    roles.value = ((await request.get('/admin/roles')) as any) || [];
    if (!keep || !roles.value.some(r => r.id === activeId.value)) {
      const first = roles.value[0];
      if (first) await selectRole(first);
      else activeId.value = 0;
    }
  } finally {
    loading.value = false;
  }
};

const fetchPerms = async () => {
  perms.value = ((await request.get('/admin/permissions')) as any) || [];
};

const selectRole = async (role: Role) => {
  if (dirty.value && !readonly.value) {
    try {
      await ElMessageBox.confirm('当前角色有未保存的权限变更，切换后将丢弃。', '提示', { type: 'warning' });
    } catch {
      return;
    }
  }
  activeId.value = role.id;
  permLoading.value = true;
  try {
    const codes = ((await request.get(`/admin/roles/${role.id}/permissions`)) as any) || [];
    selected.value = [...codes];
    original.value = [...codes];
  } finally {
    permLoading.value = false;
  }
};

const togglePerm = (code: string, on: boolean) => {
  if (readonly.value) return;
  if (on) {
    if (!selected.value.includes(code)) selected.value.push(code);
  } else {
    selected.value = selected.value.filter(c => c !== code);
  }
};

const toggleModule = (mod: { items: Perm[] }, on: boolean) => {
  if (readonly.value) return;
  const codes = mod.items.map(p => p.permCode);
  if (on) {
    codes.forEach(c => {
      if (!selected.value.includes(c)) selected.value.push(c);
    });
  } else {
    selected.value = selected.value.filter(c => !codes.includes(c));
  }
};

const resetSelection = () => {
  selected.value = [...original.value];
};

const savePerms = async () => {
  if (!active.value) return;
  const extra = added.value.length || removed.value.length;
  if (!extra) return;
  try {
    await ElMessageBox.confirm(
      `确认保存？${added.value.length ? `新增 ${added.value.length} 项` : ''}${added.value.length && removed.value.length ? '、' : ''}${removed.value.length ? `移除 ${removed.value.length} 项` : ''}，将影响 ${active.value.userCount || 0} 个账号，5 分钟内生效。`,
      '保存权限',
      { type: 'warning' }
    );
  } catch {
    return;
  }
  saving.value = true;
  try {
    await request.post(`/admin/roles/${active.value.id}/permissions`, { permCodes: selected.value });
    ElMessage.success('权限已保存');
    original.value = [...selected.value];
    await fetchRoles(true);
  } finally {
    saving.value = false;
  }
};

const openCreate = () => {
  Object.assign(form, { id: null, roleCode: '', roleName: '', roleDesc: '', dataScope: 'WARD' });
  copyPerms.value = true;
  dialogVisible.value = true;
};

const openEdit = () => {
  if (!active.value) return;
  Object.assign(form, {
    id: active.value.id,
    roleCode: active.value.roleCode,
    roleName: active.value.roleName,
    roleDesc: active.value.roleDesc || '',
    dataScope: active.value.dataScope
  });
  dialogVisible.value = true;
};

const suggestCode = (base: string) => {
  const used = new Set(roles.value.map(r => r.roleCode.toUpperCase()));
  const root = `${base}_COPY`.slice(0, 28);
  if (!used.has(root)) return root;
  for (let i = 2; i < 100; i++) {
    const code = `${root}${i}`.slice(0, 32);
    if (!used.has(code)) return code;
  }
  return '';
};

const copyRole = () => {
  if (!active.value) return;
  Object.assign(form, {
    id: null,
    roleCode: suggestCode(active.value.roleCode),
    roleName: `${active.value.roleName}（副本）`,
    roleDesc: active.value.roleDesc || '',
    dataScope: active.value.dataScope
  });
  copyPerms.value = true;
  dialogVisible.value = true;
};

const submitRole = async () => {
  if (!form.roleName.trim()) {
    ElMessage.warning('请填写角色名称');
    return;
  }
  if (!form.id && !form.roleCode.trim()) {
    ElMessage.warning('请填写角色编码');
    return;
  }
  if (!form.id) {
    const code = form.roleCode.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{2,31}$/.test(code)) {
      ElMessage.warning('角色编码需为 3-32 位大写字母、数字或下划线，且以字母开头');
      return;
    }
    const dup = roles.value.find(r => r.roleCode.toUpperCase() === code);
    if (dup) {
      ElMessage.warning(`角色编码 ${code} 已被「${dup.roleName}」占用，请换一个`);
      return;
    }
  }
  saving.value = true;
  try {
    const payload: any = { ...form };
    if (!form.id && copyPerms.value) {
      payload.permCodes = selected.value;
    }
    const saved = (await request.post('/admin/roles', payload)) as any;
    ElMessage.success('角色已保存');
    dialogVisible.value = false;
    await fetchRoles(true);
    const target = roles.value.find(r => r.id === saved?.id);
    if (target) await selectRole(target);
  } finally {
    saving.value = false;
  }
};

const toggleRole = async () => {
  if (!active.value) return;
  const next = active.value.status === 1 ? 0 : 1;
  try {
    await ElMessageBox.confirm(
      next === 0 ? `停用后，${active.value.userCount || 0} 个账号将立即失去该角色带来的权限。` : '确认启用该角色？',
      '角色状态',
      { type: 'warning' }
    );
  } catch {
    return;
  }
  await request.post(`/admin/roles/${active.value.id}/toggle-status`, { status: next });
  ElMessage.success('状态已更新');
  await fetchRoles(true);
};

const removeRole = async () => {
  if (!active.value) return;
  const r = active.value;
  const bound = r.userCount || 0;
  const extra = r.builtin === 1 ? ' 该角色为平台内置，删除后所有医院都不再可用。' : '';
  const body = bound > 0
    ? `角色「${r.roleName}」仍授权给 ${bound} 个账号，删除后这些账号立即失去该角色带来的权限。${extra} 确认删除？`
    : `确认删除角色「${r.roleName}」？删除后不可恢复。${extra}`;
  try {
    await ElMessageBox.confirm(body, '删除角色', {
      type: 'warning',
      confirmButtonText: '确认删除',
      confirmButtonClass: 'el-button--danger'
    });
  } catch {
    return;
  }
  await request.post(`/admin/roles/${r.id}/delete`, { force: bound > 0 });
  ElMessage.success('角色已删除');
  activeId.value = 0;
  await fetchRoles();
};

onMounted(async () => {
  await fetchPerms();
  await fetchRoles();
});
</script>

<style scoped>
.role-page {
  display: flex;
  gap: 14px;
  height: 100%;
  min-height: 0;
}
.role-list-card {
  width: 300px;
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.role-list-card :deep(.el-card__body) {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  min-height: 0;
}
.role-detail-card {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.role-detail-card :deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 12px 16px;
}
.panel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}
.scope-text {
  font-size: 12px;
  color: #64748b;
}
.grow {
  flex: 1;
}
.role-item {
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 4px;
}
.role-item:hover {
  background: #f8fafc;
}
.role-item.active {
  background: #eff6ff;
  border-color: #bfdbfe;
}
.role-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #0f172a;
}
.role-item.active .role-name {
  color: #1d4ed8;
  font-weight: 600;
}
.role-sub {
  margin-top: 3px;
  font-size: 12px;
  color: #94a3b8;
}
.dot {
  margin: 0 4px;
}
.builtin-tip {
  margin-bottom: 10px;
}
.role-desc {
  font-size: 12px;
  color: #64748b;
  padding-bottom: 8px;
  border-bottom: 1px solid #eef2f7;
}
.perm-body {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
  padding-top: 4px;
}
.perm-mod {
  padding: 8px 0;
  border-bottom: 1px dashed #eef2f7;
}
.mod-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mod-name {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.mod-count {
  font-size: 11px;
  color: #94a3b8;
}
.perm-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px 10px;
  padding-left: 24px;
  margin-top: 4px;
}
.perm-label {
  font-size: 12px;
  color: #475569;
}
.risk {
  margin-left: 4px;
  transform: scale(0.9);
}
.empty-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.detail-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid #eef2f7;
  margin-top: 6px;
}
.diff {
  font-size: 12px;
  color: #64748b;
}
</style>
