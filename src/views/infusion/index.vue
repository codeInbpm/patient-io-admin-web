<template>
  <div class="infusion-container">
    <!-- 顶部检索与控制栏 -->
    <el-card class="filter-card" shadow="never">
      <div class="filter-row">
        <div class="left-controls">
          <el-select
            v-model="currentWardId"
            placeholder="选择病区"
            filterable
            class="ward-select"
            @change="handleWardChange"
          >
            <el-option
              v-for="item in wardList"
              :key="item.id"
              :label="item.wardName"
              :value="item.id"
            />
          </el-select>

          <el-radio-group v-model="filterStatus" @change="fetchData">
            <el-radio-button label="">全部</el-radio-button>
            <el-radio-button label="INFUSING">正在滴注 ({{ activeList.length }})</el-radio-button>
            <el-radio-button label="COMPLETED">已结束</el-radio-button>
          </el-radio-group>

          <el-input
            v-model="searchQuery"
            placeholder="搜索床号 / 患者姓名"
            clearable
            style="width: 200px"
            @clear="fetchData"
            @keyup.enter="fetchData"
          />

          <el-button type="primary" :icon="Search" @click="fetchData">查询</el-button>
        </div>

        <div class="right-actions">
          <el-button type="success" :icon="Plus" @click="openAddDialog">
            登记新补液
          </el-button>
          <el-button :icon="Refresh" @click="fetchData">刷新</el-button>
        </div>
      </div>
    </el-card>

    <!-- 正在滴注监护大屏卡片区（仅在有进行中补液时显式突出） -->
    <div class="active-monitor-section" v-if="activeList.length > 0 && filterStatus !== 'COMPLETED'">
      <div class="section-title">
        <span class="pulse-dot"></span>
        <span>病区实时补液监护 ({{ activeList.length }}人正在滴注)</span>
        <span class="sub-hint">到达预计时间将自动标红警报，请及时床旁拔针</span>
      </div>

      <el-row :gutter="16">
        <el-col :xs="24" :sm="12" :md="8" :lg="6" v-for="item in activeList" :key="item.id">
          <div :class="['infusion-card', item.isTimeout ? 'is-timeout' : (item.remainingMinutes <= 15 ? 'is-warning' : '')]">
            <div class="card-header">
              <div class="bed-patient">
                <span class="bed-tag">{{ item.bedNo }}</span>
                <span class="patient-name">{{ item.patientName }}</span>
              </div>
              <el-tag :type="item.isTimeout ? 'danger' : (item.remainingMinutes <= 15 ? 'warning' : 'primary')" size="small">
                {{ item.isTimeout ? `已超时 ${Math.abs(item.remainingMinutes)}分` : `剩 ${item.remainingMinutes}分` }}
              </el-tag>
            </div>

            <div class="card-body">
              <div class="detail-row">
                <span class="label">容量/用法:</span>
                <span class="val highlight">{{ item.capacity }} ml</span>
                <span class="usage-badge">{{ item.usageType }}</span>
              </div>
              <div class="detail-row">
                <span class="label">预计拔针:</span>
                <span class="val">{{ formatTime(item.estimatedEndTime) }}</span>
              </div>
              <div class="detail-row" v-if="item.remark">
                <span class="label">备注:</span>
                <span class="val remark">{{ item.remark }}</span>
              </div>

              <!-- 进度条 -->
              <div class="progress-wrap">
                <div class="progress-info">
                  <span>滴注进度</span>
                  <span>{{ item.progressPercent }}%</span>
                </div>
                <el-progress
                  :percentage="item.progressPercent"
                  :status="item.isTimeout ? 'exception' : (item.remainingMinutes <= 15 ? 'warning' : '')"
                  :stroke-width="8"
                  :show-text="false"
                />
              </div>

              <!-- 图片缩略图预览 -->
              <div class="image-previews" v-if="item.imageUrls && item.imageUrls.length > 0">
                <el-image
                  v-for="(img, idx) in item.imageUrls"
                  :key="idx"
                  :src="img"
                  :preview-src-list="item.imageUrls"
                  fit="cover"
                  class="preview-thumb"
                  preview-teleported
                />
              </div>
            </div>

            <div class="card-footer">
              <span class="nurse-name">经办: {{ item.nurseName }}</span>
              <el-button type="danger" size="small" @click="openEndDialog(item)">
                拔针结束
              </el-button>
            </div>
          </div>
        </el-col>
      </el-row>
    </div>

    <!-- 补液明细与历史档案表格 -->
    <el-card class="table-card" shadow="never">
      <template #header>
        <div class="card-header-flex">
          <span>补液记录明细清册</span>
          <span class="table-total">共 {{ total }} 条记录</span>
        </div>
      </template>

      <el-table :data="tableData" v-loading="loading" stripe style="width: 100%">
        <el-table-column prop="bedNo" label="床号" width="90" align="center">
          <template #default="{ row }">
            <el-tag effect="plain" type="info" style="font-weight: bold;">{{ row.bedNo }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="patientName" label="患者姓名" width="120" />
        <el-table-column prop="capacity" label="计划容量" width="110" align="right">
          <template #default="{ row }">
            <span style="font-weight: bold; color: #1677ff;">{{ row.capacity }} ml</span>
          </template>
        </el-table-column>
        <el-table-column prop="actualIntakeAmount" label="实际滴入" width="110" align="right">
          <template #default="{ row }">
            <span>{{ row.actualIntakeAmount != null ? `${row.actualIntakeAmount} ml` : '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="usageType" label="用法" width="100">
          <template #default="{ row }">
            <el-tag size="small">{{ row.usageType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="startTime" label="开始时间" width="160" />
        <el-table-column prop="estimatedEndTime" label="预计拔针时间" width="160" />
        <el-table-column prop="actualEndTime" label="实际结束时间" width="160">
          <template #default="{ row }">
            <span>{{ row.actualEndTime || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.status === 'INFUSING'" type="warning" effect="dark">滴注中</el-tag>
            <el-tag v-else-if="row.status === 'COMPLETED'" type="success">已结束</el-tag>
            <el-tag v-else type="info">已中断</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="药袋照片" width="100" align="center">
          <template #default="{ row }">
            <div v-if="row.imageUrls && row.imageUrls.length > 0">
              <el-image
                :src="row.imageUrls[0]"
                :preview-src-list="row.imageUrls"
                fit="cover"
                style="width: 36px; height: 36px; border-radius: 4px;"
                preview-teleported
              />
            </div>
            <span v-else style="color: #999;">无</span>
          </template>
        </el-table-column>
        <el-table-column prop="nurseName" label="经办护士" width="110" />
        <el-table-column prop="endNurseName" label="拔针护士" width="110">
          <template #default="{ row }">
            <span>{{ row.endNurseName || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
        <el-table-column label="操作" width="110" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'INFUSING'"
              type="danger"
              size="small"
              link
              @click="openEndDialog(row)"
            >
              拔针确认
            </el-button>
            <span v-else style="color: #67c23a; font-size: 13px;">已归档</span>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="fetchData"
          @current-change="fetchData"
        />
      </div>
    </el-card>

    <!-- 登记新补液弹窗 -->
    <el-dialog v-model="addDialogVisible" title="登记新补液（打吊瓶）" width="600px" destroy-on-close>
      <el-form :model="addForm" :rules="addRules" ref="addFormRef" label-width="110px">
        <el-form-item label="在床患者" prop="patientId">
          <el-select v-model="addForm.patientId" placeholder="选择患者" style="width: 100%" filterable>
            <el-option
              v-for="p in patientList"
              :key="p.id"
              :label="`${p.bedNo} - ${p.patientName} (${p.hospitalNo})`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="补液容量(ml)" prop="capacity">
          <div class="capacity-presets">
            <el-radio-group v-model="addForm.capacity" @change="onCapacityChange">
              <el-radio-button :label="100">100ml</el-radio-button>
              <el-radio-button :label="250">250ml</el-radio-button>
              <el-radio-button :label="500">500ml</el-radio-button>
              <el-radio-button :label="1000">1000ml</el-radio-button>
            </el-radio-group>
            <el-input-number
              v-model="addForm.capacity"
              :min="10"
              :max="3000"
              :step="50"
              style="margin-left: 12px; width: 140px;"
              placeholder="自定义容量"
            />
          </div>
        </el-form-item>

        <el-form-item label="给药用法" prop="usageType">
          <el-select v-model="addForm.usageType" placeholder="选择用法" allow-create filterable style="width: 100%">
            <el-option label="ivg (静滴)" value="ivg" />
            <el-option label="ibn (静推)" value="ibn" />
            <el-option label="iv drip (静脉滴注)" value="iv drip" />
            <el-option label="维持液" value="维持液" />
          </el-select>
        </el-form-item>

        <el-form-item label="开始时间" prop="startTime">
          <el-date-picker
            v-model="addForm.startTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="开始时间"
            style="width: 100%"
            @change="autoCalcEndTime"
          />
        </el-form-item>

        <el-form-item label="预计拔针时间" prop="estimatedEndTime">
          <div style="display: flex; gap: 8px; width: 100%;">
            <el-date-picker
              v-model="addForm.estimatedEndTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="预计拔针时间"
              style="flex: 1;"
            />
            <el-button-group>
              <el-button @click="adjustEndTime(15)">+15分</el-button>
              <el-button @click="adjustEndTime(30)">+30分</el-button>
              <el-button @click="adjustEndTime(60)">+1小时</el-button>
            </el-button-group>
          </div>
        </el-form-item>

        <el-form-item label="入量同步">
          <el-checkbox v-model="addForm.syncToIntake">
            同时自动写入患者今日入量清单 (静脉补液: {{ addForm.capacity || 0 }}ml)
          </el-checkbox>
        </el-form-item>

        <el-form-item label="补液备注">
          <el-input v-model="addForm.remark" type="textarea" :rows="2" placeholder="填写药物名称或滴速要求（如：40滴/分）" />
        </el-form-item>

        <el-form-item label="药袋凭据图片">
          <el-upload
            action="/api/v1/file/upload"
            list-type="picture-card"
            :on-success="handleUploadSuccess"
            :on-remove="handleUploadRemove"
            name="file"
            :limit="3"
          >
            <el-icon><Plus /></el-icon>
          </el-upload>
          <div class="el-upload__tip">图片将安全保存至 MinIO 专属存储桶 (patient-io-record)</div>
        </el-form-item>
      </el-form>

      <template #footer>
        <span class="dialog-footer">
          <el-button @click="addDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="submitAdd">确认登记</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 拔针确认弹窗 -->
    <el-dialog v-model="endDialogVisible" title="拔针 / 补液结束确认" width="460px">
      <el-form :model="endForm" label-width="110px">
        <el-form-item label="床号患者">
          <span style="font-weight: bold;">{{ currentEndingRow?.bedNo }} - {{ currentEndingRow?.patientName }}</span>
        </el-form-item>
        <el-form-item label="原计划容量">
          <span>{{ currentEndingRow?.capacity }} ml</span>
        </el-form-item>
        <el-form-item label="实际滴入容量" required>
          <el-input-number v-model="endForm.actualIntakeAmount" :min="0" :max="3000" :step="10" />
          <span style="margin-left: 8px;">ml</span>
          <div style="color: #888; font-size: 12px; margin-top: 4px;">系统将自动校准患者当日出入平衡入量</div>
        </el-form-item>
        <el-form-item label="拔针时间" required>
          <el-date-picker
            v-model="endForm.actualEndTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="实际拔针时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="拔针情况">
          <el-radio-group v-model="endForm.status">
            <el-radio label="COMPLETED">正常滴毕</el-radio>
            <el-radio label="STOPPED">提前拔针/中断</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="endForm.remark" placeholder="如穿刺处红肿、回血提前拔针等" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="endDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="ending" @click="submitEnd">确认拔针</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Search, Plus, Refresh } from '@element-plus/icons-vue';
import request from '../../utils/request';

const currentWardId = ref<number>(36);
const wardList = ref<any[]>([]);
const patientList = ref<any[]>([]);
const filterStatus = ref<string>('');
const searchQuery = ref<string>('');

const activeList = ref<any[]>([]);
const tableData = ref<any[]>([]);
const loading = ref<boolean>(false);
const total = ref<number>(0);
const currentPage = ref<number>(1);
const pageSize = ref<number>(10);

// 新增弹窗
const addDialogVisible = ref<boolean>(false);
const submitting = ref<boolean>(false);
const addFormRef = ref();
const addForm = reactive({
  patientId: undefined as any,
  capacity: 250,
  usageType: 'ivg',
  startTime: '',
  estimatedEndTime: '',
  syncToIntake: true,
  remark: '',
  imageUrls: [] as string[]
});

const addRules = {
  patientId: [{ required: true, message: '请选择在床患者', trigger: 'change' }],
  capacity: [{ required: true, message: '请填写补液容量', trigger: 'blur' }],
  usageType: [{ required: true, message: '请选择给药用法', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  estimatedEndTime: [{ required: true, message: '请设置预计拔针时间', trigger: 'change' }]
};

// 结束弹窗
const endDialogVisible = ref<boolean>(false);
const ending = ref<boolean>(false);
const currentEndingRow = ref<any>(null);
const endForm = reactive({
  infusionId: 0,
  actualEndTime: '',
  actualIntakeAmount: 0,
  status: 'COMPLETED',
  remark: ''
});

const formatTime = (timeStr: string) => {
  if (!timeStr) return '';
  return timeStr.substring(11, 16);
};

const handleWardChange = () => {
  fetchPatients();
  fetchData();
};

const fetchWards = async () => {
  try {
    const res: any = await request.get('/wards/list');
    wardList.value = res || [];
    if (wardList.value.length > 0 && !currentWardId.value) {
      currentWardId.value = wardList.value[0].id;
    }
  } catch (e) {}
};

const fetchPatients = async () => {
  if (!currentWardId.value) return;
  try {
    const res: any = await request.get(`/patients/list?wardId=${currentWardId.value}`);
    patientList.value = (res || []).filter((p: any) => p.status === 1);
  } catch (e) {}
};

const fetchData = async () => {
  loading.value = true;
  try {
    // 1. 获取正在滴注的列表
    const activeRes: any = await request.get(`/infusion/active?wardId=${currentWardId.value}`);
    activeList.value = activeRes || [];

    // 2. 分页获取明细
    let url = `/infusion/page?wardId=${currentWardId.value}&current=${currentPage.value}&size=${pageSize.value}`;
    if (filterStatus.value) url += `&status=${filterStatus.value}`;
    if (searchQuery.value) {
      url += `&bedNo=${encodeURIComponent(searchQuery.value)}&patientName=${encodeURIComponent(searchQuery.value)}`;
    }
    const pageRes: any = await request.get(url);
    tableData.value = pageRes?.records || [];
    total.value = pageRes?.total || 0;
  } catch (e) {
  } finally {
    loading.value = false;
  }
};

const openAddDialog = () => {
  const now = new Date();
  const format = (d: Date) => {
    const pad = (n: number) => (n < 10 ? '0' + n : n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  addForm.patientId = undefined;
  addForm.capacity = 250;
  addForm.usageType = 'ivg';
  addForm.startTime = format(now);
  addForm.syncToIntake = true;
  addForm.remark = '';
  addForm.imageUrls = [];

  // 默认 250ml 预估 90 分钟
  const est = new Date(now.getTime() + 90 * 60 * 1000);
  addForm.estimatedEndTime = format(est);

  addDialogVisible.value = true;
};

const onCapacityChange = (val: any) => {
  autoCalcEndTime();
};

const autoCalcEndTime = () => {
  if (!addForm.startTime) return;
  const start = new Date(addForm.startTime.replace(/-/g, '/'));
  let minutes = 60;
  if (addForm.capacity <= 100) minutes = 45;
  else if (addForm.capacity <= 250) minutes = 90;
  else if (addForm.capacity <= 500) minutes = 150;
  else minutes = 240;

  const est = new Date(start.getTime() + minutes * 60 * 1000);
  const pad = (n: number) => (n < 10 ? '0' + n : n);
  addForm.estimatedEndTime = `${est.getFullYear()}-${pad(est.getMonth() + 1)}-${pad(est.getDate())} ${pad(est.getHours())}:${pad(est.getMinutes())}:${pad(est.getSeconds())}`;
};

const adjustEndTime = (mins: number) => {
  const base = addForm.estimatedEndTime ? new Date(addForm.estimatedEndTime.replace(/-/g, '/')) : new Date();
  const est = new Date(base.getTime() + mins * 60 * 1000);
  const pad = (n: number) => (n < 10 ? '0' + n : n);
  addForm.estimatedEndTime = `${est.getFullYear()}-${pad(est.getMonth() + 1)}-${pad(est.getDate())} ${pad(est.getHours())}:${pad(est.getMinutes())}:${pad(est.getSeconds())}`;
};

const handleUploadSuccess = (response: any) => {
  if (response.code === 200 && response.data?.fileUrl) {
    addForm.imageUrls.push(response.data.fileUrl);
    ElMessage.success('凭证图片上传成功');
  }
};

const handleUploadRemove = (file: any) => {
  const url = file.response?.data?.fileUrl;
  if (url) {
    addForm.imageUrls = addForm.imageUrls.filter(u => u !== url);
  }
};

const submitAdd = async () => {
  if (!addFormRef.value) return;
  await addFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    submitting.value = true;
    try {
      await request.post('/infusion/create', addForm);
      ElMessage.success('登记补液成功，已加入实时监护');
      addDialogVisible.value = false;
      fetchData();
    } catch (e) {
    } finally {
      submitting.value = false;
    }
  });
};

const openEndDialog = (row: any) => {
  currentEndingRow.value = row;
  endForm.infusionId = row.id;
  const now = new Date();
  const pad = (n: number) => (n < 10 ? '0' + n : n);
  endForm.actualEndTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  endForm.actualIntakeAmount = row.capacity;
  endForm.status = 'COMPLETED';
  endForm.remark = '';
  endDialogVisible.value = true;
};

const submitEnd = async () => {
  ending.value = true;
  try {
    await request.post('/infusion/end', endForm);
    ElMessage.success('拔针完成，补液已归档');
    endDialogVisible.value = false;
    fetchData();
  } catch (e) {
  } finally {
    ending.value = false;
  }
};

onMounted(async () => {
  await fetchWards();
  await fetchPatients();
  await fetchData();
});
</script>

<style scoped>
.infusion-container {
  padding: 16px;
  background-color: #f0f2f5;
  min-height: calc(100vh - 100px);
}

.filter-card {
  margin-bottom: 16px;
  background: #ffffff;
}

.filter-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.left-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.active-monitor-section {
  margin-bottom: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #1f2d3d;
  margin-bottom: 12px;
}

.pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #67c23a;
  box-shadow: 0 0 8px #67c23a;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(103, 194, 58, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(103, 194, 58, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(103, 194, 58, 0); }
}

.sub-hint {
  font-size: 13px;
  font-weight: normal;
  color: #909399;
}

.infusion-card {
  background: #ffffff;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 16px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  border-left: 5px solid #1677ff;
  transition: all 0.2s ease;
}

.infusion-card.is-warning {
  border-left-color: #e6a23c;
  background-color: #fdf6ec;
}

.infusion-card.is-timeout {
  border-left-color: #f56c6c;
  background-color: #fef0f0;
  animation: shake 2s infinite;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.bed-tag {
  font-size: 18px;
  font-weight: bold;
  color: #303133;
  margin-right: 8px;
}

.patient-name {
  font-size: 15px;
  color: #606266;
}

.card-body .detail-row {
  display: flex;
  align-items: center;
  font-size: 13px;
  margin-bottom: 6px;
  color: #606266;
}

.card-body .label {
  width: 70px;
  color: #909399;
}

.card-body .highlight {
  font-weight: bold;
  color: #1677ff;
  margin-right: 8px;
}

.usage-badge {
  background: #e6f4ff;
  color: #1677ff;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
}

.progress-wrap {
  margin: 10px 0;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #909399;
  margin-bottom: 4px;
}

.image-previews {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.preview-thumb {
  width: 44px;
  height: 44px;
  border-radius: 4px;
  border: 1px solid #dcdfe6;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #ebeef5;
}

.nurse-name {
  font-size: 12px;
  color: #909399;
}

.table-card {
  background: #ffffff;
}

.card-header-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}

.table-total {
  font-size: 13px;
  color: #909399;
  font-weight: normal;
}

.pagination-wrap {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
