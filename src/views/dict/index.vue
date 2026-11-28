<template>
  <div class="dict-container">
    <el-alert
      v-if="dbMissing"
      type="error"
      show-icon
      :closable="false"
      class="intro-alert"
      title="字典数据表尚未创建"
    >
      <template #default>
        请在数据库执行
        <code>patient-io-record-backend/src/main/resources/db/schema.sql</code>
        末尾的 <code>sys_dict_type</code> / <code>sys_dict_item</code> 建表与初始化语句，然后刷新本页；
        建表后这里的下拉选项会自动生效，未建表时后台各页面仍使用内置默认选项。
      </template>
    </el-alert>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      class="intro-alert"
      title="数据字典是后台所有下拉选项的唯一来源"
    >
      <template #default>
        病患档案的护理级别/入院方式/留置管路、补液给药用法、药品剂型与单位等都从这里取值。
        平台内置字典（归属为「平台通用」）全院共用，医院如需调整请新增本院同编码字典项覆盖，或在维护页直接停用不需要的选项。
      </template>
    </el-alert>

    <div class="dict-body">
      <!-- 左：字典类型 -->
      <el-card shadow="never" class="type-panel">
        <template #header>
          <div class="panel-header">
            <span class="panel-title">字典分类</span>
            <el-tag type="info" size="small">{{ types.length }} 个</el-tag>
          </div>
        </template>

        <div class="type-toolbar">
          <el-input
            v-model="keyword"
            placeholder="搜索编码 / 名称"
            clearable
            prefix-icon="Search"
            size="default"
          />
          <el-button type="primary" plain icon="Plus" @click="openTypeDialog()">新增</el-button>
        </div>

        <div class="type-list" v-loading="typeLoading">
          <div
            v-for="t in pagedTypes"
            :key="t.id"
            :class="['type-item', { 'is-active': t.dictCode === activeCode }]"
            @click="selectType(t)"
          >
            <div class="type-main">
              <span class="type-name">{{ t.dictName }}</span>
              <el-tag v-if="t.builtin" size="small" type="info" effect="plain">平台</el-tag>
              <el-tag v-else size="small" type="success" effect="plain">本院</el-tag>
              <span class="type-actions">
                <el-tooltip :content="canEditType(t) ? '编辑分类' : '平台内置分类仅超管可改'" placement="top" :show-after="300">
                  <el-button link type="primary" icon="Edit" :disabled="!canEditType(t)" @click.stop="openTypeDialog(t)" />
                </el-tooltip>
                <el-tooltip :content="canEditType(t) ? '删除分类' : '平台内置分类仅超管可删'" placement="top" :show-after="300">
                  <el-button link type="danger" icon="Delete" :disabled="!canEditType(t)" @click.stop="removeType(t)" />
                </el-tooltip>
              </span>
            </div>
            <div class="type-sub">
              <code>{{ t.dictCode }}</code>
              <span class="type-count">{{ t.itemCount || 0 }} 项</span>
            </div>
          </div>
          <el-empty v-if="!typeLoading && filteredTypes.length === 0" description="暂无字典，可先一键初始化" :image-size="70" />
        </div>

        <div class="type-pager" v-if="filteredTypes.length">
          <el-select v-model="typePageSize" size="small" class="pager-size" @change="handlePageSizeChange">
            <el-option v-for="s in pageSizes" :key="s" :label="`${s} 条/页`" :value="s" />
          </el-select>
          <div class="pager-nav">
            <el-button size="small" :disabled="typePage <= 1" @click="typePage--">上一页</el-button>
            <span class="pager-num">{{ typePage }} / {{ typePageCount }}</span>
            <el-button size="small" :disabled="typePage >= typePageCount" @click="typePage++">下一页</el-button>
          </div>
        </div>
      </el-card>

      <!-- 右：字典项 -->
      <el-card shadow="never" class="item-panel">
        <template #header>
          <div class="panel-header">
            <div class="item-title-wrap">
              <span class="panel-title">{{ activeType?.dictName || '字典项' }}</span>
              <code v-if="activeType" class="item-code">{{ activeType.dictCode }}</code>
              <el-tag v-if="activeType?.builtin" size="small" type="info" effect="plain">平台内置</el-tag>
              <el-tag v-else-if="activeType" size="small" type="success" effect="plain">本院自建</el-tag>
            </div>
            <div class="header-actions">
              <el-button type="success" plain icon="MagicStick" :loading="initLoading" @click="handleInitDefaults">
                一键补齐内置字典
              </el-button>
              <el-button v-if="activeType" link type="primary" :disabled="!canEditType(activeType)" @click="openTypeDialog(activeType)">
                编辑分类
              </el-button>
              <el-button v-if="activeType" link type="danger" :disabled="!canEditType(activeType)" @click="removeType()">
                删除分类
              </el-button>
            </div>
          </div>
        </template>

        <div v-if="activeType" class="item-bar">
          <span class="item-remark">{{ activeType.remark || '暂无说明' }}</span>
          <el-button type="primary" icon="Plus" @click="openItemDialog()">新增字典项</el-button>
        </div>

        <el-table :data="items" border stripe v-loading="itemLoading" empty-text="该字典下还没有字典项">
          <el-table-column prop="sortOrder" label="排序" width="80" align="center" />
          <el-table-column prop="itemLabel" label="显示名称" min-width="180">
            <template #default="{ row }">
              <span class="font-bold">{{ row.itemLabel }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="itemValue" label="存储值" min-width="160">
            <template #default="{ row }">
              <code class="value-code">{{ row.itemValue }}</code>
            </template>
          </el-table-column>
          <el-table-column prop="extra" label="扩展值" min-width="120">
            <template #default="{ row }">
              <span>{{ row.extra || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="归属" width="100" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.hospitalId === 0 ? 'info' : 'success'" effect="plain">
                {{ row.hospitalId === 0 ? '平台通用' : '本院' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="isPlatformRow(row)" @click="openItemDialog(row)">编辑</el-button>
              <el-button link :type="row.status === 1 ? 'warning' : 'success'" :disabled="isPlatformRow(row)" @click="toggleItemStatus(row)">
                {{ row.status === 1 ? '停用' : '启用' }}
              </el-button>
              <el-button link type="danger" :disabled="isPlatformRow(row)" @click="removeItem(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <el-empty v-if="!activeType" description="从左侧选择一个字典分类" />
      </el-card>
    </div>

    <!-- 新增/编辑字典分类 -->
    <el-dialog v-model="typeDialogVisible" :title="typeForm.id ? '编辑字典分类' : '新增字典分类'" width="480px">
      <el-form :model="typeForm" label-width="90px">
        <el-form-item label="字典编码" required>
          <el-input v-model="typeForm.dictCode" :disabled="!!typeForm.id" placeholder="小写字母开头，如 wound_type" />
          <div class="form-hint">程序按编码取值，创建后不可修改</div>
        </el-form-item>
        <el-form-item label="字典名称" required>
          <el-input v-model="typeForm.dictName" placeholder="如 伤口类型" />
        </el-form-item>
        <el-form-item label="用途说明">
          <el-input v-model="typeForm.remark" type="textarea" :rows="2" placeholder="这个字典用在哪，方便后续维护" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="typeForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="typeDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitType">保存</el-button>
      </template>
    </el-dialog>

    <!-- 新增/编辑字典项 -->
    <el-dialog v-model="itemDialogVisible" :title="itemForm.id ? '编辑字典项' : '新增字典项'" width="460px">
      <el-form :model="itemForm" label-width="90px">
        <el-form-item label="显示名称" required>
          <el-input v-model="itemForm.itemLabel" placeholder="护士在界面上看到的文字" />
        </el-form-item>
        <el-form-item label="存储值" required>
          <el-input v-model="itemForm.itemValue" placeholder="写入业务表的值，如 LEVEL_1、ivg" />
          <div class="form-hint">与已有业务数据保持一致，避免历史记录显示不出来</div>
        </el-form-item>
        <el-form-item label="扩展值">
          <el-input v-model="itemForm.extra" placeholder="选填：图标、单位或备注" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="itemForm.sortOrder" :min="1" :max="999" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="itemForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="itemDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitItem">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '../../utils/request';
import { loadDicts } from '../../utils/dict';

const role = ref(localStorage.getItem('admin_role') || '');
const types = ref<any[]>([]);
const items = ref<any[]>([]);
const keyword = ref('');
const activeCode = ref('');
const typeLoading = ref(false);
const itemLoading = ref(false);
const saving = ref(false);
const initLoading = ref(false);
const dbMissing = ref(false);

const typeDialogVisible = ref(false);
const itemDialogVisible = ref(false);

const typeForm = reactive<any>({
  id: null,
  dictCode: '',
  dictName: '',
  remark: '',
  status: 1
});

const itemForm = reactive<any>({
  id: null,
  itemValue: '',
  itemLabel: '',
  extra: '',
  sortOrder: 10,
  status: 1
});

const filteredTypes = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return types.value;
  return types.value.filter(t =>
    (t.dictCode || '').toLowerCase().includes(kw) || (t.dictName || '').toLowerCase().includes(kw)
  );
});

// 字典分类分页：默认每页 10 个，可切换每页条数
const pageSizes = [10, 20, 30, 50];
const typePage = ref(1);
const typePageSize = ref(10);
const typePageCount = computed(() => Math.max(1, Math.ceil(filteredTypes.value.length / typePageSize.value)));
const pagedTypes = computed(() => {
  const start = (typePage.value - 1) * typePageSize.value;
  return filteredTypes.value.slice(start, start + typePageSize.value);
});
const handlePageSizeChange = () => {
  typePage.value = 1;
};
watch(keyword, () => {
  typePage.value = 1;
});
watch(typePageCount, count => {
  if (typePage.value > count) typePage.value = count;
});

// 新建/切换后的分类若不在当前页，自动翻到它所在的页
const focusTypePage = (code: string) => {
  const idx = filteredTypes.value.findIndex(t => t.dictCode === code);
  if (idx >= 0) typePage.value = Math.floor(idx / typePageSize.value) + 1;
};

const activeType = computed(() => types.value.find(t => t.dictCode === activeCode.value) || null);

// 平台内置分类：医院管理员只读，超管可改
const canEditType = (t: any) => !!t && (!t.builtin || role.value === 'SUPER_ADMIN');

// 平台内置字典项：医院管理员只读，超管可改
const isPlatformRow = (row: any) => row.hospitalId === 0 && role.value !== 'SUPER_ADMIN';

const fetchTypes = async (keepActive = false) => {
  typeLoading.value = true;
  try {
    types.value = (await request.get('/admin/dict/types')) as any || [];
    dbMissing.value = false;
    if (!keepActive || !types.value.some(t => t.dictCode === activeCode.value)) {
      const first = types.value[0];
      if (first) {
        await selectType(first);
      } else {
        activeCode.value = '';
        items.value = [];
      }
    } else {
      focusTypePage(activeCode.value);
    }
  } catch (e) {
    // 多为字典表未建：给出明确指引，而不是只弹一条请求异常
    dbMissing.value = true;
    types.value = [];
    items.value = [];
  } finally {
    typeLoading.value = false;
  }
};

const fetchItems = async (code: string) => {
  if (!code) {
    items.value = [];
    return;
  }
  itemLoading.value = true;
  try {
    items.value = (await request.get('/admin/dict/items', { params: { code } })) as any || [];
  } finally {
    itemLoading.value = false;
  }
};

const selectType = async (t: any) => {
  activeCode.value = t.dictCode;
  await fetchItems(t.dictCode);
};

const openTypeDialog = (row?: any) => {
  Object.assign(typeForm, {
    id: row?.id || null,
    dictCode: row?.dictCode || '',
    dictName: row?.dictName || '',
    remark: row?.remark || '',
    status: row?.status ?? 1
  });
  typeDialogVisible.value = true;
};

const submitType = async () => {
  if (!typeForm.dictCode.trim() || !typeForm.dictName.trim()) {
    ElMessage.warning('请填写字典编码与名称');
    return;
  }
  saving.value = true;
  try {
    const saved = (await request.post('/admin/dict/type', { ...typeForm })) as any;
    ElMessage.success('字典分类已保存');
    typeDialogVisible.value = false;
    await fetchTypes(true);
    if (saved?.dictCode) {
      activeCode.value = saved.dictCode;
      focusTypePage(saved.dictCode);
      await fetchItems(saved.dictCode);
    }
    await loadDicts([saved?.dictCode || typeForm.dictCode], true);
  } finally {
    saving.value = false;
  }
};

const removeType = async (row?: any) => {
  const target = row || activeType.value;
  if (!target) return;
  try {
    await ElMessageBox.confirm(
      `确定删除字典【${target.dictName}】（${target.dictCode}）及其全部字典项吗？已写入业务数据的历史值不受影响。`,
      '删除确认',
      { type: 'warning' }
    );
  } catch {
    return;
  }
  await request.delete(`/admin/dict/type/${target.id}`);
  ElMessage.success('字典已删除');
  if (target.dictCode === activeCode.value) {
    activeCode.value = '';
    items.value = [];
  }
  await fetchTypes();
  await loadDicts(types.value.map(t => t.dictCode), true);
};

const openItemDialog = (row?: any) => {
  Object.assign(itemForm, {
    id: row?.id || null,
    itemValue: row?.itemValue || '',
    itemLabel: row?.itemLabel || '',
    extra: row?.extra || '',
    sortOrder: row?.sortOrder ?? ((items.value.length + 1) * 10),
    status: row?.status ?? 1
  });
  itemDialogVisible.value = true;
};

const submitItem = async () => {
  if (!itemForm.itemLabel.trim() || !itemForm.itemValue.trim()) {
    ElMessage.warning('请填写显示名称与存储值');
    return;
  }
  saving.value = true;
  try {
    await request.post('/admin/dict/item', {
      ...itemForm,
      dictCode: activeCode.value
    });
    ElMessage.success('字典项已保存');
    itemDialogVisible.value = false;
    await fetchItems(activeCode.value);
    await fetchTypes(true);
    await loadDicts([activeCode.value], true);
  } finally {
    saving.value = false;
  }
};

const toggleItemStatus = async (row: any) => {
  await request.put(`/admin/dict/item/${row.id}/status`, null, {
    params: { status: row.status === 1 ? 0 : 1 }
  });
  ElMessage.success('状态已更新');
  await fetchItems(activeCode.value);
  await loadDicts([activeCode.value], true);
};

const removeItem = async (row: any) => {
  await ElMessageBox.confirm(`确定删除字典项【${row.itemLabel}】吗？`, '删除确认', { type: 'warning' });
  await request.delete(`/admin/dict/item/${row.id}`);
  ElMessage.success('字典项已删除');
  await fetchItems(activeCode.value);
  await fetchTypes(true);
  await loadDicts([activeCode.value], true);
};

const handleInitDefaults = async () => {
  initLoading.value = true;
  try {
    const added = (await request.post('/admin/dict/init-defaults')) as any;
    ElMessage.success(added > 0 ? `已补齐 ${added} 条内置字典数据` : '内置字典已齐全，无需补齐');
    await fetchTypes(true);
    if (activeCode.value) {
      await fetchItems(activeCode.value);
    }
    await loadDicts(types.value.map(t => t.dictCode), true);
  } finally {
    initLoading.value = false;
  }
};

onMounted(() => {
  fetchTypes();
});
</script>

<style scoped>
.dict-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
}
.intro-alert :deep(.el-alert__content) {
  line-height: 1.7;
}
.dict-body {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  flex: 1;
  min-height: 0;
}
.type-panel {
  width: 320px;
  flex: none;
  display: flex;
  flex-direction: column;
  max-height: 100%;
}
.type-panel :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}
.item-panel {
  flex: 1;
  min-width: 0;
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}
.item-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.item-code {
  background: #f1f5f9;
  color: #475569;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.type-toolbar {
  display: flex;
  gap: 8px;
}
.type-list {
  overflow-y: auto;
  max-height: calc(100vh - 360px);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.type-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s ease;
}
.type-item:hover .type-actions,
.type-item.is-active .type-actions {
  opacity: 1;
}
.type-actions :deep(.el-button) {
  padding: 0 4px;
  height: 20px;
}
.type-pager {
  display: flex;
  align-items: center;
  gap: 8px;
  border-top: 1px solid #eef2f7;
  padding-top: 8px;
}
.pager-size {
  width: 92px;
  flex: none;
}
.pager-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
.pager-nav :deep(.el-button) {
  padding: 5px 6px;
  font-size: 12px;
}
.pager-num {
  font-size: 12px;
  color: #64748b;
  min-width: 40px;
  text-align: center;
}
.type-item {
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  cursor: pointer;
  transition: all 0.15s ease;
  background: #fff;
}
.type-item:hover {
  border-color: #93c5fd;
  background: #f8fafc;
}
.type-item.is-active {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.15);
}
.type-main {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #0f172a;
  min-width: 0;
}
.type-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.type-main :deep(.el-tag) {
  flex: none;
}
.type-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 12px;
  color: #64748b;
}
.type-sub code {
  color: #64748b;
}
.type-count {
  color: #94a3b8;
}
.item-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.item-remark {
  font-size: 13px;
  color: #64748b;
}
.value-code {
  background: #f1f5f9;
  color: #0f172a;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}
.font-bold {
  font-weight: 600;
}
.form-hint {
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.5;
  margin-top: 2px;
}
</style>
