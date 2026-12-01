<template>
  <div class="account-page">
    <el-card shadow="never" class="account-card">
      <div class="toolbar">
        <el-input v-model="query.keyword" placeholder="搜索姓名 / 登录名 / 工号" clearable style="width: 220px" @keyup.enter="reload" @clear="reload" />
        <el-select v-model="query.roleCode" placeholder="全部角色" clearable style="width: 170px" @change="reload">
          <el-option v-for="r in roles" :key="r.id" :label="r.roleName" :value="r.roleCode" />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 120px" @change="reload">
          <el-option label="正常" :value="1" />
          <el-option label="已停用" :value="0" />
        </el-select>
        <el-select v-model="query.userType" placeholder="全部来源" clearable style="width: 130px" @change="reload">
          <el-option label="管理员" value="ADMIN" />
          <el-option label="护士" value="NURSE" />
        </el-select>
        <el-button type="primary" plain icon="Search" @click="reload">查询</el-button>
        <div class="grow"></div>
        <span class="hint">账号来自「管理员表」与「护士名册」，停用即失去全部权限</span>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe empty-text="没有匹配的账号">
        <el-table-column prop="realName" label="姓名" width="110" fixed />
        <el-table-column prop="loginName" label="登录名 / 工号" width="140" />
        <el-table-column label="来源" width="92" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.userType === 'ADMIN' ? '' : 'info'">
              {{ row.userType === 'ADMIN' ? '管理员' : '护士' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="科室 / 病区" min-width="150">
          <template #default="{ row }">
            <span>{{ row.department || row.hospitalName || '-' }}</span>
            <span v-if="row.wardName" class="muted"> / {{ row.wardName }}</span>
          </template>
        </el-table-column>
        <el-table-column label="角色" min-width="220">
          <template #default="{ row }">
            <div class="role-tags">
              <el-tag
                v-for="r in row.roles"
                :key="r.roleId"
                size="small"
                :type="r.builtin === 1 ? (r.roleCode === 'SUPER_ADMIN' ? 'danger' : 'success') : 'warning'"
                effect="plain"
              >{{ r.roleName }}</el-tag>
              <span v-if="!row.roles || row.roles.length === 0" class="muted">未授权（按主角色兼容）</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="有效期至" width="120">
          <template #default="{ row }">
            <span class="muted">{{ effectiveText(row.roles) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="86" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 1 ? 'success' : 'info'">
              {{ row.status === 1 ? '正常' : '已停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="!canManage" @click="openGrant(row)">分配角色</el-button>
            <el-button link type="primary" :disabled="!canReset" @click="resetPwd(row)">重置密码</el-button>
            <el-button
              link
              :type="row.status === 1 ? 'danger' : 'success'"
              :disabled="!canManage || isSelf(row)"
              @click="toggleStatus(row)"
            >{{ row.status === 1 ? '停用' : '启用' }}</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <span>共 {{ total }} 个账号</span>
        <div class="grow"></div>
        <el-pagination
          layout="prev, pager, next, sizes"
          :total="total"
          :current-page="query.page"
          :page-size="query.size"
          :page-sizes="[10, 20, 50]"
          @current-change="(p: number) => { query.page = p; fetchAccounts(); }"
          @size-change="(s: number) => { query.size = s; query.page = 1; fetchAccounts(); }"
        />
      </div>
    </el-card>

    <el-drawer v-model="drawerVisible" title="分配角色" size="480px">
      <div v-if="target" class="drawer-body">
        <div class="target">
          <div class="target-name">{{ target.realName }}</div>
          <div class="target-sub">
            {{ target.userType === 'ADMIN' ? '管理员' : '护士' }} · {{ target.loginName }}
            <span v-if="target.department"> · {{ target.department }}</span>
            <span v-if="target.wardName"> / {{ target.wardName }}</span>
          </div>
        </div>

        <div class="field">
          <label>角色（可多选，权限取并集）</label>
          <div class="role-pick">
            <label v-for="r in grantableRoles" :key="r.id" class="role-pick-item">
              <el-checkbox
                :model-value="grant.roleIds.includes(r.id)"
                :disabled="r.status !== 1"
                @change="(v: any) => toggleRole(r.id, !!v)"
              />
              <div class="role-pick-main">
                <div class="role-pick-name">
                  {{ r.roleName }}
                  <el-tag v-if="r.builtin !== 1" size="small" type="warning" effect="plain">自建</el-tag>
                  <el-tag v-if="r.status !== 1" size="small" type="info">停用</el-tag>
                </div>
                <div class="role-pick-sub">{{ scopeLabel(r.dataScope) }} · {{ r.permCount || 0 }} 项权限</div>
              </div>
            </label>
          </div>
          <div class="hint">责任护士无后台权限；护士账号不能授予系统管理类角色。</div>
        </div>

        <div class="field">
          <label>病区覆盖（留空按角色默认范围）</label>
          <el-select v-model="grant.wardIds" multiple filterable placeholder="选择病区" style="width: 100%">
            <el-option v-for="w in wards" :key="w.id" :label="w.wardName" :value="w.id" />
          </el-select>
          <div class="hint">仅 WARD 范围生效；跨病区授权需护理部审批（二期）。</div>
        </div>

        <div class="field">
          <label>有效期</label>
          <el-date-picker
            v-model="grant.effectiveTo"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="长期有效"
            style="width: 100%"
          />
          <div class="hint">到期自动失效，适用于进修、轮转、临时替班。</div>
        </div>

        <div class="summary" v-if="grant.roleIds.length">
          权限并集：<b>{{ grantRoleNames }}</b><br />
          合并后范围：<b>{{ mergedScope }}</b>（取最宽）
        </div>
        <div class="summary muted" v-else>未分配任何角色，保存后该账号失去后台权限。</div>
      </div>
      <template #footer>
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveGrant">保存授权</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '../../../utils/request';
import { currentUserId, currentUserType, hasPerm, isSuperAdmin } from '../../../utils/auth';

interface RoleItem {
  roleId?: number;
  id?: number;
  roleCode: string;
  roleName: string;
  dataScope: string;
  builtin: number;
  status?: number;
  permCount?: number;
  effectiveTo?: string | null;
  wardIds?: string | null;
}

interface Account {
  userType: string;
  userId: number;
  loginName: string;
  realName: string;
  hospitalId?: number;
  hospitalName?: string;
  department?: string;
  wardName?: string;
  status: number;
  roles: RoleItem[];
}

const SCOPE_LABELS: Record<string, string> = {
  ALL: '全平台',
  HOSPITAL: '本院',
  DEPT: '本科室',
  WARD: '本病区',
  SELF: '仅本人'
};

const roles = ref<RoleItem[]>([]);
const drawerRoles = ref<RoleItem[]>([]);
const wards = ref<any[]>([]);
const rows = ref<Account[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const drawerVisible = ref(false);
const target = ref<Account | null>(null);

const query = reactive({
  keyword: '',
  roleCode: '',
  status: undefined as number | undefined,
  userType: '',
  page: 1,
  size: 20
});

const grant = reactive({
  roleIds: [] as number[],
  wardIds: [] as number[],
  effectiveTo: ''
});

const canManage = computed(() => hasPerm('account:manage'));
const canReset = computed(() => hasPerm('account:reset-pwd'));

const grantableRoles = computed(() => {
  const source = drawerRoles.value.length ? drawerRoles.value : roles.value;
  return source.filter(r => r.roleCode !== 'SUPER_ADMIN' || isSuperAdmin());
});
const grantRoleNames = computed(() => {
  const source = drawerRoles.value.length ? drawerRoles.value : roles.value;
  return grant.roleIds.map(id => source.find(r => r.id === id)?.roleName).filter(Boolean).join(' + ');
});
const mergedScope = computed(() => {
  const source = drawerRoles.value.length ? drawerRoles.value : roles.value;
  const widths: Record<string, number> = { SELF: 1, WARD: 2, DEPT: 3, HOSPITAL: 4, ALL: 5 };
  let widest = 'SELF';
  grant.roleIds.forEach(id => {
    const r = source.find(x => x.id === id);
    if (r && (widths[r.dataScope] || 0) > (widths[widest] || 0)) widest = r.dataScope;
  });
  return SCOPE_LABELS[widest] || widest;
});

const scopeLabel = (v?: string) => SCOPE_LABELS[v || ''] || v || '-';

const effectiveText = (list: RoleItem[]) => {
  if (!list || !list.length) return '-';
  const dates = list.map(r => (r.effectiveTo ? String(r.effectiveTo).slice(0, 10) : '')).filter(Boolean);
  if (!dates.length) return '长期';
  return dates.sort()[0];
};

const isSelf = (row: Account) => row.userType === currentUserType() && row.userId === currentUserId();

const fetchAccounts = async () => {
  loading.value = true;
  try {
    const res = (await request.get('/admin/accounts', {
      params: {
        keyword: query.keyword || undefined,
        roleCode: query.roleCode || undefined,
        status: query.status,
        userType: query.userType || undefined,
        page: query.page,
        size: query.size
      }
    })) as any;
    rows.value = res?.list || [];
    total.value = res?.total || 0;
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  query.page = 1;
  fetchAccounts();
};

const fetchRoles = async () => {
  roles.value = ((await request.get('/admin/roles')) as any) || [];
};

const fetchWards = async () => {
  try {
    wards.value = ((await request.get('/wards/list', { params: { all: true } })) as any) || [];
  } catch {
    wards.value = [];
  }
};

const openGrant = async (row: Account) => {
  target.value = row;
  grant.roleIds = [];
  grant.wardIds = [];
  grant.effectiveTo = '';
  drawerRoles.value = roles.value;
  if (isSuperAdmin() && row.hospitalId && Number(row.hospitalId) > 0) {
    try {
      drawerRoles.value = ((await request.get('/admin/roles', { params: { hospitalId: row.hospitalId } })) as any) || roles.value;
    } catch {
      drawerRoles.value = roles.value;
    }
  }
  try {
    const current = ((await request.get(`/admin/accounts/${row.userType}/${row.userId}/roles`)) as any) || [];
    grant.roleIds = current.filter((r: RoleItem) => r.status === 1).map((r: RoleItem) => Number(r.roleId || r.id));
    const firstWardIds = current.find((r: RoleItem) => r.wardIds)?.wardIds;
    if (firstWardIds) {
      grant.wardIds = String(firstWardIds).split(',').map(Number).filter(Boolean);
    }
    const eff = current.find((r: RoleItem) => r.effectiveTo)?.effectiveTo;
    grant.effectiveTo = eff ? String(eff).slice(0, 10) : '';
  } catch {
    // 无授权记录时按空处理
  }
  drawerVisible.value = true;
};

const toggleRole = (id: number, on: boolean) => {
  if (on) {
    if (!grant.roleIds.includes(id)) grant.roleIds.push(id);
  } else {
    grant.roleIds = grant.roleIds.filter(x => x !== id);
  }
};

const saveGrant = async () => {
  if (!target.value) return;
  if (!grant.roleIds.length) {
    try {
      await ElMessageBox.confirm('保存后该账号将没有任何后台角色，确认继续？', '提示', { type: 'warning' });
    } catch {
      return;
    }
  }
  saving.value = true;
  try {
    await request.post(`/admin/accounts/${target.value.userType}/${target.value.userId}/roles`, {
      roleIds: grant.roleIds,
      wardIds: grant.wardIds,
      effectiveTo: grant.effectiveTo || null
    });
    ElMessage.success('授权已保存，5 分钟内生效');
    drawerVisible.value = false;
    await fetchAccounts();
  } finally {
    saving.value = false;
  }
};

const resetPwd = async (row: Account) => {
  try {
    await ElMessageBox.confirm(
      `确定重置「${row.realName}」的登录密码？${row.userType === 'ADMIN' ? '将生成一次性密码并立即失效旧密码。' : '护士账号按工号登录规则重置。'}`,
      '重置密码',
      { type: 'warning' }
    );
  } catch {
    return;
  }
  const res = (await request.post(`/admin/accounts/${row.userType}/${row.userId}/reset-password`)) as any;
  ElMessageBox.alert(
    `<div style="line-height:1.8">
      <div>新密码：<b style="font-size:16px">${res?.password || '-'}</b></div>
      <div style="color:#64748b;font-size:12px">${res?.tip || ''}</div>
    </div>`,
    '请通过安全渠道转达',
    { dangerouslyUseHTMLString: true, confirmButtonText: '我已记录' }
  );
};

const toggleStatus = async (row: Account) => {
  const next = row.status === 1 ? 0 : 1;
  try {
    await ElMessageBox.confirm(
      next === 0
        ? `停用后「${row.realName}」立即失去全部权限并退出登录。`
        : `确认启用「${row.realName}」？其原有角色授权将恢复生效。`,
      '账号状态',
      { type: 'warning' }
    );
  } catch {
    return;
  }
  await request.post(`/admin/accounts/${row.userType}/${row.userId}/toggle-status`, { status: next });
  ElMessage.success('状态已更新');
  await fetchAccounts();
};

onMounted(async () => {
  await Promise.all([fetchRoles(), fetchWards()]);
  await fetchAccounts();
});
</script>

<style scoped>
.account-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.account-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.account-card :deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid #eef2f7;
  flex-wrap: wrap;
}
.grow {
  flex: 1;
}
.hint {
  font-size: 12px;
  color: #94a3b8;
}
.muted {
  color: #94a3b8;
}
.role-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.pager {
  display: flex;
  align-items: center;
  padding: 10px 14px;
  border-top: 1px solid #eef2f7;
  font-size: 12px;
  color: #64748b;
}
.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.target-name {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}
.target-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 2px;
}
.field > label {
  display: block;
  font-size: 12px;
  color: #475569;
  margin-bottom: 6px;
}
.role-pick {
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  max-height: 280px;
  overflow-y: auto;
}
.role-pick-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
}
.role-pick-item:last-child {
  border-bottom: none;
}
.role-pick-main {
  min-width: 0;
}
.role-pick-name {
  font-size: 13px;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 6px;
}
.role-pick-sub {
  font-size: 12px;
  color: #94a3b8;
}
.summary {
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 6px;
  padding: 10px 12px;
  font-size: 12px;
  color: #475569;
  line-height: 1.9;
}
</style>
