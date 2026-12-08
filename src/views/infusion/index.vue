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

          <el-radio-group v-model="filterStatus" @change="applyFilters">
            <el-radio-button label="">全部</el-radio-button>
            <el-radio-button label="INFUSING">正在滴注 ({{ activeList.length }})</el-radio-button>
            <el-radio-button label="COMPLETED">已结束</el-radio-button>
          </el-radio-group>

          <el-checkbox v-model="mineOnly" label="我负责的" size="small" />
          <el-checkbox v-model="onlyUrgent" label="只看需处理" size="small" />

          <el-button
            v-if="!reminderEnabled"
            size="small"
            type="warning"
            plain
            @click="enableReminder"
          >
            开启声音提醒
          </el-button>
          <el-button v-else size="small" type="success" plain @click="disableReminder">
            声音提醒已开启
          </el-button>

          <span class="ward-hint">病区与状态作用于上方实时监护</span>
        </div>

        <div class="right-actions">
          <el-button type="success" :icon="Plus" @click="openAddDialog">
            登记新补液
          </el-button>
          <el-button v-perm="'export:record'" :icon="Download" @click="handleExportInfusions">
            导出补液记录
          </el-button>
          <el-button :icon="Refresh" @click="fetchData">刷新</el-button>
        </div>
      </div>

    </el-card>

    <!-- 正在滴注监护大屏卡片区（仅在有进行中补液时显式突出） -->
    <div class="active-monitor-section" v-if="displayActiveList.length > 0 && filterStatus !== 'COMPLETED'">
      <div class="section-head-row">
        <div class="section-title">
          <span class="pulse-dot"></span>
          <span>病区实时补液监护 ({{ displayActiveList.length }}人正在滴注)</span>
          <span class="sub-hint">按剩余时间升序，最紧急的排在最前</span>
        </div>
        <div class="urgent-pill" v-if="urgentCount > 0">
          <span class="urgent-dot"></span>
          <b>{{ urgentCount }} 组超时或即将结束</b>
          <span class="urgent-detail">{{ urgentText }}</span>
        </div>
      </div>

      <div class="monitor-grid">
        <div
          v-for="item in displayActiveList"
          :key="item.id"
          :class="['infusion-card', item.isTimeout ? 'is-timeout' : (item.remainingMinutes <= 15 ? 'is-warning' : '')]"
        >
          <div class="card-header">
            <div class="bed-patient">
              <span class="bed-tag">{{ item.bedNo }}</span>
              <span class="patient-name">{{ item.patientName }}</span>
            </div>
            <el-tag :type="item.isTimeout ? 'danger' : (item.remainingMinutes <= 15 ? 'warning' : 'primary')" size="small" effect="light" round>
              {{ item.isTimeout ? `已超时 ${formatMinsHM(item.remainingMinutes)}` : `剩 ${formatMinsHM(item.remainingMinutes)}` }}
            </el-tag>
          </div>

          <div class="card-body">
            <div class="detail-row">
              <span class="label">容量/用法:</span>
              <span class="val highlight">{{ item.capacity }} ml</span>
              <span class="usage-badge">{{ dictLabel('infusion_usage', item.usageType, item.usageType) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">预计拔针:</span>
              <span class="val">{{ formatTime(item.estimatedEndTime) }}</span>
            </div>
            <div class="detail-row" v-if="item.remark">
              <span class="label">备注:</span>
              <span class="val remark" :title="item.remark">{{ item.remark }}</span>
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
                :stroke-width="7"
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
            <!-- F13 补液巡视摘要条（异常优先高亮） -->
            <div
              class="patrol-bar"
              :class="{ 'patrol-abnormal': item.lastPatrolStatus === 'ABNORMAL', 'patrol-due': item.needPatrol && item.lastPatrolStatus !== 'ABNORMAL' }"
            >
              <span v-if="item.lastPatrolStatus === 'ABNORMAL'" class="patrol-err">
                上次巡视异常 · 已巡视 {{ item.patrolCount || 0 }} 次
              </span>
              <span v-else-if="item.needPatrol" class="patrol-warn">
                待巡视（已逾 {{ formatMinsHM(item.minutesSinceLastPatrol) }}）
              </span>
              <span v-else-if="item.patrolCount > 0">
                已巡视 {{ item.patrolCount }} 次 · {{ formatMinsHM(item.minutesSinceLastPatrol || 0) }}前正常
              </span>
              <span v-else class="patrol-muted">尚未巡视</span>
              <el-button link type="primary" size="small" @click="openPatrolHistory(item)">
                {{ item.patrolCount > 0 ? '巡视明细 ›' : '轨迹' }}
              </el-button>
            </div>
          </div>

          <div class="card-footer">
            <span class="nurse-name">经办: {{ item.nurseName }}</span>
            <div style="display: flex; gap: 6px;">
              <el-button type="primary" plain size="small" round @click="openPatrolDialog(item)">
                巡视打卡
              </el-button>
              <el-button type="danger" size="small" round @click="openEndDialog(item)">
                拔针结束
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 补液明细与历史档案表格 -->
    <el-card class="table-card" shadow="never">
      <template #header>
        <div class="card-header-flex">
          <span>补液记录明细清册</span>
          <div class="header-right">
            <span class="coverage-label">药品结构化覆盖率 {{ coverage.withDrug }}/{{ coverage.total }}</span>
            <el-progress
              :percentage="Number(coverage.coverage) || 0"
              :stroke-width="10"
              :status="coverage.coverage >= 80 ? 'success' : ''"
              style="width: 150px;"
            />
            <span class="table-total">共 {{ total }} 条记录</span>
            <TableToolbar
              :columns="infusionColumns"
              v-model:density="tableDensity"
              v-model:visible-cols="visibleCols"
              @reset="resetCols"
            />
          </div>
        </div>
      </template>

      <!-- 明细清册筛选面板：分区清晰、统一高度、条件变更自动查询 -->
      <div class="table-filter-panel">
        <!-- 第一行：三大可输入可下拉的模糊检索 + 重置 -->
        <div class="filter-search-row">
          <div class="filter-field">
            <span class="field-label">床号/姓名</span>
            <el-autocomplete
              v-model="searchQuery"
              :fetch-suggestions="queryPatientSuggestions"
              placeholder="输入或选择床号 / 患者姓名"
              clearable
              :prefix-icon="Search"
              class="field-input"
              @select="applyFiltersImmediate"
              @clear="applyFiltersImmediate"
            >
              <template #suffix v-if="!searchQuery">
                <el-icon class="dropdown-arrow"><ArrowDown /></el-icon>
              </template>
              <template #default="{ item }">
                <div class="ac-option">
                  <span class="ac-main">
                    <span class="ac-bed" v-if="item.bedNo">{{ item.bedNo }}</span>
                    <span>{{ item.patientName }}</span>
                  </span>
                  <span v-if="item.status !== 1" class="ac-sub">已出院</span>
                </div>
              </template>
            </el-autocomplete>
          </div>

          <div class="filter-field">
            <span class="field-label">药品名称</span>
            <el-autocomplete
              v-model="searchDrugName"
              :fetch-suggestions="queryDrugSuggestions"
              :debounce="250"
              placeholder="输入或选择药品名称"
              clearable
              :prefix-icon="Search"
              class="field-input"
              @select="applyFiltersImmediate"
              @clear="applyFiltersImmediate"
            >
              <template #suffix v-if="!searchDrugName">
                <el-icon class="dropdown-arrow"><ArrowDown /></el-icon>
              </template>
              <template #default="{ item }">
                <div class="ac-option">
                  <span class="ac-main">
                    <span>{{ item.genericName }}</span>
                    <el-tag v-if="item.highAlert === 1" type="danger" size="small" effect="plain" style="margin-left: 6px;">高警示</el-tag>
                  </span>
                  <span v-if="item.spec" class="ac-sub">{{ item.spec }}</span>
                </div>
              </template>
            </el-autocomplete>
          </div>

          <div class="filter-field">
            <span class="field-label">责任护士</span>
            <el-autocomplete
              v-model="searchNurseName"
              :fetch-suggestions="queryNurseSuggestions"
              placeholder="输入或选择责任护士"
              clearable
              :prefix-icon="Search"
              class="field-input"
              @select="applyFiltersImmediate"
              @clear="applyFiltersImmediate"
            >
              <template #suffix v-if="!searchNurseName">
                <el-icon class="dropdown-arrow"><ArrowDown /></el-icon>
              </template>
              <template #default="{ item }">
                <div class="ac-option">
                  <span class="ac-main">{{ item.realName }}</span>
                  <span v-if="item.jobNumber" class="ac-sub">{{ item.jobNumber }}</span>
                </div>
              </template>
            </el-autocomplete>
          </div>

          <div class="filter-actions">
            <el-button
              :icon="RefreshLeft"
              :disabled="activeFilterTags.length === 0"
              plain
              @click="resetFilters"
            >
              重置筛选<template v-if="activeFilterTags.length"> ({{ activeFilterTags.length }})</template>
            </el-button>
          </div>
        </div>

        <!-- 第二行：维度快捷胶囊筛选，一目了然、点击即查 -->
        <div class="filter-segment-row">
          <div class="segment-group">
            <span class="segment-label">时间</span>
            <div class="segment-track">
              <button
                v-for="opt in timeOptions"
                :key="opt.value"
                type="button"
                :class="['segment-item', { 'is-active': quickRange === opt.value }]"
                @click="selectQuickRange(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
            <el-date-picker
              v-if="quickRange === 'custom'"
              v-model="dateRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              class="custom-date-picker"
              @change="onDateRangeChange"
            />
          </div>

          <span class="segment-divider"></span>

          <div class="segment-group">
            <span class="segment-label">用药</span>
            <div class="segment-track">
              <button
                v-for="opt in drugTypeOptions"
                :key="opt.value"
                type="button"
                :class="['segment-item', { 'is-active': filterDrug === opt.value }]"
                @click="selectFilterDrug(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <span class="segment-divider"></span>

          <div class="segment-group">
            <span class="segment-label">用法</span>
            <div class="segment-track">
              <button
                v-for="opt in usageOptions"
                :key="opt.value"
                type="button"
                :class="['segment-item', { 'is-active': filterUsage === opt.value }]"
                @click="selectFilterUsage(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <span class="segment-divider"></span>

          <div class="segment-group">
            <span class="segment-label">入量</span>
            <div class="segment-track">
              <button
                v-for="opt in syncOptions"
                :key="opt.value"
                type="button"
                :class="['segment-item', { 'is-active': filterSync === opt.value }]"
                @click="selectFilterSync(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>

        <!-- 已生效筛选条件标签：可单独关闭某一项 -->
        <div class="active-tags-bar" v-if="activeFilterTags.length > 0">
          <span class="active-tags-title">当前筛选：</span>
          <el-tag
            v-for="tag in activeFilterTags"
            :key="tag.key"
            size="small"
            type="primary"
            effect="light"
            closable
            @close="clearSingleFilter(tag.key)"
          >
            {{ tag.label }}
          </el-tag>
          <el-button link type="primary" size="small" @click="resetFilters">清空全部</el-button>
        </div>
      </div>

      <el-table
        :data="tableData"
        :size="tableDensity"
        v-loading="loading"
        stripe
        style="width: 100%"
        empty-text="没有符合条件的补液记录，试试重置筛选"
      >
        <el-table-column prop="bedNo" label="床号" width="90" align="center" fixed="left">
          <template #default="{ row }">
            <el-tag effect="plain" type="info" style="font-weight: bold;">{{ row.bedNo }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="patientName" label="患者姓名" width="120" fixed="left" />
        <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="计划容量" width="110" align="right">
          <template #default="{ row }">
            <span style="font-weight: bold; color: #1677ff;">{{ row.capacity }} ml</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('actualIntakeAmount')" prop="actualIntakeAmount" label="实际滴入" width="110" align="right">
          <template #default="{ row }">
            <span>{{ row.actualIntakeAmount != null ? `${row.actualIntakeAmount} ml` : '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('usageType')" prop="usageType" label="用法" width="100">
          <template #default="{ row }">
            <el-tag size="small">{{ dictLabel('infusion_usage', row.usageType, row.usageType) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('drugs')" label="药品" min-width="220">
          <template #default="{ row }">
            <div v-if="row.drugs && row.drugs.length" class="drug-cells">
              <el-tag
                v-for="(d, i) in row.drugs"
                :key="i"
                :type="d.highAlert === 1 ? 'danger' : 'info'"
                size="small"
                effect="plain"
                class="drug-cell-tag"
              >
                {{ d.name }}<template v-if="d.dose"> {{ d.dose }}{{ d.unit }}</template>
              </el-tag>
            </div>
            <span v-else-if="row.remark" class="drug-fallback">{{ row.remark }}</span>
            <span v-else class="drug-empty">未记录</span>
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
        <el-table-column v-if="isColVisible('nurseName')" prop="nurseName" label="经办护士" width="110" />
        <el-table-column v-if="isColVisible('endNurseName')" prop="endNurseName" label="拔针护士" width="110">
          <template #default="{ row }">
            <span>{{ row.endNurseName || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('remark')" prop="remark" label="备注" min-width="150" show-overflow-tooltip />
        <el-table-column label="操作" width="175" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              :type="row.lastPatrolStatus === 'ABNORMAL' ? 'danger' : 'primary'"
              size="small"
              link
              @click="openPatrolHistory(row)"
            >
              巡视({{ row.patrolCount || 0 }})
              <span v-if="row.lastPatrolStatus === 'ABNORMAL'" style="margin-left: 2px; font-weight: 600;">·异常</span>
            </el-button>
            <el-button
              v-if="row.status === 'INFUSING'"
              type="danger"
              size="small"
              link
              @click="openEndDialog(row)"
            >
              拔针
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="fetchTableData"
          @current-change="fetchTableData"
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

        <el-form-item label="补液药物" required>
          <div class="drug-block">
            <div class="drug-search-row">
              <el-select
                v-model="drugPickId"
                filterable
                remote
                clearable
                reserve-keyword
                :remote-method="searchDrugs"
                :loading="drugSearching"
                placeholder="输入药名或拼音首字母，如 tbgqs"
                style="flex: 1;"
                @change="onDrugPicked"
              >
                <el-option
                  v-for="d in drugOptions"
                  :key="d.id"
                  :label="`${d.genericName}${d.spec ? ' ' + d.spec : ''}`"
                  :value="d.id"
                >
                  <span>{{ d.genericName }}</span>
                  <span class="opt-spec">{{ d.spec }}</span>
                  <el-tag v-if="d.highAlert === 1" type="danger" size="small" effect="plain" style="margin-left: 6px;">高警示</el-tag>
                </el-option>
              </el-select>
              <el-button :disabled="!addForm.patientId" :loading="copyingDrugs" @click="copyLastDrugs">
                带入上次用药
              </el-button>
            </div>

            <div class="picked-drugs" v-if="addForm.drugs.length">
              <div class="picked-row" v-for="(d, i) in addForm.drugs" :key="i">
                <span :class="['pd-name', d.highAlert === 1 ? 'is-alert' : '']">{{ d.name }}</span>
                <span class="pd-spec" v-if="d.spec">规格 {{ d.spec }}</span>
                <el-input v-model="d.dose" size="small" placeholder="用量" style="width: 100px;" />
                <span class="pd-unit">{{ d.unit }}</span>
                <el-button link type="danger" size="small" @click="removeDrug(i)">删除</el-button>
              </div>
            </div>
            <div class="drug-tip" v-else>从药品字典选药，不要再写进备注；高警示药品必须填用量</div>
          </div>
        </el-form-item>

        <!-- 一条记录 = 一袋：容量和 ml 用量是同一个数，可手填也可点选 -->
        <el-form-item label="本袋容量(ml)" prop="capacity">
          <div class="cap-chips">
            <el-input-number
              v-model="addForm.capacity"
              :min="10"
              :max="3000"
              :step="50"
              size="small"
              style="width: 130px;"
              @change="onCapacityTyped"
            />
            <span
              v-for="c in [100, 250, 500, 1000]"
              :key="c"
              :class="['cap-chip', Number(addForm.capacity) === c ? 'is-active' : '']"
              @click="setCapacity(c)"
            >{{ c }}ml</span>
            <span class="cap-hint">{{ bagCapacity ? '与药品用量同步，计入今日入量' : '没选溶媒，这袋给多少填这里' }}</span>
          </div>
        </el-form-item>

        <el-form-item label="给药用法" prop="usageType">
          <el-select
            v-model="addForm.usageType"
            placeholder="选择用法或直接输入自定义给药途径"
            allow-create
            filterable
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="o in dictOptions('infusion_usage')"
              :key="o.value"
              :label="`${o.label} (${o.value})`"
              :value="o.value"
            />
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
          <el-input v-model="addForm.remark" type="textarea" :rows="2" placeholder="只写滴速等补充说明（如：40滴/分），药品请用上面的字典选择" />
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

    <!-- F13 补液巡视打卡弹窗 -->
    <el-dialog v-model="patrolDialogVisible" title="补液巡视打卡" width="460px">
      <el-form :model="patrolForm" label-width="96px" v-if="currentPatrolItem">
        <el-form-item label="当前病患">
          <strong>{{ currentPatrolItem.bedNo }} · {{ currentPatrolItem.patientName }}</strong>
          <span style="margin-left: 8px; color: #64748b;">({{ currentPatrolItem.capacity }} ml)</span>
        </el-form-item>
        <el-form-item label="当前滴速">
          <el-input-number v-model="patrolForm.dripRate" :min="0" :max="200" :step="5" placeholder="滴/分" />
          <span style="margin-left: 8px; color: #64748b;">滴/分</span>
          <el-tag
            v-if="patrolForm.dripRate && (patrolForm.dripRate < 15 || patrolForm.dripRate > 100)"
            type="danger"
            size="small"
            style="margin-left: 8px;"
          >
            滴速异常
          </el-tag>
        </el-form-item>
        <el-form-item label="估算剩余量">
          <el-input-number v-model="patrolForm.remainingMl" :min="0" :max="2000" :step="20" placeholder="ml" />
          <span style="margin-left: 8px; color: #64748b;">ml</span>
        </el-form-item>
        <el-form-item label="巡视状态">
          <el-radio-group v-model="patrolForm.status">
            <el-radio label="NORMAL">正常通畅</el-radio>
            <el-radio label="ABNORMAL">发现异常</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="异常情况" v-if="patrolForm.status === 'ABNORMAL'">
          <el-checkbox-group v-model="patrolAbnormalTags">
            <el-checkbox label="滴速过快/过慢" />
            <el-checkbox label="穿刺点红肿/外渗" />
            <el-checkbox label="管路受压/回血" />
            <el-checkbox label="液体将尽" />
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="巡视备注">
          <el-input v-model="patrolForm.remark" type="textarea" :rows="2" placeholder="可选，记录处置措施或患者主诉" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="patrolDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="patrolSubmitting" @click="submitPatrol">确认打卡</el-button>
      </template>
    </el-dialog>

    <!-- F13 巡视轨迹抽屉 -->
    <el-drawer v-model="patrolDrawerVisible" title="补液巡视记录明细" size="440px">
      <div v-if="currentPatrolItem" class="drawer-patient-card">
        <div class="drawer-patient-top">
          <strong>{{ currentPatrolItem.bedNo }} · {{ currentPatrolItem.patientName }}</strong>
          <el-tag v-if="patrolAbnormalTotal > 0" type="danger" size="small" effect="light">
            异常 {{ patrolAbnormalTotal }} 次
          </el-tag>
        </div>
        <div class="drawer-patient-sub">
          计划容量 {{ currentPatrolItem.capacity }} ml · 开始 {{ currentPatrolItem.startTime }}
        </div>
      </div>

      <div class="drawer-filter-bar" v-if="patrolLogs.length">
        <span class="drawer-stat">共 {{ patrolLogs.length }} 次巡视</span>
        <el-radio-group v-model="patrolLogFilter" size="small">
          <el-radio-button label="ALL">全部 ({{ patrolLogs.length }})</el-radio-button>
          <el-radio-button label="ABNORMAL">仅看异常 ({{ patrolAbnormalTotal }})</el-radio-button>
        </el-radio-group>
      </div>

      <div v-loading="patrolLoading">
        <el-timeline v-if="filteredPatrolLogs.length">
          <el-timeline-item
            v-for="p in filteredPatrolLogs"
            :key="p.id"
            :type="p.status === 'ABNORMAL' ? 'danger' : 'success'"
            :timestamp="p.patrolTime"
            placement="top"
          >
            <div :class="['patrol-log-card', p.status === 'ABNORMAL' ? 'is-abn' : '']">
              <div class="patrol-log-head">
                <el-tag :type="p.status === 'ABNORMAL' ? 'danger' : 'success'" size="small" effect="light">
                  {{ p.status === 'ABNORMAL' ? '发现异常' : '正常通畅' }}
                </el-tag>
                <span class="patrol-log-nurse">{{ p.nurseName || '当班护士' }}</span>
              </div>
              <div class="patrol-log-metrics">
                <span v-if="p.dripRate != null">
                  滴速：<strong>{{ p.dripRate }}</strong> {{ p.dripUnit === 'ML_H' ? 'ml/h' : '滴/分' }}
                </span>
                <span v-if="p.remainingMl != null">剩余：<strong>{{ p.remainingMl }}</strong> ml</span>
              </div>
              <div v-if="p.abnormalReason" class="patrol-log-abn">异常项：{{ p.abnormalReason }}</div>
              <div v-if="p.remark" class="patrol-log-remark">备注：{{ p.remark }}</div>
            </div>
          </el-timeline-item>
        </el-timeline>
        <el-empty v-else :description="patrolLogFilter === 'ABNORMAL' ? '暂无异常巡视记录' : '暂无巡视打卡记录'" :image-size="72" />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { ElMessage } from 'element-plus';
import { useRoute } from 'vue-router';
import { Search, Plus, Refresh, RefreshLeft, ArrowDown, Download } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { currentUserId } from '../../utils/auth';
import { exportToCsvExcel, todayStamp } from '../../utils/export';
import {
  ensureNotificationPermission,
  notify,
  playAlarm,
  startTitleBlink,
  stopTitleBlink,
  unlockAudio
} from '../../utils/reminder';
import { useDict } from '../../utils/dict';
import { useWardStore } from '../../store/ward';
import { useTablePrefs, type TableColumnDef } from '../../utils/tablePrefs';
import TableToolbar from '../../components/TableToolbar.vue';

const infusionColumns: TableColumnDef[] = [
  { key: 'capacity', label: '计划容量' },
  { key: 'actualIntakeAmount', label: '实际滴入' },
  { key: 'usageType', label: '用法' },
  { key: 'drugs', label: '药品' },
  { key: 'nurseName', label: '经办护士' },
  { key: 'endNurseName', label: '拔针护士' },
  { key: 'remark', label: '备注' }
];
const { density: tableDensity, visibleCols, isColVisible, resetCols } = useTablePrefs('infusion_list', infusionColumns);

const { options: dictOptions, label: dictLabel } = useDict('infusion_usage');
const route = useRoute();
const wardStore = useWardStore();

const currentWardId = ref<number>(0);
const wardList = ref<any[]>([]);
const patientList = ref<any[]>([]);
const allPatientList = ref<any[]>([]);
const nurseOptionList = ref<any[]>([]);
const commonDrugList = ref<any[]>([]);
const filterStatus = ref<string>('');
const searchQuery = ref<string>('');
const searchDrugName = ref<string>('');
const searchNurseName = ref<string>('');

// 明细清册的筛选条件
const quickRange = ref<string>('all');
const dateRange = ref<any[]>([]);
const filterDrug = ref<string>('all');
const filterUsage = ref<string>('');
const filterSync = ref<string>('');

const timeOptions = [
  { label: '全部', value: 'all' },
  { label: '今天', value: 'today' },
  { label: '昨天', value: 'yesterday' },
  { label: '近7天', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '自定义', value: 'custom' }
];

const drugTypeOptions = [
  { label: '全部', value: 'all' },
  { label: '有结构化', value: 'yes' },
  { label: '仅备注', value: 'no' }
];

const usageOptions = computed(() => [
  { label: '全部', value: '' },
  ...dictOptions('infusion_usage').map((o: any) => ({ label: o.label, value: o.value }))
]);

const syncOptions = [
  { label: '全部', value: '' },
  { label: '已计入', value: 'yes' },
  { label: '未计入', value: 'no' }
];

const activeList = ref<any[]>([]);

/* ---------------- 补液强提醒 ---------------- */
const mineOnly = ref(false);
const onlyUrgent = ref(false);
const reminderEnabled = ref(localStorage.getItem('infusion_reminder') === '1');

const isUrgent = (item: any) => !!item.isTimeout || Number(item.remainingMinutes) <= 15;

const urgentCount = computed(() => activeList.value.filter(isUrgent).length);
const urgentText = computed(() =>
  activeList.value
    .filter(isUrgent)
    .slice(0, 3)
    .map((i) => `${i.bedNo}床${i.isTimeout ? '已超时' + Math.abs(i.remainingMinutes) + '分' : '剩' + i.remainingMinutes + '分'}`)
    .join('、')
);

const displayActiveList = computed(() => {
  let list = [...activeList.value];
  if (mineOnly.value) {
    const uid = currentUserId();
    list = list.filter((i) => Number(i.nurseId) === uid);
  }
  if (onlyUrgent.value) {
    list = list.filter(isUrgent);
  }
  return list.sort((a, b) => Number(a.remainingMinutes ?? 9999) - Number(b.remainingMinutes ?? 9999));
});

// 同一组补液 3 分钟内不重复响铃，避免每次刷新都响
const lastAlarmed = new Map<number, number>();
watch(
  activeList,
  (list) => {
    if (!reminderEnabled.value) return;
    const urgent = (list || []).filter(isUrgent);
    if (urgent.length === 0) {
      stopTitleBlink();
      return;
    }
    const now = Date.now();
    const fresh = urgent.filter((i) => now - (lastAlarmed.get(i.id) || 0) > 3 * 60 * 1000);
    if (fresh.length === 0) return;
    fresh.forEach((i) => lastAlarmed.set(i.id, now));

    playAlarm(urgent.some((i) => i.isTimeout) ? 3 : 2);
    const text = urgent.map((i) => `${i.bedNo}床${i.isTimeout ? '补液已超时' : '剩余' + i.remainingMinutes + '分'}`).join('；');
    startTitleBlink(`【补液提醒】${text.slice(0, 18)}`);
    notify('补液提醒', text, 'infusion-urgent');
  },
  { deep: true }
);

const enableReminder = async () => {
  unlockAudio();
  await ensureNotificationPermission();
  reminderEnabled.value = true;
  localStorage.setItem('infusion_reminder', '1');
  playAlarm(1);
  ElMessage.success('提醒已开启：超时或剩余 15 分钟内会响铃并闪烁标题');
};

const disableReminder = () => {
  reminderEnabled.value = false;
  localStorage.setItem('infusion_reminder', '0');
  stopTitleBlink();
};

let autoRefreshTimer: number | undefined;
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
  drugs: [] as any[],
  imageUrls: [] as string[]
});

// 药品字典搜索：后台和小程序写同一个 drug_json 字段
const drugOptions = ref<any[]>([]);
const drugPickId = ref<any>(undefined);
const drugSearching = ref<boolean>(false);
const copyingDrugs = ref<boolean>(false);

// 药品结构化覆盖率，唯一观测指标
const coverage = reactive({ total: 0, withDrug: 0, coverage: 0 });

// 本袋容量 = 药品用量里的 ml 数（多药取最大）。一条记录一袋，添加药不影响容量。
const isMlUnit = (d: any) => {
  const unit = String(d.unit || '').toLowerCase();
  if (unit === 'ml' || unit === '毫升') return true;
  return !unit && /ml|毫升/i.test(String(d.spec || ''));
};

// 溶媒：包装规格 > 20ml（10ml 氯化钾这类算添加药，不决定容量）
const ADDITIVE_SPEC_ML = 20;

const specMl = (spec?: string): number => {
  const m = String(spec || '').match(/(\d+(?:\.\d+)?)\s*(毫升|ml|mL|ML|L)/);
  if (!m) return 0;
  const v = parseFloat(m[1]);
  if (!v) return 0;
  return m[2].toLowerCase() === 'l' ? v * 1000 : v;
};

const isSolvent = (d: any) => specMl(d.spec) > ADDITIVE_SPEC_ML;

// 这一味药实际给了多少 ml：单位 ml 直接取用量，袋/瓶/支则 用量 × 包装容量
const drugVolume = (d: any): number => {
  const dose = Number(String(d.dose || '').replace(/[^\d.]/g, ''));
  if (!dose) return 0;
  if (isMlUnit(d)) return dose;
  const pack = specMl(d.spec);
  return pack ? dose * pack : 0;
};

const bagCapacity = computed(() => {
  let max = 0;
  addForm.drugs.forEach((d: any) => {
    if (!isSolvent(d)) return;
    const v = drugVolume(d);
    if (v > max) max = v;
  });
  return max;
});

watch(bagCapacity, (v) => {
  if (v > 0) addForm.capacity = v;
});

// 手填或点选都走这里：容量写回 capacity，同时回写到 ml 那味药的用量
const setCapacity = (v: number) => {
  const n = Number(v) || 0;
  addForm.capacity = n;
  const solvents = addForm.drugs.filter((d: any) => isSolvent(d));
  const target = solvents.sort((a: any, b: any) => drugVolume(b) - drugVolume(a))[0];
  // 只有用量本身就是 ml 的药才回写，按袋/支计量的不换算
  if (target && isMlUnit(target)) target.dose = String(n);
  autoCalcEndTime();
};

const onCapacityTyped = () => {
  setCapacity(addForm.capacity);
};

const addRules = {
  patientId: [{ required: true, message: '请选择在床患者', trigger: 'change' }],
  capacity: [{ required: true, message: '请填写补液容量', trigger: 'change' }],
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
  fetchNurseOptions();
  fetchData();
};

const formatDate = (d: Date) => {
  const pad = (n: number) => (n < 10 ? '0' + n : n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// 换筛选条件一律回到第一页，否则会停在空页上
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let tableFetchSeq = 0;
let suppressInputWatch = false;

const clearSearchTimer = () => {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
};

const applyFilters = () => {
  currentPage.value = 1;
  fetchTableData();
};

const applyFiltersImmediate = () => {
  clearSearchTimer();
  applyFilters();
};

const scheduleFilterSearch = () => {
  clearSearchTimer();
  searchTimer = setTimeout(() => {
    searchTimer = null;
    applyFilters();
  }, 300);
};

// 床号/姓名、药品名称、责任护士输入变更自动防抖查询
watch([searchQuery, searchDrugName, searchNurseName], () => {
  if (suppressInputWatch) return;
  scheduleFilterSearch();
});

const selectQuickRange = (val: string) => {
  if (quickRange.value === val && val !== 'custom') return;
  quickRange.value = val;
  applyQuickRange();
};

const selectFilterDrug = (val: string) => {
  if (filterDrug.value === val) return;
  filterDrug.value = val;
  applyFiltersImmediate();
};

const selectFilterUsage = (val: string) => {
  if (filterUsage.value === val) return;
  filterUsage.value = val;
  applyFiltersImmediate();
};

const selectFilterSync = (val: string) => {
  if (filterSync.value === val) return;
  filterSync.value = val;
  applyFiltersImmediate();
};

const applyQuickRange = () => {
  const now = new Date();
  if (quickRange.value === 'custom') {
    // 切到自定义先不查，等用户选完日期再触发，避免闪一次全量数据
    if (!dateRange.value || !dateRange.value[0]) return;
    applyFiltersImmediate();
    return;
  }
  if (quickRange.value === 'all') {
    dateRange.value = [];
  } else if (quickRange.value === 'today') {
    const t = formatDate(now);
    dateRange.value = [t, t];
  } else if (quickRange.value === 'yesterday') {
    const y = formatDate(new Date(now.getTime() - 24 * 3600 * 1000));
    dateRange.value = [y, y];
  } else if (quickRange.value === 'week') {
    dateRange.value = [formatDate(new Date(now.getTime() - 6 * 24 * 3600 * 1000)), formatDate(now)];
  } else if (quickRange.value === 'month') {
    dateRange.value = [formatDate(new Date(now.getFullYear(), now.getMonth(), 1)), formatDate(now)];
  }
  applyFiltersImmediate();
};

const onDateRangeChange = (val: any) => {
  if (!val || !val[0]) {
    quickRange.value = 'all';
    dateRange.value = [];
  } else {
    quickRange.value = 'custom';
  }
  applyFiltersImmediate();
};

// 当前生效的筛选条件标签（每项可单独移除）
const activeFilterTags = computed(() => {
  const tags: Array<{ key: string; label: string }> = [];
  if (searchQuery.value.trim()) {
    tags.push({ key: 'keyword', label: `床号/姓名：${searchQuery.value.trim()}` });
  }
  if (searchDrugName.value.trim()) {
    tags.push({ key: 'drugName', label: `药品名称：${searchDrugName.value.trim()}` });
  }
  if (searchNurseName.value.trim()) {
    tags.push({ key: 'nurseName', label: `责任护士：${searchNurseName.value.trim()}` });
  }
  const timeMap: Record<string, string> = {
    today: '今天', yesterday: '昨天', week: '近7天', month: '本月', custom: '自定义'
  };
  if (quickRange.value !== 'all' && timeMap[quickRange.value]) {
    let t = timeMap[quickRange.value];
    if (quickRange.value === 'custom' && dateRange.value && dateRange.value[0]) {
      t = `${dateRange.value[0]} ~ ${dateRange.value[1]}`;
    }
    if (quickRange.value !== 'custom' || (dateRange.value && dateRange.value[0])) {
      tags.push({ key: 'time', label: `时间：${t}` });
    }
  }
  if (filterDrug.value !== 'all') {
    tags.push({ key: 'drugType', label: `用药：${filterDrug.value === 'yes' ? '有结构化' : '仅备注'}` });
  }
  if (filterUsage.value) {
    tags.push({ key: 'usage', label: `用法：${dictLabel('infusion_usage', filterUsage.value, filterUsage.value)}` });
  }
  if (filterSync.value) {
    tags.push({ key: 'sync', label: `入量：${filterSync.value === 'yes' ? '已计入' : '未计入'}` });
  }
  return tags;
});

const clearSingleFilter = (key: string) => {
  suppressInputWatch = true;
  if (key === 'keyword') searchQuery.value = '';
  else if (key === 'drugName') searchDrugName.value = '';
  else if (key === 'nurseName') searchNurseName.value = '';
  else if (key === 'time') {
    quickRange.value = 'all';
    dateRange.value = [];
  } else if (key === 'drugType') filterDrug.value = 'all';
  else if (key === 'usage') filterUsage.value = '';
  else if (key === 'sync') filterSync.value = '';
  Promise.resolve().then(() => {
    suppressInputWatch = false;
  });
  applyFiltersImmediate();
};

const resetFilters = () => {
  suppressInputWatch = true;
  searchQuery.value = '';
  searchDrugName.value = '';
  searchNurseName.value = '';
  quickRange.value = 'all';
  dateRange.value = [];
  filterDrug.value = 'all';
  filterUsage.value = '';
  filterSync.value = '';
  Promise.resolve().then(() => {
    suppressInputWatch = false;
  });
  applyFiltersImmediate();
};

/* ---------------- F13 补液巡视打卡与轨迹 ---------------- */
const patrolDialogVisible = ref(false);
const patrolDrawerVisible = ref(false);
const patrolSubmitting = ref(false);
const patrolLoading = ref(false);
const currentPatrolItem = ref<any>(null);
const patrolLogs = ref<any[]>([]);
const patrolAbnormalTags = ref<string[]>([]);
const patrolForm = reactive({
  dripRate: 40 as number | undefined,
  remainingMl: undefined as number | undefined,
  status: 'NORMAL',
  remark: ''
});

const openPatrolDialog = (item: any) => {
  currentPatrolItem.value = item;
  patrolForm.dripRate = 40;
  patrolForm.remainingMl = undefined;
  patrolForm.status = 'NORMAL';
  patrolForm.remark = '';
  patrolAbnormalTags.value = [];
  patrolDialogVisible.value = true;
};

const submitPatrol = async () => {
  if (!currentPatrolItem.value) return;
  patrolSubmitting.value = true;
  try {
    await request.post(`/infusion/${currentPatrolItem.value.id}/patrol`, {
      dripRate: patrolForm.dripRate,
      remainingMl: patrolForm.remainingMl,
      status: patrolForm.status,
      abnormalReason: patrolForm.status === 'ABNORMAL' ? patrolAbnormalTags.value.join('、') : '',
      remark: patrolForm.remark
    });
    ElMessage.success('补液巡视打卡成功');
    patrolDialogVisible.value = false;
    await fetchData();
  } catch {
    // 拦截器已提示
  } finally {
    patrolSubmitting.value = false;
  }
};

const patrolLogFilter = ref<'ALL' | 'ABNORMAL'>('ALL');
const patrolAbnormalTotal = computed(() => patrolLogs.value.filter(p => p.status === 'ABNORMAL').length);
const filteredPatrolLogs = computed(() => {
  if (patrolLogFilter.value === 'ABNORMAL') {
    return patrolLogs.value.filter(p => p.status === 'ABNORMAL');
  }
  return patrolLogs.value;
});

const formatMinsHM = (mins: any) => {
  const abs = Math.abs(Math.round(Number(mins || 0)));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return h > 0 ? `${h}小时${m}分` : `${m}分`;
};

const openPatrolHistory = async (item: any) => {
  currentPatrolItem.value = item;
  patrolLogFilter.value = 'ALL';
  patrolDrawerVisible.value = true;
  patrolLoading.value = true;
  try {
    const res: any = await request.get(`/infusion/${item.id}/patrols`);
    patrolLogs.value = Array.isArray(res) ? res : [];
  } catch {
    patrolLogs.value = [];
  } finally {
    patrolLoading.value = false;
  }
};

const handleExportInfusions = () => {
  const list = tableData.value.length > 0 ? tableData.value : displayActiveList.value;
  if (!list.length) {
    ElMessage.warning('当前没有可导出的补液记录');
    return;
  }
  const statusMap: Record<string, string> = {
    INFUSING: '滴注中',
    COMPLETED: '已结束',
    INTERRUPTED: '已中断'
  };
  const headers = [
    '床号',
    '患者姓名',
    '计划容量(ml)',
    '实际滴入(ml)',
    '用法',
    '药品/液体',
    '开始时间',
    '预计拔针时间',
    '实际结束时间',
    '状态',
    '经办护士',
    '拔针护士',
    '备注'
  ];
  const rows = list.map((r: any) => {
    const drugText =
      Array.isArray(r.drugs) && r.drugs.length
        ? r.drugs.map((d: any) => `${d.name}${d.dose ? ` ${d.dose}${d.unit || ''}` : ''}`).join(' + ')
        : r.remark || '';
    return [
      r.bedNo || '',
      r.patientName || '',
      r.capacity ?? '',
      r.actualIntakeAmount ?? '',
      dictLabel('infusion_usage', r.usageType, r.usageType || ''),
      drugText,
      r.startTime || '',
      r.estimatedEndTime || '',
      r.actualEndTime || '',
      statusMap[r.status] || r.status || '',
      r.nurseName || '',
      r.endNurseName || '',
      r.remark || ''
    ];
  });
  const wardName =
    wardList.value.find((w: any) => w.id === currentWardId.value)?.wardName || '当前病区';
  exportToCsvExcel(`补液记录_${wardName}_${todayStamp()}.csv`, headers, rows);
  ElMessage.success(`已导出 ${rows.length} 条补液记录`);
};

const fetchWards = async () => {
  try {
    wardList.value = await wardStore.loadWards();
    const qWard = Number(route.query.wardId || 0);
    if (qWard && wardList.value.some((w: any) => w.id === qWard)) {
      currentWardId.value = qWard;
      wardStore.setWard(qWard);
    } else if (wardList.value.length > 0) {
      currentWardId.value = wardStore.effectiveWardId || wardList.value[0].id;
    }
  } catch (e) {}
};

watch(
  () => wardStore.selectedWardId,
  async (newId) => {
    const next = newId || wardStore.effectiveWardId;
    if (next && next !== currentWardId.value && wardList.value.some((w: any) => w.id === next)) {
      currentWardId.value = next;
      await Promise.all([fetchPatients(), fetchNurseOptions()]);
      await fetchData();
    }
  }
);

watch(currentWardId, (wid) => {
  if (wid && wid !== wardStore.selectedWardId) {
    wardStore.setWard(wid);
  }
});

const fetchPatients = async () => {
  if (!currentWardId.value) return;
  try {
    const res: any = await request.get(`/patients/list?wardId=${currentWardId.value}`);
    const list = res || [];
    // 在床患者排在前面，同时保留历史患者供明细清册筛选下拉
    allPatientList.value = [...list].sort((a: any, b: any) => (b.status === 1 ? 1 : 0) - (a.status === 1 ? 1 : 0));
    patientList.value = list.filter((p: any) => p.status === 1);
  } catch (e) {}
};

const fetchNurseOptions = async () => {
  try {
    const url = currentWardId.value ? `/nurses/options?wardId=${currentWardId.value}` : '/nurses/options';
    const res: any = await request.get(url);
    nurseOptionList.value = res || [];
  } catch (e) {
    nurseOptionList.value = [];
  }
};

// 床号/姓名下拉联想：支持直接点选或任意输入模糊查
const queryPatientSuggestions = (queryString: string, cb: (results: any[]) => void) => {
  const kw = (queryString || '').trim().toLowerCase();
  const list = allPatientList.value
    .filter((p: any) => {
      if (!kw) return true;
      return (
        String(p.bedNo || '').toLowerCase().includes(kw) ||
        String(p.patientName || '').toLowerCase().includes(kw)
      );
    })
    .slice(0, 20)
    .map((p: any) => ({
      ...p,
      value: p.patientName || p.bedNo || ''
    }));
  cb(list);
};

// 药品名称下拉联想：空输入展示常用药，有输入实时按药名/拼音检索字典
const queryDrugSuggestions = async (queryString: string, cb: (results: any[]) => void) => {
  const kw = (queryString || '').trim();
  try {
    if (!kw && commonDrugList.value.length > 0) {
      cb(commonDrugList.value);
      return;
    }
    const res: any = await request.get('/dict/drugs/search', {
      params: { kw, limit: 20 }
    });
    const list = (res || []).map((d: any) => ({
      ...d,
      value: d.genericName
    }));
    if (!kw) commonDrugList.value = list;
    cb(list);
  } catch (e) {
    cb([]);
  }
};

// 责任护士下拉联想：支持按姓名/工号过滤或直接点选
const queryNurseSuggestions = (queryString: string, cb: (results: any[]) => void) => {
  const kw = (queryString || '').trim().toLowerCase();
  const list = nurseOptionList.value
    .filter((n: any) => {
      if (!kw) return true;
      return (
        String(n.realName || '').toLowerCase().includes(kw) ||
        String(n.jobNumber || '').toLowerCase().includes(kw)
      );
    })
    .slice(0, 20)
    .map((n: any) => ({
      ...n,
      value: n.realName
    }));
  cb(list);
};

const fetchTableData = async () => {
  const seq = ++tableFetchSeq;
  loading.value = true;
  try {
    let url = `/infusion/page?wardId=${currentWardId.value}&current=${currentPage.value}&size=${pageSize.value}`;
    if (filterStatus.value) url += `&status=${filterStatus.value}`;
    if (searchQuery.value.trim()) {
      // keyword 在后端是 (床号 LIKE ? OR 姓名 LIKE ?)，不能拆成两个 AND 参数
      url += `&keyword=${encodeURIComponent(searchQuery.value.trim())}`;
    }
    if (searchDrugName.value.trim()) {
      url += `&drugName=${encodeURIComponent(searchDrugName.value.trim())}`;
    }
    if (searchNurseName.value.trim()) {
      url += `&nurseName=${encodeURIComponent(searchNurseName.value.trim())}`;
    }
    // 时间条件跟着选项走：选「全部」时不带日期，避免残留的 dateRange 偷偷生效
    if (quickRange.value !== 'all' && dateRange.value && dateRange.value[0]) {
      url += `&startDate=${dateRange.value[0]}&endDate=${dateRange.value[1]}`;
    }
    if (filterUsage.value) url += `&usageType=${encodeURIComponent(filterUsage.value)}`;
    if (filterDrug.value !== 'all') url += `&hasDrug=${filterDrug.value === 'yes'}`;
    if (filterSync.value) url += `&syncedIntake=${filterSync.value === 'yes'}`;
    const pageRes: any = await request.get(url);
    if (seq !== tableFetchSeq) return;
    tableData.value = pageRes?.records || [];
    total.value = pageRes?.total || 0;
  } catch (e) {
  } finally {
    if (seq === tableFetchSeq) {
      loading.value = false;
    }
  }
};

const fetchData = async () => {
  try {
    // 1. 获取正在滴注的列表
    const activeRes: any = await request.get(`/infusion/active?wardId=${currentWardId.value}`);
    activeList.value = activeRes || [];
  } catch (e) {}
  await fetchTableData();
  fetchCoverage();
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
  addForm.drugs = [];
  addForm.imageUrls = [];
  drugPickId.value = undefined;
  drugOptions.value = [];

  // 默认 250ml 预估 90 分钟
  const est = new Date(now.getTime() + 90 * 60 * 1000);
  addForm.estimatedEndTime = format(est);

  addDialogVisible.value = true;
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

const searchDrugs = async (kw: string) => {
  if (!kw) {
    drugOptions.value = [];
    return;
  }
  drugSearching.value = true;
  try {
    const res: any = await request.get('/dict/drugs/search', {
      params: { kw, limit: 10, route: addForm.usageType }
    });
    drugOptions.value = res || [];
  } catch (e) {
    drugOptions.value = [];
  } finally {
    drugSearching.value = false;
  }
};

const onDrugPicked = (id: any) => {
  if (!id) return;
  const item = drugOptions.value.find((d: any) => d.id === id);
  drugPickId.value = undefined;
  if (!item) return;
  if (addForm.drugs.some((d: any) => d.id === item.id)) {
    ElMessage.warning('该药品已添加');
    return;
  }
  if (addForm.drugs.length >= 5) {
    ElMessage.warning('最多添加 5 种药品');
    return;
  }
  addForm.drugs.push({
    id: item.id,
    name: item.genericName,
    spec: item.spec || '',
    dose: item.defaultDose ? String(item.defaultDose) : '',
    unit: item.unit || '',
    route: item.route || addForm.usageType || '',
    highAlert: item.highAlert || 0,
    manual: false
  });
  if (item.highAlert === 1) {
    ElMessage.warning(`「${item.genericName}」为高警示药品，请核对用量`);
  }
};

const removeDrug = (i: number) => {
  addForm.drugs.splice(i, 1);
};

// 带入该患者上一条有结构化用药的记录：一周 200 条，靠这个把每次多花的 20 秒省回来
const copyLastDrugs = async () => {
  if (!addForm.patientId) return;
  copyingDrugs.value = true;
  try {
    const list: any = await request.get('/infusion/patient/history', {
      params: { patientId: addForm.patientId }
    });
    const last = (list || []).find((r: any) => Array.isArray(r.drugs) && r.drugs.length);
    if (!last) {
      ElMessage.info('该患者还没有用过字典药品的记录');
      return;
    }
    addForm.drugs = last.drugs.map((d: any) => ({ ...d }));
    ElMessage.success(`已带入 ${(last.startTime || '').substring(0, 16)} 的用药`);
  } catch (e) {
  } finally {
    copyingDrugs.value = false;
  }
};

const fetchCoverage = async () => {
  try {
    const res: any = await request.get('/infusion/drug-coverage');
    if (res) {
      coverage.total = res.total || 0;
      coverage.withDrug = res.withDrug || 0;
      coverage.coverage = Number(res.coverage) || 0;
    }
  } catch (e) {}
};

const submitAdd = async () => {
  if (!addFormRef.value) return;
  if (!addForm.drugs.length) {
    ElMessage.error('请从药品字典选择补液药物');
    return;
  }
  const missingDose = addForm.drugs.find((d: any) => d.highAlert === 1 && !String(d.dose || '').trim());
  if (missingDose) {
    ElMessage.error(`高警示药品「${missingDose.name}」必须填写用量`);
    return;
  }
  await addFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    submitting.value = true;
    try {
      await request.post('/infusion/create', {
        ...addForm,
        capacity: bagCapacity.value || addForm.capacity
      });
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
  // 从告警中心/患者 360 带病区进来时，直接定位到该病区
  const qWard = Number(route.query.wardId || 0);
  if (qWard) currentWardId.value = qWard;
  await Promise.all([fetchPatients(), fetchNurseOptions()]);
  await fetchData();

  // 每分钟刷新一次实时监护，超时/临近的补液才能被及时提醒
  autoRefreshTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      fetchData();
    }
  }, 60000);
});

onBeforeUnmount(() => {
  clearSearchTimer();
  if (autoRefreshTimer) window.clearInterval(autoRefreshTimer);
  stopTitleBlink();
});
</script>

<style scoped>
.patrol-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  padding: 5px 8px;
  border-radius: 6px;
  background: #f8fafc;
  font-size: 12px;
  color: #475569;
}
.patrol-bar.patrol-due {
  background: #fff7ed;
  border: 1px solid #fed7aa;
}
.patrol-bar.patrol-abnormal {
  background: #fff1f2;
  border: 1px solid #fecdd3;
}
.patrol-err {
  color: #cf1322;
  font-weight: 600;
}
.patrol-warn {
  color: #c2410c;
  font-weight: 600;
}
.patrol-muted {
  color: #94a3b8;
}
.drawer-patient-card {
  margin-bottom: 12px;
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}
.drawer-patient-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  color: #1e293b;
}
.drawer-patient-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 4px;
}
.drawer-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.drawer-stat {
  font-size: 12px;
  color: #64748b;
}
.patrol-log-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
}
.patrol-log-card.is-abn {
  background: #fff9f9;
  border-color: #fecdd3;
  border-left: 4px solid #ef4444;
}
.patrol-log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.patrol-log-nurse {
  color: #334155;
  font-weight: 600;
}
.patrol-log-metrics {
  display: flex;
  gap: 12px;
  color: #475569;
}
.patrol-log-abn {
  margin-top: 4px;
  color: #dc2626;
}
.patrol-log-remark {
  margin-top: 4px;
  color: #64748b;
}
.urgent-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #9f1239;
  border-radius: 6px;
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 13px;
}
.urgent-banner b {
  font-weight: 600;
}
.urgent-banner span:last-child {
  color: #be123c;
  font-size: 12px;
}
.urgent-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #e11d48;
  animation: urgent-pulse 1.2s infinite;
}
@keyframes urgent-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(1.5); }
}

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

