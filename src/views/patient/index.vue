<template>
  <div class="container">
    <!-- 顶部复合筛选工具栏 -->
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" class="filter-form">
        <el-form-item label="所属病区">
          <el-select v-model="selectedWardId" placeholder="全部病区" clearable @change="fetchPatients" style="width: 165px;">
            <el-option label="全部病区" :value="null" />
            <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="责任护士">
          <el-select v-model="filterNurse" placeholder="全部护士" clearable style="width: 135px;">
            <el-option label="全部护士" value="" />
            <el-option label="未指定护士" value="UNASSIGNED" />
            <el-option v-for="n in nurseOptions" :key="n" :label="n" :value="n" />
          </el-select>
        </el-form-item>

        <el-form-item label="出入量监测">
          <el-select v-model="filterNeedIo" placeholder="全部状态" clearable style="width: 125px;">
            <el-option label="全部状态" value="" />
            <el-option label="监测中" :value="1" />
            <el-option label="不测" :value="0" />
          </el-select>
        </el-form-item>

        <el-form-item label="人群类别">
          <el-select v-model="filterType" placeholder="全部类型" clearable style="width: 115px;">
            <el-option label="全部类型" value="" />
            <el-option v-for="o in dictOptions('patient_type')" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>

        <el-form-item label="护理级别">
          <el-select v-model="filterNursingLevel" placeholder="全部级别" clearable style="width: 115px;">
            <el-option label="全部级别" value="" />
            <el-option v-for="o in dictOptions('nursing_level')" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>

        <el-form-item label="搜索病患">
          <el-input
            v-model="searchKeyword"
            placeholder="搜索姓名/住院号/床位号"
            clearable
            prefix-icon="Search"
            style="width: 210px;"
          />
        </el-form-item>

        <el-form-item class="filter-reset-item">
          <el-button icon="RefreshRight" @click="resetFilters">重置</el-button>
        </el-form-item>
      </el-form>

      <div class="action-bar">
        <div class="action-group">
          <el-button v-perm="'patient:create'" type="primary" icon="Plus" @click="handleCreate">录入住院病患</el-button>
          <el-button v-perm="'patient:create'" type="primary" plain icon="Upload" @click="openImportDialog">批量导入</el-button>
        </div>
        <div class="action-group">
          <el-button v-perm="'export:record'" type="success" plain icon="Download" @click="handleExportExcel">导出出入量报表</el-button>
          <el-button v-perm="'export:record'" icon="Download" @click="handleExportRoster">导出患者清册</el-button>
        </div>
      </div>
    </el-card>

    <!-- 患者档案数据表格 -->
    <el-card shadow="never" style="margin-top: 14px;">
      <template #header>
        <div class="table-header">
          <div class="header-left">
            <span>在院病患档案列表</span>
            <el-tag type="info" style="margin-left: 10px;">共 {{ filteredPatientList.length }} 位病患</el-tag>
            <el-tag v-if="filterNursingLevel" type="danger" closable @close="filterNursingLevel=''" style="margin-left: 8px;">
              护理: {{ formatNursingLevel(filterNursingLevel) }}
            </el-tag>
            <el-tag v-if="filterAdmissionType" type="warning" closable @close="filterAdmissionType=''" style="margin-left: 8px;">
              类别: {{ dictLabel('admission_type', filterAdmissionType, '平诊') }}
            </el-tag>
            <el-tag v-if="filterTube === 1" type="warning" closable @close="filterTube=''" style="margin-left: 8px;">
              留置管路患者
            </el-tag>
            <el-tag v-if="filterAbnormal === 1" type="danger" closable @close="filterAbnormal=''" style="margin-left: 8px;">
              出入量失衡告警
            </el-tag>
            <el-tag v-if="filterSevereCare === 1" type="danger" closable @close="filterSevereCare=''" style="margin-left: 8px;">
              重症护理(特级/一级)
            </el-tag>
            <span class="legend-badge red-badge">24h尿量&lt;400ml</span>
            <span class="legend-badge red-badge">出入差值&gt;1000ml</span>
            <span class="legend-badge yellow-badge">静脉输液&gt;3000ml</span>
          </div>
          <TableToolbar
            :columns="patientColumns"
            v-model:density="tableDensity"
            v-model:visible-cols="visibleCols"
            @reset="resetCols"
          />
        </div>
      </template>

      <el-table 
        :data="pagedPatientList" 
        :size="tableDensity"
        :cell-class-name="getTableCellClass"
        border 
        stripe 
        class="table" 
        empty-text="当前暂无符合条件的病患档案数据"
      >
        <el-table-column v-if="isColVisible('hospitalNo')" prop="hospitalNo" label="住院号" width="130" />
        <el-table-column prop="patientName" label="病患姓名" width="120" fixed="left">
          <template #default="{ row }">
            <span class="name-link" @click="openOverview(row)">{{ row.patientName }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('wardName')" prop="wardName" label="所属病区" width="130" show-overflow-tooltip />

        <el-table-column prop="bedNo" label="床位" width="90" align="center">
          <template #default="{ row }">
            <el-tag type="danger" effect="plain">{{ row.bedNo }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('genderAge')" prop="genderAge" label="性别/年龄" width="95" align="center">
          <template #default="{ row }">
            <span>{{ row.gender === 1 ? '男' : '女' }} / {{ row.age }}岁</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('patientType')" prop="patientType" label="群体类别" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.patientType === 'INFANT' ? 'warning' : 'primary'" size="small">
              {{ dictLabel('patient_type', row.patientType, '成人') }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('admissionType')" prop="admissionType" label="入院途径" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.admissionType === 'EMERGENCY' ? 'danger' : 'info'" size="small">
              {{ dictLabel('admission_type', row.admissionType, '平诊') }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('nursingLevel')" prop="nursingLevel" label="护理级别" width="95" align="center">
          <template #default="{ row }">
            <el-tag :type="row.nursingLevel === 'SPECIAL' ? 'danger' : (row.nursingLevel === 'LEVEL_1' ? 'warning' : 'success')" size="small">
              {{ formatNursingLevel(row.nursingLevel) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('needIoRecord')" prop="needIoRecord" label="测出入量" width="95" align="center">
          <template #default="{ row }">
            <el-tag :type="row.needIoRecord === 1 ? 'success' : 'info'" effect="dark" size="small">
              {{ row.needIoRecord === 1 ? '监测中' : '不测' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('drainageTubes')" prop="drainageTubes" label="留置管道" width="130" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.drainageTubes">{{ formatTubes(row.drainageTubes) }}</span>
            <span v-else style="color:#9ca3af;">无</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('diagnosis')" prop="diagnosis" label="临床主要诊断" min-width="150" show-overflow-tooltip />

        <!-- 规则3: 静脉输液 > 3000ml 标黄 -->
        <el-table-column v-if="isColVisible('todayIv')" prop="todayIv" label="静脉输液(ml)" width="130" align="right">
          <template #default="{ row }">
            <div class="io-cell">
              <span :class="{ 'text-yellow': row.isIvAlert, 'font-bold': true }">
                {{ row.todayIv || 0 }}
              </span>
              <el-tag v-if="row.isIvAlert" type="warning" size="small" effect="dark" style="margin-left: 4px;">
                >3000
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <!-- 规则1: 24h尿量 < 400ml 标红 -->
        <el-table-column v-if="isColVisible('todayUrine')" prop="todayUrine" label="24h尿量(ml)" width="130" align="right">
          <template #default="{ row }">
            <div class="io-cell">
              <span :class="{ 'text-red': row.isUrineAlert, 'font-bold': true }">
                {{ row.todayUrine || 0 }}
              </span>
              <el-tag v-if="row.isUrineAlert" type="danger" size="small" effect="dark" style="margin-left: 4px;">
                少尿
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <!-- 规则2: 入量-出量差值 > 1000ml 标红 -->
        <el-table-column v-if="isColVisible('todayBalance')" prop="todayBalance" label="出入差值(ml)" width="140" align="right">
          <template #default="{ row }">
            <div class="io-cell">
              <span :class="{ 'text-red': row.isBalanceAlert, 'text-normal': !row.isBalanceAlert, 'font-bold': true }">
                {{ row.todayBalance > 0 ? '+' : '' }}{{ row.todayBalance }}
              </span>
              <el-tag v-if="row.isBalanceAlert" type="danger" size="small" effect="dark" style="margin-left: 4px;">
                差值>1000
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('assignedNurseName')" prop="assignedNurseName" label="责任护士" width="110" align="center">
          <template #default="{ row }">
            <span v-if="row.assignedNurseName" class="text-green font-bold">{{ row.assignedNurseName }}</span>
            <span v-else style="color:#9ca3af;">未指定</span>
          </template>
        </el-table-column>

        <el-table-column label="管理操作" width="220" align="center" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'patient:update'" link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button v-perm="'patient:discharge'" link type="warning" @click="handleDischarge(row)">办理出院</el-button>
            <el-button v-perm="'patient:bind'" link type="danger" v-if="row.isBound" @click="handleUnbind(row)">解绑微信</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager-bar" v-if="filteredPatientList.length > 0">
        <span class="pager-info">共 {{ filteredPatientList.length }} 位，当前第 {{ currentPage }} / {{ totalPages }} 页</span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="filteredPatientList.length"
          :page-sizes="[20, 50, 100]"
          v-model:page-size="pageSize"
          v-model:current-page="currentPage"
        />
      </div>
    </el-card>

    <PatientDrawer v-model="drawerVisible" :patient-id="drawerPatientId" />

    <!-- 录入/编辑病患对话框（分组排版） -->
    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑住院病患档案' : '录入住院病患档案'" width="620px">
      <el-form :model="form" label-width="100px">
        <div class="form-sec-title">一、身份与床位信息</div>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="住院号" required>
              <el-input v-model="form.hospitalNo" placeholder="如：ZY202611003" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="病患姓名" required>
              <el-input v-model="form.patientName" placeholder="如：张三" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="性别">
              <el-radio-group v-model="form.gender">
                <el-radio :label="1">男</el-radio>
                <el-radio :label="2">女</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年龄">
              <el-input-number v-model="form.age" :min="0" :max="120" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="群体类别">
              <el-select v-model="form.patientType" style="width:100%">
                <el-option v-for="o in dictOptions('patient_type')" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="入院方式">
              <el-select v-model="form.admissionType" style="width:100%">
                <el-option v-for="o in dictOptions('admission_type')" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="所属病区" required>
              <el-select v-model="form.wardId" placeholder="选择病房" @change="onWardSelectChange" style="width:100%">
                <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所在床位" required>
              <el-select v-model="form.bedId" placeholder="选择床位" style="width:100%">
                <el-option
                  v-for="b in emptyBeds"
                  :key="b.id"
                  :label="`${b.roomNo ? b.roomNo + ' - ' : ''}${b.bedNo}${b.id === form.bedId ? ' (当前床位)' : ''}`"
                  :value="b.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="form-sec-title">二、临床与护理配置</div>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="护理级别">
              <el-select v-model="form.nursingLevel" style="width:100%">
                <el-option v-for="o in dictOptions('nursing_level')" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="测出入量医嘱">
              <el-switch v-model="form.needIoRecordBool" active-text="开启监测" inactive-text="不测" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="留置管路">
          <el-checkbox-group v-model="selectedTubes">
            <el-checkbox v-for="o in dictOptions('drainage_tube')" :key="o.value" :label="o.value">
              {{ o.label }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>

        <el-form-item label="入院日期" required>
          <el-date-picker v-model="form.admissionDate" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
        <el-form-item label="临床诊断">
          <el-autocomplete
            v-model="form.diagnosis"
            :fetch-suggestions="queryDiagnosisSuggestions"
            placeholder="选择常用诊断，或直接输入其它诊断"
            clearable
            style="width:100%"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入病患档案对话框 -->
    <el-dialog
      v-model="importDialogVisible"
      title="批量导入住院病患档案"
      width="680px"
      :close-on-click-modal="false"
      @closed="resetImportState"
    >
      <div class="import-section">
        <div class="form-sec-title">第一步：下载标准 Excel 模板</div>
        <div class="import-template-bar">
          <div class="import-ward-row">
            <span class="import-label">默认导入病区：</span>
            <el-select
              v-model="importDefaultWardId"
              placeholder="不指定（按表格中“所属病区”列识别）"
              clearable
              style="width: 260px;"
            >
              <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
            </el-select>
          </div>
          <el-button type="primary" plain icon="Download" :loading="templateDownloading" @click="handleDownloadTemplate">
            下载 Excel 模板 (.xlsx)
          </el-button>
        </div>
        <div class="import-tips">
          <div>1. 必填字段：<strong>住院号、病患姓名、所属病区、床位号、入院日期</strong>（若上方选择了默认病区，表格中「所属病区」可留空）。</div>
          <div>2. 留置管路支持多选，用中文顿号「、」或逗号分隔；模板自带的「填写说明」与「示例」行导入时将自动跳过。</div>
          <div>3. 导入成功的病患将自动占用对应空床并按设置开启出入量监测；校验未通过的行不会写入并会展示具体原因。</div>
        </div>
      </div>

      <div class="import-section" style="margin-top: 16px;">
        <div class="form-sec-title">第二步：上传填写完成的模板文件</div>
        <el-upload
          ref="uploadRef"
          drag
          action="#"
          :auto-upload="false"
          :limit="1"
          accept=".xlsx,.csv"
          :file-list="importFileList"
          :on-change="handleImportFileChange"
          :on-remove="handleImportFileRemove"
          :on-exceed="handleImportFileExceed"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">
            将 Excel 文件拖拽到此处，或 <em>点击选择文件</em>
          </div>
          <template #tip>
            <div class="el-upload__tip">支持 .xlsx / .csv 格式，单次最多 2000 条，文件大小不超过 5MB</div>
          </template>
        </el-upload>
      </div>

      <!-- 导入结果反馈 -->
      <div v-if="importResult" class="import-result-box">
        <div class="form-sec-title">导入结果汇总</div>
        <div class="import-stats">
          <el-tag type="info" size="large">有效数据：{{ importResult.totalCount }} 条</el-tag>
          <el-tag type="success" size="large">导入成功：{{ importResult.successCount }} 条</el-tag>
          <el-tag :type="importResult.failCount > 0 ? 'danger' : 'info'" size="large">
            导入失败：{{ importResult.failCount }} 条
          </el-tag>
          <el-tag v-if="importResult.skippedCount > 0" type="warning" size="large">
            自动跳过示例/说明行：{{ importResult.skippedCount }} 行
          </el-tag>
        </div>

        <div v-if="importResult.errors && importResult.errors.length > 0" style="margin-top: 12px;">
          <div class="import-error-header">
            <span class="text-red font-bold">失败明细（请修正后重新上传失败行）</span>
            <el-button link type="primary" icon="Download" @click="handleExportImportErrors">
              导出失败明细 (.csv)
            </el-button>
          </div>
          <el-table :data="importResult.errors" border size="small" max-height="240" style="width: 100%; margin-top: 6px;">
            <el-table-column prop="rowNum" label="Excel行号" width="90" align="center" />
            <el-table-column prop="hospitalNo" label="住院号" width="130" show-overflow-tooltip />
            <el-table-column prop="patientName" label="病患姓名" width="100" show-overflow-tooltip />
            <el-table-column prop="reason" label="失败原因" min-width="240" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="text-red">{{ row.reason }}</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <template #footer>
        <el-button @click="importDialogVisible = false">关闭</el-button>
        <el-button
          type="primary"
          :loading="importing"
          :disabled="!importFile"
          @click="handleConfirmImport"
        >
          {{ importing ? '正在导入...' : '开始导入' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox, genFileId, type UploadFile, type UploadInstance, type UploadRawFile, type UploadUserFile } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useDict } from '../../utils/dict';
import { useWardStore } from '../../store/ward';
import { exportToCsvExcel, todayStamp } from '../../utils/export';
import { useTablePrefs, type TableColumnDef } from '../../utils/tablePrefs';
import TableToolbar from '../../components/TableToolbar.vue';
import PatientDrawer from '../../components/PatientDrawer.vue';

const patientColumns: TableColumnDef[] = [
  { key: 'hospitalNo', label: '住院号' },
  { key: 'wardName', label: '所属病区' },
  { key: 'genderAge', label: '性别/年龄' },
  { key: 'patientType', label: '群体类别', defaultVisible: false },
  { key: 'admissionType', label: '入院途径', defaultVisible: false },
  { key: 'nursingLevel', label: '护理级别' },
  { key: 'needIoRecord', label: '测出入量' },
  { key: 'drainageTubes', label: '留置管道' },
  { key: 'diagnosis', label: '临床主要诊断' },
  { key: 'todayIv', label: '静脉输液(ml)' },
  { key: 'todayUrine', label: '24h尿量(ml)' },
  { key: 'todayBalance', label: '出入差值(ml)' },
  { key: 'assignedNurseName', label: '责任护士' }
];
const { density: tableDensity, visibleCols, isColVisible, resetCols } = useTablePrefs('patient_list', patientColumns);

const route = useRoute();
const wardStore = useWardStore();

// 下拉选项统一来自数据字典（字典维护菜单可增删改）
const { options: dictOptions, label: dictLabel } = useDict(
  'patient_type',
  'admission_type',
  'nursing_level',
  'drainage_tube',
  'diagnosis'
);

const queryDiagnosisSuggestions = (keyword: string, cb: (arg: any[]) => void) => {
  const kw = (keyword || '').trim().toLowerCase();
  const list = dictOptions('diagnosis')
    .filter((o: any) => !kw || o.label.toLowerCase().includes(kw))
    .map((o: any) => ({ value: o.label }));
  cb(list);
};

const wardList = ref<any[]>([]);
const selectedWardId = ref<number | null>(null);

// 患者 360 抽屉
const drawerVisible = ref(false);
const drawerPatientId = ref<number | null>(null);
const openOverview = (row: any) => {
  drawerPatientId.value = row.id;
  drawerVisible.value = true;
};

// 表格分页（病房动辄 40+ 人，一屏铺满滚动体验很差）
const currentPage = ref(1);
const pageSize = ref(20);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredPatientList.value.length / pageSize.value)));
const pagedPatientList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredPatientList.value.slice(start, start + pageSize.value);
});
const patientList = ref<any[]>([]);
const emptyBeds = ref<any[]>([]);
const selectedTubes = ref<string[]>([]);

// 筛选状态
const filterType = ref('');
const filterNeedIo = ref<number | ''>('');
const filterNursingLevel = ref('');
const filterNurse = ref('');
const searchKeyword = ref('');
const filterAdmissionType = ref('');
const filterAbnormal = ref<number | ''>('');
const filterTube = ref<number | ''>('');
const filterSevereCare = ref<number | ''>('');

const resetFilters = () => {
  filterType.value = '';
  filterNeedIo.value = '';
  filterNursingLevel.value = '';
  filterNurse.value = '';
  searchKeyword.value = '';
  filterAdmissionType.value = '';
  filterAbnormal.value = '';
  filterTube.value = '';
  filterSevereCare.value = '';
  selectedWardId.value = null;
  fetchPatients();
};

// 提取当前所有已分配的护士姓名列表
const nurseOptions = computed(() => {
  const set = new Set<string>();
  patientList.value.forEach(p => {
    if (p.assignedNurseName) set.add(p.assignedNurseName);
  });
  return Array.from(set).sort();
});

// 多维度综合筛选结果
const filteredPatientList = computed(() => {
  return patientList.value.filter(p => {
    // 群体类别
    if (filterType.value && p.patientType !== filterType.value) return false;
    // 出入量监测状态
    if (filterNeedIo.value !== '' && p.needIoRecord !== filterNeedIo.value) return false;
    // 护理级别
    if (filterNursingLevel.value && p.nursingLevel !== filterNursingLevel.value) return false;
    // 特级/一级重症护理
    if (filterSevereCare.value === 1 && p.nursingLevel !== 'SPECIAL' && p.nursingLevel !== 'LEVEL_1') return false;
    // 平急诊类别
    if (filterAdmissionType.value && p.admissionType !== filterAdmissionType.value) return false;
    // 出入量异常告警
    if (filterAbnormal.value === 1 && !p.isAbnormal) return false;
    // 留置管路
    if (filterTube.value === 1 && (!p.drainageTubes || !p.drainageTubes.trim())) return false;
    // 责任护士
    if (filterNurse.value) {
      if (filterNurse.value === 'UNASSIGNED') {
        if (p.assignedNurseName) return false;
      } else {
        if (p.assignedNurseName !== filterNurse.value) return false;
      }
    }
    // 关键词搜索（姓名、住院号、床位号）
    if (searchKeyword.value.trim()) {
      const kw = searchKeyword.value.trim().toLowerCase();
      const matchName = (p.patientName || '').toLowerCase().includes(kw);
      const matchHosp = (p.hospitalNo || '').toLowerCase().includes(kw);
      const matchBed = (p.bedNo || '').toLowerCase().includes(kw);
      if (!matchName && !matchHosp && !matchBed) return false;
    }
    return true;
  });
});

const dialogVisible = ref(false);
const form = reactive({
  id: null as number | null,
  hospitalNo: '',
  patientName: '',
  gender: 1,
  age: 50,
  weight: 65.0,
  patientType: 'ADULT',
  admissionType: 'ROUTINE',
  nursingLevel: 'LEVEL_2',
  needIoRecordBool: true,
  wardId: null as any,
  bedId: null as any,
  admissionDate: new Date().toISOString().split('T')[0],
  diagnosis: ''
});

const formatNursingLevel = (lvl: string) => dictLabel('nursing_level', lvl, '二级护理');

const formatTubes = (tubesStr: string) => {
  if (!tubesStr) return '无';
  return tubesStr
    .split(',')
    .filter(Boolean)
    .map(t => dictLabel('drainage_tube', t, t))
    .join('、');
};

const applyQueryParams = () => {
  if (route.query.wardId) {
    const qWard = Number(route.query.wardId);
    selectedWardId.value = qWard;
    if (qWard > 0) wardStore.setWard(qWard);
  } else {
    selectedWardId.value = wardStore.selectedWardId;
  }

  if (route.query.nursingLevel) {
    filterNursingLevel.value = String(route.query.nursingLevel);
  }
  if (route.query.needIo !== undefined && route.query.needIo !== '') {
    filterNeedIo.value = Number(route.query.needIo);
  }
  if (route.query.keyword) {
    searchKeyword.value = String(route.query.keyword);
  }
  if (route.query.admissionType) {
    filterAdmissionType.value = String(route.query.admissionType);
  }
  if (route.query.hasTube !== undefined && route.query.hasTube !== '') {
    filterTube.value = Number(route.query.hasTube);
  }
  if (route.query.isAbnormal !== undefined && route.query.isAbnormal !== '') {
    filterAbnormal.value = Number(route.query.isAbnormal);
  }
  if (route.query.isSevereCare !== undefined && route.query.isSevereCare !== '') {
    filterSevereCare.value = Number(route.query.isSevereCare);
  }
};

const fetchWards = async () => {
  wardList.value = await wardStore.loadWards();
  applyQueryParams();
};

watch(
  () => wardStore.selectedWardId,
  (newId) => {
    if (newId !== selectedWardId.value) {
      selectedWardId.value = newId;
      fetchPatients();
    }
  }
);

watch(selectedWardId, (wid) => {
  if (wid !== wardStore.selectedWardId) {
    wardStore.setWard(wid);
  }
});

watch(() => route.query, () => {
  applyQueryParams();
  fetchPatients();
}, { deep: true });

const handleExportRoster = () => {
  const list = filteredPatientList.value;
  if (!list.length) {
    ElMessage.warning('当前筛选条件下没有可导出的病患');
    return;
  }
  const headers = [
    '住院号',
    '病患姓名',
    '所属病区',
    '床位',
    '性别',
    '年龄',
    '群体类别',
    '入院途径',
    '护理级别',
    '出入量监测',
    '留置管道',
    '临床主要诊断',
    '今日静脉输液(ml)',
    '24h尿量(ml)',
    '出入差值(ml)',
    '责任护士'
  ];
  const rows = list.map((r: any) => [
    r.hospitalNo || '',
    r.patientName || '',
    r.wardName || '',
    r.bedNo || '',
    r.gender === 1 ? '男' : '女',
    r.age ?? '',
    dictLabel('patient_type', r.patientType, '成人'),
    dictLabel('admission_type', r.admissionType, '平诊'),
    formatNursingLevel(r.nursingLevel),
    r.needIoRecord === 1 ? '监测中' : '不测',
    formatTubes(r.drainageTubes),
    r.diagnosis || '',
    r.todayIv || 0,
    r.todayUrine || 0,
    r.todayBalance || 0,
    r.assignedNurseName || '未指定'
  ]);
  const wardLabel = wardStore.currentWardName || '全部病区';
  exportToCsvExcel(`患者清册_${wardLabel}_${todayStamp()}.csv`, headers, rows);
  ElMessage.success(`已导出 ${rows.length} 条患者清册记录`);
};

const fetchPatients = async () => {
  const params: any = {};
  if (selectedWardId.value) {
    params.wardId = selectedWardId.value;
  }
  const res = (await request.get('/patients/list', { params })) as any;
  patientList.value = res || [];
};

const onWardSelectChange = async (wardId: number, currentBedId?: number) => {
  if (!currentBedId) form.bedId = null;
  const beds = (await request.get(`/beds/by-ward/${wardId}`)) as any;
  // 空床，或者当前患者正在占用的床位
  emptyBeds.value = beds.filter((b: any) => b.status === 0 || (currentBedId && b.id === currentBedId));
};

const handleCreate = () => {
  selectedTubes.value = [];
  Object.assign(form, {
    id: null,
    hospitalNo: '',
    patientName: '',
    gender: 1,
    age: 50,
    weight: 65.0,
    patientType: 'ADULT',
    admissionType: 'ROUTINE',
    nursingLevel: 'LEVEL_2',
    needIoRecordBool: true,
    wardId: (Number(localStorage.getItem('admin_ward_id')) && wardList.value.some((w: any) => w.id === Number(localStorage.getItem('admin_ward_id')))) ? Number(localStorage.getItem('admin_ward_id')) : (wardList.value[0]?.id || null),
    bedId: null,
    admissionDate: new Date().toISOString().split('T')[0],
    diagnosis: ''
  });
  if (form.wardId) onWardSelectChange(form.wardId);
  dialogVisible.value = true;
};

// 编辑病患
const handleEdit = async (row: any) => {
  selectedTubes.value = row.drainageTubes ? row.drainageTubes.split(',').filter(Boolean) : [];
  Object.assign(form, {
    id: row.id,
    hospitalNo: row.hospitalNo || '',
    patientName: row.patientName || '',
    gender: row.gender !== undefined ? row.gender : 1,
    age: row.age || 50,
    weight: row.weight || 60.0,
    patientType: row.patientType || 'ADULT',
    admissionType: row.admissionType || 'ROUTINE',
    nursingLevel: row.nursingLevel || 'LEVEL_2',
    needIoRecordBool: row.needIoRecord === 1,
    wardId: row.wardId,
    bedId: row.bedId,
    admissionDate: row.admissionDate || new Date().toISOString().split('T')[0],
    diagnosis: row.diagnosis || ''
  });
  if (form.wardId) {
    await onWardSelectChange(form.wardId, form.bedId);
  }
  dialogVisible.value = true;
};

const handleSubmit = async () => {
  if (!form.hospitalNo || !form.patientName || !form.wardId || !form.bedId) {
    ElMessage.warning('请填写住院号、姓名、病房及床位');
    return;
  }
  const selectedBedObj = emptyBeds.value.find((b: any) => b.id === form.bedId);
  const payload = {
    ...form,
    bedNo: selectedBedObj?.bedNo || '',
    needIoRecord: form.needIoRecordBool ? 1 : 0,
    drainageTubes: selectedTubes.value.join(',')
  };

  if (form.id) {
    await request.put('/patients/update', payload);
    ElMessage.success('病患档案更新成功');
  } else {
    await request.post('/patients/create', payload);
    ElMessage.success('病患建档成功，床位已标记占用并开启出入量监测');
  }
  dialogVisible.value = false;
  fetchPatients();
};

const handleDischarge = (row: any) => {
  ElMessageBox.confirm(
    `确定为病患【${row.patientName}】办理出院手续吗？<br/><strong style="color:#ef4444">注意：出院后系统将直接物理删除该病患档案，并立即释放床位【${row.bedNo}】为可用空床。</strong>`,
    '办理出院提示',
    {
      type: 'warning',
      dangerouslyUseHTMLString: true,
      confirmButtonText: '确定办理出院',
      cancelButtonText: '取消'
    }
  ).then(async () => {
    await request.post(`/patients/${row.id}/discharge`);
    ElMessage.success(`已为【${row.patientName}】办理出院，病患数据已物理删除并释放床位`);
    fetchPatients();
  });
};

const handleUnbind = (row: any) => {
  ElMessageBox.confirm(`确定解绑病患【${row.patientName}】当前绑定的微信账号吗？`, '提示', {
    type: 'warning'
  }).then(async () => {
    await request.post(`/patients/${row.id}/unbind-wechat`);
    ElMessage.success('解绑成功');
    fetchPatients();
  });
};

// 表格单元格根据临床预警规则着色背景 (红底 / 黄底)
const getTableCellClass = ({ row, column }: any) => {
  if (column.property === 'todayBalance' && row.isBalanceAlert) {
    return 'cell-alert-red';
  }
  if (column.property === 'todayUrine' && row.isUrineAlert) {
    return 'cell-alert-red';
  }
  if (column.property === 'todayIv' && row.isIvAlert) {
    return 'cell-alert-yellow';
  }
  return '';
};

// 导出出入量 Excel 报表
const handleExportExcel = async () => {
  try {
    ElMessage.info('正在生成报表，请稍候...');
    const params: Record<string, any> = {};
    if (selectedWardId.value) {
      params.wardId = selectedWardId.value;
    }
    const data: any = await request({
      url: '/fluid-records/export-excel',
      method: 'GET',
      params,
      responseType: 'blob'
    });

    const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `出入量记录报表_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    ElMessage.success('报表导出成功');
  } catch (err: any) {
    ElMessage.error(err.message || '导出报表失败');
  }
};

// ===== 批量导入病患档案 =====
interface ImportRowError {
  rowNum: number;
  hospitalNo: string;
  patientName: string;
  reason: string;
}
interface PatientImportResult {
  totalCount: number;
  successCount: number;
  failCount: number;
  skippedCount: number;
  errors: ImportRowError[];
}

const importDialogVisible = ref(false);
const importDefaultWardId = ref<number | null>(null);
const templateDownloading = ref(false);
const importing = ref(false);
const uploadRef = ref<UploadInstance>();
const importFile = ref<File | null>(null);
const importFileList = ref<UploadUserFile[]>([]);
const importResult = ref<PatientImportResult | null>(null);

const openImportDialog = () => {
  resetImportState();
  const savedWardId = Number(localStorage.getItem('admin_ward_id'));
  if (selectedWardId.value) {
    importDefaultWardId.value = selectedWardId.value;
  } else if (savedWardId && wardList.value.some((w: any) => w.id === savedWardId)) {
    importDefaultWardId.value = savedWardId;
  } else {
    importDefaultWardId.value = null;
  }
  importDialogVisible.value = true;
};

const resetImportState = () => {
  importFile.value = null;
  importFileList.value = [];
  importResult.value = null;
  uploadRef.value?.clearFiles();
};

const handleDownloadTemplate = async () => {
  templateDownloading.value = true;
  try {
    const params: Record<string, any> = {};
    if (importDefaultWardId.value) {
      params.wardId = importDefaultWardId.value;
    }
    const data: any = await request({
      url: '/patients/import-template',
      method: 'GET',
      params,
      responseType: 'blob'
    });
    const blob = new Blob([data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    const wardObj = wardList.value.find((w: any) => w.id === importDefaultWardId.value);
    const suffix = wardObj ? `_${wardObj.wardName}` : '';
    link.download = `病患批量导入模板${suffix}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    ElMessage.success('导入模板已开始下载');
  } catch (err: any) {
    ElMessage.error(err.message || '下载模板失败');
  } finally {
    templateDownloading.value = false;
  }
};

const validateImportFile = (rawFile: File): boolean => {
  const lower = rawFile.name.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
    ElMessage.warning('仅支持 .xlsx 或 .csv 格式的文件');
    return false;
  }
  if (rawFile.size > 5 * 1024 * 1024) {
    ElMessage.warning('上传文件大小不能超过 5MB');
    return false;
  }
  return true;
};

const handleImportFileChange = (file: UploadFile) => {
  if (!file.raw) return;
  if (!validateImportFile(file.raw)) {
    uploadRef.value?.clearFiles();
    importFile.value = null;
    importFileList.value = [];
    return;
  }
  importFile.value = file.raw;
  importFileList.value = [file];
  importResult.value = null;
};

const handleImportFileRemove = () => {
  importFile.value = null;
  importFileList.value = [];
};

const handleImportFileExceed = (files: File[]) => {
  const nextFile = files[0] as UploadRawFile;
  if (!nextFile || !validateImportFile(nextFile)) return;
  uploadRef.value?.clearFiles();
  nextFile.uid = genFileId();
  uploadRef.value?.handleStart(nextFile);
};

const handleConfirmImport = async () => {
  if (!importFile.value) {
    ElMessage.warning('请先选择需要上传的模板文件');
    return;
  }
  importing.value = true;
  try {
    const formData = new FormData();
    formData.append('file', importFile.value);
    if (importDefaultWardId.value) {
      formData.append('defaultWardId', String(importDefaultWardId.value));
    }
    const res = (await request.post('/patients/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000
    })) as unknown as PatientImportResult;

    importResult.value = res;
    if (res.successCount > 0) {
      await fetchPatients();
    }
    if (res.totalCount === 0) {
      ElMessage.warning('未检测到有效病患数据（已自动跳过说明行与示例行）');
    } else if (res.failCount === 0) {
      ElMessage.success(`批量导入完成，成功导入 ${res.successCount} 位病患`);
    } else {
      ElMessage.warning(`导入完成：成功 ${res.successCount} 条，失败 ${res.failCount} 条，请查看下方失败明细`);
    }
  } catch (err: any) {
    // 拦截器已统一弹窗提示，这里兜底避免未捕获异常
  } finally {
    importing.value = false;
  }
};

const handleExportImportErrors = () => {
  if (!importResult.value?.errors?.length) return;
  const headers = ['Excel行号', '住院号', '病患姓名', '失败原因'];
  const rows = importResult.value.errors.map((e) => [
    e.rowNum,
    e.hospitalNo || '',
    e.patientName || '',
    e.reason || ''
  ]);
  exportToCsvExcel(`病患导入失败明细_${todayStamp()}.csv`, headers, rows);
};

// 筛选后结果变少时回到第一页，避免停在空白页
watch(filteredPatientList, () => {
  if (currentPage.value > totalPages.value) currentPage.value = 1;
});

onMounted(async () => {
  await fetchWards();
  await fetchPatients();
  // 从告警中心/看板带 patientId 进来时，直接打开该患者的 360
  const openId = Number(route.query.openId || 0);
  if (openId) {
    drawerPatientId.value = openId;
    drawerVisible.value = true;
  }
});
</script>

<style scoped>
.filter-card {
  margin-bottom: 16px;
  background-color: #ffffff;
  border-radius: 8px;
}
.filter-card :deep(.el-card__body) {
  padding: 18px 20px 16px;
}
.filter-form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 18px;
}
.filter-form :deep(.el-form-item) {
  margin-right: 0;
  margin-bottom: 0;
}
.filter-form :deep(.el-form-item__label) {
  color: #475569;
  font-weight: 500;
  padding-right: 8px;
}
.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #f1f5f9;
}
.action-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.action-group :deep(.el-button + .el-button) {
  margin-left: 0;
}
.table-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.name-link {
  color: #0ea5e9;
  font-weight: 600;
  cursor: pointer;
  border-bottom: 1px dashed transparent;
}
.name-link:hover {
  border-bottom-color: #0ea5e9;
}
.pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 4px 2px;
}
.pager-info {
  font-size: 12px;
  color: #6b7280;
}
.table {
  width: 100%;
}
.font-bold {
  font-weight: bold;
}
.text-blue {
  color: #2563eb;
}
.text-green {
  color: #059669;
}
.text-red {
  color: #f56c6c;
}
.text-yellow {
  color: #e6a23c;
}
.text-normal {
  color: #10b981;
}

.legend-badge {
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 4px;
  font-weight: 600;
}
.red-badge {
  background-color: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fde2e2;
}
.yellow-badge {
  background-color: #fdf6ec;
  color: #e6a23c;
  border: 1px solid #faecd8;
}

.io-cell {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

/* 单元格红底与黄底背景高亮 */
:deep(.cell-alert-red) {
  background-color: #fef0f0 !important;
}
:deep(.cell-alert-yellow) {
  background-color: #fdf6ec !important;
}
.form-sec-title {
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
  padding: 6px 10px;
  margin: 4px 0 12px;
  background: #f1f5f9;
  border-left: 3px solid #2563eb;
  border-radius: 4px;
}
.import-template-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.import-ward-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.import-label {
  font-size: 13px;
  color: #475569;
  white-space: nowrap;
}
.import-tips {
  margin-top: 10px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.7;
  color: #475569;
}
.import-result-box {
  margin-top: 16px;
}
.import-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.import-error-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}
</style>
