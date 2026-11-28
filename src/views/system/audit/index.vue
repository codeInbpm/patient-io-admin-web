<template>
  <div class="audit-page">
    <el-card shadow="never" class="audit-card">
      <div class="toolbar">
        <el-input v-model="query.keyword" placeholder="操作人 / 目标对象" clearable style="width: 200px" @keyup.enter="reload" @clear="reload" />
        <el-select v-model="query.action" placeholder="全部动作" clearable style="width: 190px" @change="reload">
          <el-option v-for="(label, code) in ACTION_LABELS" :key="code" :label="label" :value="code" />
        </el-select>
        <el-select v-model="query.result" placeholder="全部结果" clearable style="width: 120px" @change="reload">
          <el-option label="成功" value="SUCCESS" />
          <el-option label="拒绝" value="FAIL" />
        </el-select>
        <el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 250px"
          @change="reload"
        />
        <el-button type="primary" plain icon="Search" @click="reload">查询</el-button>
        <div class="grow"></div>
        <span class="hint">日志只增不改，留存 ≥ 6 个月</span>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe empty-text="没有匹配的日志">
        <el-table-column prop="createTime" label="时间" width="170" />
        <el-table-column label="操作人" width="150">
          <template #default="{ row }">
            <span>{{ row.realName || row.username || '-' }}</span>
            <div class="sub">{{ row.roleCode || '' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="动作" width="170">
          <template #default="{ row }">
            <el-tag size="small" :type="actionTag(row.action)" effect="plain">{{ ACTION_LABELS[row.action] || row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="对象" width="180">
          <template #default="{ row }">
            <span class="mono">{{ row.targetType || '-' }}{{ row.targetId ? ' / ' + row.targetId : '' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="detail" label="变更摘要" min-width="320" show-overflow-tooltip />
        <el-table-column prop="ip" label="IP" width="130" />
        <el-table-column label="结果" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.result === 'SUCCESS' ? 'success' : 'danger'">
              {{ row.result === 'SUCCESS' ? '成功' : '拒绝' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <span>共 {{ total }} 条</span>
        <div class="grow"></div>
        <el-pagination
          layout="prev, pager, next, sizes"
          :total="total"
          :current-page="query.page"
          :page-size="query.size"
          :page-sizes="[20, 50, 100]"
          @current-change="(p: number) => { query.page = p; fetchLogs(); }"
          @size-change="(s: number) => { query.size = s; query.page = 1; fetchLogs(); }"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import request from '../../../utils/request';

const ACTION_LABELS: Record<string, string> = {
  ROLE_SAVE: '角色保存',
  ROLE_PERM_UPDATE: '角色权限变更',
  ROLE_GRANT: '账号授权',
  ROLE_ENABLE: '角色启用',
  ROLE_DISABLE: '角色停用',
  ACCOUNT_RESET_PWD: '重置密码',
  ACCOUNT_ENABLE: '账号启用',
  ACCOUNT_DISABLE: '账号停用',
  PERM_DENY: '越权拦截',
  SCOPE_DENY: '越权访问病区',
  PATIENT_EXPORT: '导出患者清册'
};

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const range = ref<[string, string] | null>(null);

const query = reactive({
  keyword: '',
  action: '',
  result: '',
  page: 1,
  size: 20
});

const actionTag = (action: string) => {
  if (action === 'PERM_DENY' || action === 'SCOPE_DENY') return 'danger';
  if (action.startsWith('ROLE')) return 'warning';
  return 'info';
};

const fetchLogs = async () => {
  loading.value = true;
  try {
    const res = (await request.get('/admin/audit', {
      params: {
        keyword: query.keyword || undefined,
        action: query.action || undefined,
        result: query.result || undefined,
        from: range.value?.[0],
        to: range.value?.[1],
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
  fetchLogs();
};

onMounted(fetchLogs);
</script>

<style scoped>
.audit-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.audit-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.audit-card :deep(.el-card__body) {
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
.sub {
  font-size: 11px;
  color: #94a3b8;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #475569;
}
.pager {
  display: flex;
  align-items: center;
  padding: 10px 14px;
  border-top: 1px solid #eef2f7;
  font-size: 12px;
  color: #64748b;
}
</style>