.ward-select {
  width: 200px;
  flex: 0 0 200px;
}

.left-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.active-monitor-section {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 16px;
}

.section-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}

.urgent-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #9f1239;
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 12px;
}

.urgent-detail {
  color: #be123c;
}

.monitor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 320px));
  gap: 14px;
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
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  border-left: 4px solid #1677ff;
  transition: all 0.2s ease;
}

.infusion-card:hover {
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.08);
}

.infusion-card.is-warning {
  border-left-color: #e6a23c;
  background-color: #fffcf5;
}

.infusion-card.is-timeout {
  border-color: #fecdd3;
  border-left: 4px solid #ef4444;
  background-color: #fff9f9;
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

.ward-hint {
  font-size: 12px;
  color: #a8abb2;
}

/* 明细清册筛选面板：两层结构化布局，统一高度、分段胶囊直选 */
.table-filter-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
  padding: 14px 16px;
  background: #f8fafc;
  border: 1px solid #e6ebf2;
  border-radius: 10px;
}

.filter-search-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 18px;
}

.filter-field {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 285px;
  min-width: 230px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: #4e5969;
  white-space: nowrap;
  flex-shrink: 0;
}

.field-input {
  flex: 1;
}

.field-input :deep(.el-input) {
  width: 100%;
}

.dropdown-arrow {
  color: #a8abb2;
  font-size: 12px;
}

.ac-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}

.ac-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #303133;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ac-bed {
  display: inline-block;
  padding: 0 5px;
  border-radius: 4px;
  background: #ecf5ff;
  color: #1677ff;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
}

.ac-sub {
  font-size: 12px;
  color: #909399;
  flex-shrink: 0;
}

.filter-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
}

.filter-segment-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding-top: 10px;
  border-top: 1px dashed #e5e9f0;
}

.segment-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.segment-label {
  font-size: 13px;
  font-weight: 500;
  color: #4e5969;
  white-space: nowrap;
}

.segment-track {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  background: #edf1f7;
  border-radius: 7px;
  gap: 2px;
}

.segment-item {
  border: none;
  background: transparent;
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 12px;
  line-height: 20px;
  color: #606266;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.segment-item:hover {
  color: #1677ff;
}

.segment-item.is-active {
  background: #ffffff;
  color: #1677ff;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.segment-divider {
  width: 1px;
  height: 16px;
  background: #dce3ec;
}

.custom-date-picker {
  width: 240px !important;
}

.active-tags-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e5e9f0;
}

.active-tags-title {
  font-size: 12px;
  color: #86909c;
}

.pagination-wrap {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.drug-block {
  width: 100%;
}

.drug-search-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.picked-drugs {
  margin-top: 8px;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  padding: 8px 10px;
  background: #fafafa;
}

.picked-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.pd-name {
  font-size: 13px;
  color: #303133;
  font-weight: 500;
}

.pd-name.is-alert {
  color: #cf1322;
}

.pd-spec {
  font-size: 12px;
  color: #909399;
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pd-unit {
  font-size: 12px;
  color: #909399;
  width: 32px;
}

.drug-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 6px;
}

.cap-chips {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cap-chip {
  display: inline-block;
  padding: 4px 12px;
  border: 1px solid #dcdfe6;
  border-radius: 14px;
  font-size: 13px;
  color: #606266;
  cursor: pointer;
  user-select: none;
  line-height: 20px;
}

.cap-chip:hover {
  border-color: #409eff;
  color: #409eff;
}

.cap-hint {
  font-size: 12px;
  color: #909399;
  margin-left: 4px;
}

.cap-chip.is-active {
  border-color: #409eff;
  background: #ecf5ff;
  color: #409eff;
  font-weight: 500;
}

.opt-spec {
  font-size: 12px;
  color: #909399;
  margin-left: 8px;
}

.drug-cells {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.drug-cell-tag {
  margin: 0;
}

.drug-fallback {
  font-size: 12px;
  color: #909399;
}

.drug-empty {
  font-size: 12px;
  color: #c0c4cc;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: normal;
}

.coverage-label {
  font-size: 12px;
  color: #909399;
}
</style>
