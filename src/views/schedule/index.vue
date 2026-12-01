<template>
  <div class="sched-page">
    <!-- 顶部控制栏 -->
    <div class="sched-header">
      <div class="header-left">
        <div class="title-row">
          <h2>护士排班表</h2>
          <el-tag type="primary" effect="plain" size="small">
            {{ weekStart }} ~ {{ weekEnd }}
          </el-tag>
        </div>
        <div class="toolbar">
          <el-select
            v-model="selectedWardId"
            placeholder="选择病区"
            filterable
            style="width: 220px"
            @change="loadWeek"
          >
            <el-option v-for="w in wardList" :key="w.id" :label="w.wardName" :value="w.id" />
          </el-select>

          <el-button-group>
            <el-button @click="shiftWeek(-7)">上一周</el-button>
            <el-button @click="goThisWeek">本周</el-button>
            <el-button @click="shiftWeek(7)">下一周</el-button>
          </el-button-group>

          <el-date-picker
            v-model="weekPickerDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="跳转日期"
            style="width: 140px"
            @change="onPickDate"
          />
        </div>
      </div>

      <div class="header-actions">
        <el-button v-perm="'assignment:manage'" type="primary" @click="openSwapDialog">
          换班 / 顶班
        </el-button>
        <el-dropdown v-perm="'assignment:manage'" trigger="click" @command="handleSyncBedsWithMode">
          <el-button type="success" plain>
            同步排班到床位 ▾
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="DAY">☀️ 白班 4 组分床（07:30-17:00，不含主班/护士长）</el-dropdown-item>
              <el-dropdown-item command="EVENING">🌆 傍晚全区接管（17:00-19:30，日七主 + 两头辅）</el-dropdown-item>
              <el-dropdown-item command="NIGHT">🌙 夜班全区值守（19:30-07:30，夜班主 + 两头辅）</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button v-perm="'assignment:manage'" plain @click="handleCopyPrevWeek">
          复制上周排班
        </el-button>
        <el-button v-perm="'assignment:manage'" plain @click="openDutyGroupDialog">
          责任组配置
        </el-button>
        <el-button plain @click="openLogsDrawer">
          换班日志
        </el-button>
      </div>
    </div>

    <!-- 班次说明图例条 -->
    <div class="shift-legend">
      <span class="legend-title">标准班次：</span>
      <div class="legend-items">
        <span
          v-for="s in workShifts"
          :key="s.shiftCode"
          class="legend-chip"
          :style="{ borderColor: s.color, color: s.color }"
        >
          <b>{{ s.shiftName }}</b>
          <span class="legend-time">{{ s.timeDesc }}</span>
        </span>
      </div>
      <div class="duty-legend" v-if="dutyGroups.length > 0">
        <span class="legend-title">责任组：</span>
        <el-tag
          v-for="g in dutyGroups"
          :key="g.id"
          size="small"
          effect="plain"
          type="info"
          style="margin-right: 6px"
        >
          {{ g.groupName }}: {{ g.bedRangeDesc }}床
        </el-tag>
      </div>
    </div>

    <!-- S3: 真实临床分层值守看板（区分统筹/管床/主接班/辅助，支持时段预演自查） -->
    <div class="on-duty-board" v-if="todayInView">
      <div class="duty-panel now-panel">
        <div class="duty-panel-head">
          <div class="dp-title-row">
            <span class="live-dot"></span>
            <span class="dp-title">{{ previewSlot === 'NOW' ? '此时在岗' : previewLabel }}</span>
            <el-tag size="small" type="success" effect="dark">{{ activeTimeLabel }}</el-tag>
            <el-tag v-if="currentLeader" size="small" type="warning" effect="dark">
              👑 当前负责人：{{ currentLeader.realName }}（{{ currentLeader.title }}）
            </el-tag>
          </div>
          <div class="slot-switcher">
            <button
              v-for="s in PREVIEW_SLOTS"
              :key="s.key"
              type="button"
              :class="['slot-btn', previewSlot === s.key ? 'active' : '']"
              @click="previewSlot = s.key"
            >
              {{ s.label }}
            </button>
          </div>
        </div>

        <!-- 1. 统筹/医嘱（不管床） -->
        <div class="layer-row" v-if="onDutyCoordList.length > 0">
          <span class="layer-tag coord">统筹 / 医嘱（不管床）</span>
          <div class="duty-chips">
            <div v-for="item in onDutyCoordList" :key="item.nurseId" class="duty-nurse-chip coord">
              <span class="dn-name">{{ item.realName }}</span>
              <span class="dn-shift" style="background: #64748b;">{{ item.roleLabel }}</span>
            </div>
          </div>
        </div>

        <!-- 2. 一线管床（治疗 / 护理 / 医嘱执行） -->
        <div class="layer-row">
          <span class="layer-tag bedside">{{ bedsideLayerTitle }}</span>
          <div class="duty-chips" v-if="onDutyBedsideList.length > 0">
            <div
              v-for="item in onDutyBedsideList"
              :key="item.nurseId + '-' + item.shiftCode"
              :class="['duty-nurse-chip', item.isPrimary ? 'primary-duty' : 'aux-duty']"
            >
              <span class="dn-name">{{ item.realName }}</span>
              <span v-if="item.isLeader" class="mark-star" title="当班负责人">★</span>
              <span class="dn-shift" :style="{ background: item.color || '#10b981' }">{{ item.shiftLabel }}</span>
              <span v-if="item.dutyTag" class="dn-role-pill">{{ item.dutyTag }}</span>
              <span class="dn-bed" v-if="item.bedDesc">{{ item.bedDesc }}</span>
            </div>
          </div>
          <span class="duty-empty" v-else>该时段暂无匹配一线在岗护士</span>
        </div>

        <!-- 3. 交接链条说明 -->
        <div class="handover-chain">
          <span class="hc-label">🔄 今日交接链路：</span>
          <span class="hc-text">{{ handoverChainText }}</span>
        </div>
      </div>

      <div class="duty-panel today-panel">
        <div class="duty-panel-head">
          <div class="dp-title-row">
            <span class="dp-title">📅 今日全天排班总览</span>
            <el-tag size="small" type="primary" effect="plain">{{ todayDayObj?.shortDate }} {{ todayDayObj?.weekLabel }}</el-tag>
            <span class="dp-count">出勤 {{ todayWorkTotal }} 人</span>
          </div>
        </div>
        <div class="today-groups" v-if="todayShiftGroups.length > 0">
          <div class="tg-row" v-for="g in todayShiftGroups" :key="g.shiftCode">
            <span class="tg-shift" :style="{ borderColor: g.color, color: g.color }">
              {{ g.shiftLabel }} ({{ g.members.length }})
            </span>
            <div class="tg-members">
              <span v-for="m in g.members" :key="m.nurseId" class="tg-person">
                <b>{{ m.realName }}</b>
                <span v-if="m.isLeader" class="mark-star">★</span>
                <span v-if="m.bedDesc" class="tg-bed">({{ m.bedDesc }})</span>
              </span>
            </div>
          </div>
        </div>
        <div class="duty-empty" v-else>今日暂未安排出勤班次</div>
      </div>
    </div>
    <div class="not-today-tip" v-else-if="days.length > 0">
      <span>当前正在查看非本周排班（{{ weekStart }} ~ {{ weekEnd }}），</span>
      <el-button link type="primary" size="small" @click="goThisWeek">一键回到本周查看今日当班 ›</el-button>
    </div>

    <!-- 主排班矩阵 -->
    <div class="matrix-wrap" v-loading="loading">
      <table class="sched-table" v-if="days.length > 0">
        <thead>
          <tr>
            <th class="col-name">姓名 / 岗位</th>
            <th class="col-meta">能级</th>
            <th class="col-meta">工龄</th>
            <th class="col-job">工号</th>
            <th
              v-for="d in days"
              :key="d.date"
              class="col-day"
              :class="{ 'is-today': d.isToday, 'is-weekend': d.isWeekend }"
            >
              <div class="day-week-row">
                <span class="day-week">{{ d.weekLabel }}</span>
                <span v-if="d.isToday" class="today-pill">今日</span>
              </div>
              <div class="day-date">{{ d.shortDate }}</div>
            </th>
            <th class="col-stat">本周出勤</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="group in groupedRows" :key="group.role">
            <tr class="group-divider">
              <td :colspan="days.length + 5">
                <span class="group-name">{{ group.label }}</span>
                <span class="group-count">（{{ group.items.length }} 人）</span>
              </td>
            </tr>
            <tr v-for="row in group.items" :key="row.nurseId" class="nurse-row">
              <td class="col-name">
                <span class="nurse-name">{{ row.realName }}</span>
              </td>
              <td class="col-meta">{{ row.nurseLevel || '-' }}</td>
              <td class="col-meta">{{ row.workYears ?? '-' }}</td>
              <td class="col-job">{{ row.jobNumber }}</td>
              <td
                v-for="d in days"
                :key="d.date"
                class="sched-cell"
                :class="{
                  'is-today': d.isToday,
                  'is-weekend': d.isWeekend,
                  'has-shift': !!row.cells[d.date]
                }"
                @click="openCellDialog(row, d)"
              >
                <template v-if="row.cells[d.date]">
                  <div
                    class="shift-pill"
                    :style="cellPillStyle(row.cells[d.date])"
                  >
                    <span class="pill-main">
                      {{ row.cells[d.date].shortName || row.cells[d.date].shiftName }}
                      <span v-if="row.cells[d.date].isLeader" class="mark-star" title="当班负责人">★</span>
                      <span v-if="row.cells[d.date].isBackup" class="mark-tri" title="备班">▲</span>
                      <span v-if="d.isToday && onDutyNowIdSet.has(row.nurseId)" class="now-badge">在岗</span>
                    </span>
                    <span
                      v-if="row.cells[d.date].dutyGroupName || row.cells[d.date].bedRange"
                      class="pill-sub"
                    >
                      {{ row.cells[d.date].dutyGroupName || '' }}
                      {{ row.cells[d.date].bedRange ? `(${row.cells[d.date].bedRange}床)` : '' }}
                    </span>
                    <span v-if="row.cells[d.date].remark" class="pill-remark">
                      {{ row.cells[d.date].remark }}
                    </span>
                  </div>
                </template>
                <span v-else class="cell-empty">+ 排班</span>
              </td>
              <td class="col-stat">
                <span class="stat-work">{{ row.workDays }}班</span>
                <span class="stat-rest" v-if="row.restDays > 0"> / {{ row.restDays }}休</span>
              </td>
            </tr>
          </template>
          <tr v-if="rows.length === 0">
            <td :colspan="days.length + 5" class="empty-row">
              当前病区暂无在职医护人员，请先在「护士长/护士档案」中录入
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footnote">
      <span>说明：点击任意日期格即可排班或修改；★ 负责人，▲ 备班；两头班为隔天两段（当日 16:30-22:30 交接 + 次日 05:30-07:30 交接）。</span>
    </div>

    <!-- 单元格排班编辑弹窗 -->
    <el-dialog
      v-model="cellDialogVisible"
      :title="`排班设置 · ${cellTarget.realName}（${cellTarget.date} ${cellTarget.weekLabel}）`"
      width="520px"
    >
      <el-form :model="cellForm" label-width="96px">
        <el-form-item label="选择班次">
          <div class="shift-btn-grid">
            <button
              v-for="s in shifts"
              :key="s.shiftCode"
              type="button"
              class="shift-select-btn"
              :class="{ active: cellForm.shiftCode === s.shiftCode }"
              :style="cellForm.shiftCode === s.shiftCode ? { background: s.color, borderColor: s.color, color: '#fff' } : {}"
              @click="selectShiftCode(s.shiftCode)"
            >
              <div class="sb-name">{{ s.shiftName }}</div>
              <div class="sb-time">{{ s.isWorkShift ? s.shortName : '非出勤' }}</div>
            </button>
          </div>
          <div class="selected-shift-tip" v-if="selectedShiftObj">
            ⏰ {{ selectedShiftObj.timeDesc }}
          </div>
        </el-form-item>

        <template v-if="selectedShiftObj && selectedShiftObj.isWorkShift">
          <el-form-item label="绑定责任组">
            <el-select
              v-model="cellForm.dutyGroupId"
              placeholder="可选：绑定责任组（用于床位自动分配）"
              clearable
              style="width: 100%"
              @change="onDutyGroupChange"
            >
              <el-option
                v-for="g in dutyGroups"
                :key="g.id"
                :label="`${g.groupName}（${g.bedRangeDesc}床）`"
                :value="g.id"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="管床范围">
            <el-input
              v-model="cellForm.bedRange"
              placeholder="如 1-9 或周末 1-12（留空则按责任组默认）"
              clearable
            />
          </el-form-item>

          <el-form-item label="岗位标记">
            <el-checkbox v-model="cellForm.isLeaderBool">当班负责人（★）</el-checkbox>
            <el-checkbox v-model="cellForm.isBackupBool">备班（▲）</el-checkbox>
          </el-form-item>
        </template>

        <el-form-item label="备注">
          <el-input v-model="cellForm.remark" placeholder="如：主、辅、病假天数等" clearable />
        </el-form-item>

        <el-form-item label="变更原因" v-if="cellTarget.hasExisting">
          <el-input v-model="cellForm.reason" placeholder="可选：记录调班原因" clearable />
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="dialog-footer-between">
          <el-button v-if="cellTarget.hasExisting" type="danger" plain @click="clearCell">
            清除该日排班
          </el-button>
          <span v-else />
          <div>
            <el-button @click="cellDialogVisible = false">取消</el-button>
            <el-button type="primary" :loading="savingCell" @click="submitCell">保存排班</el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 换班 / 顶班弹窗 -->
    <el-dialog v-model="swapDialogVisible" title="换班 / 顶班（代班）" width="540px">
      <el-form :model="swapForm" label-width="108px">
        <el-form-item label="操作方式">
          <el-radio-group v-model="swapForm.swapType">
            <el-radio-button label="SWAP">两人互换班次</el-radio-button>
            <el-radio-button label="REPLACE">单向顶班 / 代班</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item :label="swapForm.swapType === 'SWAP' ? '甲方医护' : '原排班医护'">
          <el-select v-model="swapForm.fromNurseId" filterable placeholder="选择医护" style="width: 100%">
            <el-option
              v-for="r in rows"
              :key="r.nurseId"
              :label="`${r.realName}（${dictLabel('nurse_role', r.role)} · ${r.jobNumber}）`"
              :value="r.nurseId"
            />
          </el-select>
        </el-form-item>

        <el-form-item :label="swapForm.swapType === 'SWAP' ? '甲方日期' : '排班日期'">
          <el-date-picker
            v-model="swapForm.fromDate"
            type="date"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item :label="swapForm.swapType === 'SWAP' ? '乙方医护' : '顶班接手医护'">
          <el-select v-model="swapForm.toNurseId" filterable placeholder="选择医护" style="width: 100%">
            <el-option
              v-for="r in rows"
              :key="r.nurseId"
              :label="`${r.realName}（${dictLabel('nurse_role', r.role)} · ${r.jobNumber}）`"
              :value="r.nurseId"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="乙方日期" v-if="swapForm.swapType === 'SWAP'">
          <el-date-picker
            v-model="swapForm.toDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="默认同甲方日期"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="原医护改为" v-if="swapForm.swapType === 'REPLACE'">
          <el-select v-model="swapForm.fromAfterShift" style="width: 100%">
            <el-option label="休" value="REST" />
            <el-option label="年休" value="ANNUAL_LEAVE" />
            <el-option label="病假" value="SICK_LEAVE" />
          </el-select>
        </el-form-item>

        <el-form-item label="换班原因">
          <el-input v-model="swapForm.reason" placeholder="例如：临时有事调班 / 病假顶班" />
        </el-form-item>

        <el-form-item label="联动床位">
          <el-checkbox v-model="swapForm.syncBeds">
            若涉及今日排班，换班后自动重新同步床位归属
          </el-checkbox>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="swapDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submittingSwap" @click="submitSwap">确认执行</el-button>
      </template>
    </el-dialog>

    <!-- 责任组配置弹窗 -->
    <el-dialog v-model="dutyDialogVisible" title="病区责任组床位配置" width="580px">
      <div style="margin-bottom: 10px; color: #64748b; font-size: 13px;">
        配置各责任组管辖的床位号区间，排班绑定责任组后即可一键同步到「责任护士分配」。
      </div>
      <el-table :data="dutyGroupDraft" border size="small">
        <el-table-column label="组编码" width="90">
          <template #default="{ row }">
            <el-input v-model="row.groupCode" size="small" placeholder="G1" />
          </template>
        </el-table-column>
        <el-table-column label="责任组名称" width="120">
          <template #default="{ row }">
            <el-input v-model="row.groupName" size="small" placeholder="责1" />
          </template>
        </el-table-column>
        <el-table-column label="起始床号" width="120">
          <template #default="{ row }">
            <el-input-number v-model="row.bedStart" :min="1" :max="999" size="small" style="width: 96px" />
          </template>
        </el-table-column>
        <el-table-column label="结束床号" width="120">
          <template #default="{ row }">
            <el-input-number v-model="row.bedEnd" :min="1" :max="999" size="small" style="width: 96px" />
          </template>
        </el-table-column>
        <el-table-column label="操作" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="dutyGroupDraft.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-button size="small" plain style="margin-top: 10px" @click="addDutyGroupRow">+ 添加责任组</el-button>
      <template #footer>
        <el-button @click="dutyDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingDutyGroups" @click="saveDutyGroups">保存配置</el-button>
      </template>
    </el-dialog>

    <!-- 换班/调班日志抽屉 -->
    <el-drawer v-model="logsDrawerVisible" title="换班 / 调班变更日志" size="520px">
      <el-timeline v-if="swapLogs.length > 0">
        <el-timeline-item
          v-for="log in swapLogs"
          :key="log.id"
          :timestamp="formatDateTime(log.createTime)"
          placement="top"
          :type="log.swapType === 'SWAP' ? 'primary' : log.swapType === 'REPLACE' ? 'warning' : 'info'"
        >
          <div class="log-card">
            <div class="log-head">
              <el-tag size="small" :type="log.swapType === 'SWAP' ? 'primary' : log.swapType === 'REPLACE' ? 'warning' : 'info'">
                {{ log.swapType === 'SWAP' ? '互换' : log.swapType === 'REPLACE' ? '顶班' : '调整' }}
              </el-tag>
              <span class="log-op">操作人：{{ log.operatorName || '系统' }}</span>
            </div>
            <div class="log-body">
              <div>
                <b>{{ log.fromNurseName }}</b>（{{ log.fromDate }}）：
                {{ shiftNameOf(log.fromShiftBefore) }} → <b>{{ shiftNameOf(log.fromShiftAfter) }}</b>
              </div>
              <div v-if="log.toNurseName">
                <b>{{ log.toNurseName }}</b>（{{ log.toDate }}）：
                {{ shiftNameOf(log.toShiftBefore) }} → <b>{{ shiftNameOf(log.toShiftAfter) }}</b>
              </div>
              <div class="log-reason" v-if="log.reason">原因：{{ log.reason }}</div>
            </div>
          </div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无换班或调班记录" />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '../../utils/request';
import { useDict } from '../../utils/dict';
import { useWardStore } from '../../store/ward';

const { label: dictLabel } = useDict('nurse_role', 'shift_type');
const wardStore = useWardStore();

const ROLE_GROUPS = [
  { role: 'RESPONSIBLE', label: '责任制' },
  { role: 'NIGHT_ROTATION', label: '中夜班护士' },
  { role: 'PRIMARY_DUTY', label: '主班' },
  { role: 'OTHER', label: '其他' },
  { role: 'HEAD_NURSE', label: '护士长' },
  { role: 'CARE_WORKER', label: '护理员' }
];

const loading = ref(false);
const wardList = ref<any[]>([]);
const selectedWardId = ref<number | null>(null);
const weekStart = ref('');
const weekEnd = ref('');
const weekPickerDate = ref(todayStr());
const days = ref<any[]>([]);
const shifts = ref<any[]>([]);
const dutyGroups = ref<any[]>([]);
const rows = ref<any[]>([]);

const workShifts = computed(() => shifts.value.filter(s => s.isWorkShift));

// ===== S3: 真实临床分层在岗计算 + 时段预演 =====
const nowTick = ref(Date.now());
let clockTimer: number | undefined;

const PREVIEW_SLOTS = [
  { key: 'NOW', label: '此时', title: '此时在岗', minutes: -1 },
  { key: 'NOON', label: '午休12:00', title: '午休时段在岗', minutes: 12 * 60 },
  { key: 'EVE', label: '傍晚18:00', title: '傍晚时段在岗', minutes: 18 * 60 },
  { key: 'NIGHT', label: '夜间21:00', title: '夜间时段在岗', minutes: 21 * 60 }
];
const previewSlot = ref('NOW');

const activeMinutes = computed(() => {
  const hit = PREVIEW_SLOTS.find(s => s.key === previewSlot.value);
  if (hit && hit.minutes >= 0) return hit.minutes;
  const d = new Date(nowTick.value);
  return d.getHours() * 60 + d.getMinutes();
});

const activeTimeLabel = computed(() => {
  const m = activeMinutes.value;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});

const previewLabel = computed(() => {
  const hit = PREVIEW_SLOTS.find(s => s.key === previewSlot.value);
  return hit ? hit.title : '此时在岗';
});

const todayDayObj = computed(() => days.value.find(d => d.isToday) || null);
const todayInView = computed(() => Boolean(todayDayObj.value));

const shiftDefMap = computed(() => {
  const map: Record<string, any> = {};
  for (const s of shifts.value) {
    map[s.shiftCode] = s;
  }
  return map;
});

const isWorkCell = (cell: any): boolean => {
  if (!cell) return false;
  const def = shiftDefMap.value[cell.shiftCode];
  if (def && def.isWorkShift !== undefined) {
    return Boolean(def.isWorkShift);
  }
  const name = String(cell.shortName || cell.shiftName || '');
  return !/^(休|病假|年休|事假|产假|调休|OFF|REST)$/i.test(name.trim());
};

/**
 * 严格按医院真实 6 个班次时段 + 9-17 备注判断是否在岗：
 * - 备注含 9-17：09:00-17:00 连班无午休
 * - 日七(DAY_7)：07:30-19:30
 * - 夜班(NIGHT)：19:30-次日07:30
 * - 日班(DAY)：07:30-11:30、13:30-17:00（11:30-13:30 午休）
 * - 两头班(SPLIT)：16:30-22:30、次日05:30-07:30
 * - 早班(MORNING)：07:30-15:30
 * - 十一七(ELEVEN_7)：11:30-19:30
 */
const isShiftActiveAt = (cell: any, nowMinutes: number, fromYesterday = false): boolean => {
  const remark = String(cell.remark || '');
  if (!fromYesterday && /9\s*[-~至]\s*17/.test(remark)) {
    return nowMinutes >= 9 * 60 && nowMinutes < 17 * 60;
  }
  const code = String(cell.shiftCode || '').toUpperCase();
  if (code === 'DAY_7') {
    return !fromYesterday && nowMinutes >= 7 * 60 + 30 && nowMinutes < 19 * 60 + 30;
  }
  if (code === 'NIGHT') {
    return fromYesterday ? nowMinutes < 7 * 60 + 30 : nowMinutes >= 19 * 60 + 30;
  }
  if (code === 'DAY') {
    return !fromYesterday && (
      (nowMinutes >= 7 * 60 + 30 && nowMinutes < 11 * 60 + 30) ||
      (nowMinutes >= 13 * 60 + 30 && nowMinutes < 17 * 60)
    );
  }
  if (code === 'SPLIT') {
    return fromYesterday
      ? (nowMinutes >= 5 * 60 + 30 && nowMinutes < 7 * 60 + 30)
      : (nowMinutes >= 16 * 60 + 30 && nowMinutes < 22 * 60 + 30);
  }
  if (code === 'MORNING') {
    return !fromYesterday && nowMinutes >= 7 * 60 + 30 && nowMinutes < 15 * 60 + 30;
  }
  if (code === 'ELEVEN_7') {
    return !fromYesterday && nowMinutes >= 11 * 60 + 30 && nowMinutes < 19 * 60 + 30;
  }
  // 兜底解析数据库 timeDesc
  const def = shiftDefMap.value[cell.shiftCode];
  const timeText = String(def?.timeDesc || cell.timeDesc || '');
  const ranges = timeText.match(/(\d{1,2}:\d{2})\s*[-~至]\s*(\d{1,2}:\d{2})/g);
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  if (ranges && ranges.length > 0) {
    for (const r of ranges) {
      const m = r.match(/(\d{1,2}:\d{2})\s*[-~至]\s*(\d{1,2}:\d{2})/);
      if (!m) continue;
      const start = toMin(m[1]);
      const end = toMin(m[2]);
      if (start <= end) {
        if (!fromYesterday && nowMinutes >= start && nowMinutes < end) return true;
        if (fromYesterday && end <= 8 * 60 && nowMinutes >= start && nowMinutes < end) return true;
      } else {
        if (!fromYesterday && nowMinutes >= start) return true;
        if (fromYesterday && nowMinutes < end) return true;
      }
    }
    return false;
  }
  return false;
};

const formatBedDesc = (cell: any) => {
  if (cell.dutyGroupName && cell.bedRange) return `${cell.dutyGroupName}·${cell.bedRange}床`;
  if (cell.dutyGroupName) return cell.dutyGroupName;
  if (cell.bedRange) return `${cell.bedRange}床`;
  return '';
};

const levelWeight = (lvl?: string) => {
  const m = String(lvl || '').match(/N(\d)/i);
  return m ? Number(m[1]) : 0;
};

const onDutyNowList = computed(() => {
  const todayObj = todayDayObj.value;
  if (!todayObj) return [];
  const nowMinutes = activeMinutes.value;
  const todayDate = todayObj.date;
  const yesterdayDate = addDays(todayDate, -1);
  const list: any[] = [];
  const seen = new Set<number>();

  for (const r of rows.value) {
    // 护理员不归入护理治疗/管床在岗
    if (r.role === 'CARE_WORKER') continue;
    const todayCell = r.cells?.[todayDate];
    if (todayCell && isWorkCell(todayCell) && isShiftActiveAt(todayCell, nowMinutes, false)) {
      seen.add(r.nurseId);
      const def = shiftDefMap.value[todayCell.shiftCode];
      list.push({
        nurseId: r.nurseId,
        realName: r.realName,
        role: r.role,
        nurseLevel: r.nurseLevel,
        shiftCode: todayCell.shiftCode,
        shiftLabel: todayCell.shortName || todayCell.shiftName,
        color: def?.color || '#10b981',
        bedDesc: formatBedDesc(todayCell),
        dutyGroupName: todayCell.dutyGroupName || '',
        remark: todayCell.remark || '',
        isLeader: Boolean(todayCell.isLeader)
      });
      continue;
    }
    const yestCell = r.cells?.[yesterdayDate];
    if (!seen.has(r.nurseId) && yestCell && isWorkCell(yestCell) && isShiftActiveAt(yestCell, nowMinutes, true)) {
      seen.add(r.nurseId);
      const def = shiftDefMap.value[yestCell.shiftCode];
      list.push({
        nurseId: r.nurseId,
        realName: r.realName,
        role: r.role,
        nurseLevel: r.nurseLevel,
        shiftCode: yestCell.shiftCode,
        shiftLabel: `${yestCell.shortName || yestCell.shiftName}(昨跨夜)`,
        color: def?.color || '#6366f1',
        bedDesc: formatBedDesc(yestCell),
        dutyGroupName: yestCell.dutyGroupName || '',
        remark: yestCell.remark || '',
        isLeader: Boolean(yestCell.isLeader)
      });
    }
  }
  return list;
});

// 1. 统筹 / 医嘱（不管床）：护士长、主班（或标注了 日主 的顶班护士）
const onDutyCoordList = computed(() =>
  onDutyNowList.value
    .filter(item => item.role === 'HEAD_NURSE' || item.role === 'PRIMARY_DUTY' || /日主/.test(item.remark))
    .map(item => ({
      ...item,
      roleLabel: item.role === 'HEAD_NURSE' ? '护士长' : '主班(医嘱统筹)'
    }))
);

// 2. 一线管床（治疗 / 护理 / 医嘱执行），按时段清晰标出主接管与辅助
const onDutyBedsideList = computed(() => {
  const m = activeMinutes.value;
  const isEvening = m >= 17 * 60 && m < 19 * 60 + 30;
  const isNight = m >= 19 * 60 + 30 || m < 7 * 60 + 30;
  const bedside = onDutyNowList.value.filter(
    item => item.role !== 'HEAD_NURSE' && item.role !== 'PRIMARY_DUTY'
  );
  return bedside
    .map(item => {
      const code = String(item.shiftCode || '').toUpperCase();
      let isPrimary = true;
      let dutyTag = '';
      if (isEvening) {
        if (code === 'DAY_7' || code === 'ELEVEN_7') {
          dutyTag = '全区主责';
        } else if (code === 'SPLIT') {
          isPrimary = false;
          dutyTag = '辅助';
        }
      } else if (isNight) {
        if (code === 'NIGHT') {
          dutyTag = '全区主责';
        } else if (code === 'SPLIT') {
          isPrimary = false;
          dutyTag = '辅助';
        }
      } else if (code === 'SPLIT') {
        isPrimary = false;
        dutyTag = '辅助衔接';
      }
      return { ...item, isPrimary, dutyTag };
    })
    .sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return String(a.dutyGroupName || 'z').localeCompare(String(b.dutyGroupName || 'z'));
    });
});

const bedsideLayerTitle = computed(() => {
  const m = activeMinutes.value;
  if (m >= 17 * 60 && m < 19 * 60 + 30) return '一线全区值守（日七主 + 两头辅）';
  if (m >= 19 * 60 + 30 || m < 7 * 60 + 30) return '一线全区值守（夜班主 + 两头辅）';
  if (m >= 11 * 60 + 30 && m < 13 * 60 + 30) return '午休值守（日班午休中）';
  return '一线管床（治疗 / 护理 / 医嘱执行）';
});

// 👑 当前负责人自动推算：★显式指定 > 护士长在岗 > 主班/日主在岗 > 一线主责最高能级
const currentLeader = computed(() => {
  const explicit = onDutyNowList.value.find(i => i.isLeader);
  if (explicit) return { realName: explicit.realName, title: '★ 指定当班负责人' };
  const head = onDutyNowList.value.find(i => i.role === 'HEAD_NURSE');
  if (head) return { realName: head.realName, title: '护士长' };
  const primaryDuty = onDutyNowList.value.find(i => i.role === 'PRIMARY_DUTY' || /日主/.test(i.remark));
  if (primaryDuty) return { realName: primaryDuty.realName, title: '主班统筹' };
  const primaryBedside = onDutyBedsideList.value
    .filter(i => i.isPrimary)
    .sort((a, b) => levelWeight(b.nurseLevel) - levelWeight(a.nurseLevel));
  if (primaryBedside.length > 0) {
    return { realName: primaryBedside[0].realName, title: `${primaryBedside[0].shiftLabel}主值班` };
  }
  return null;
});

// 🔄 今日交接链条文案（严格还原真实 19B 交接业务）
const handoverChainText = computed(() => {
  const todayObj = todayDayObj.value;
  if (!todayObj) return '';
  const d = todayObj.date;
  const findNames = (codes: string[]) =>
    rows.value
      .filter(r => r.role !== 'CARE_WORKER' && r.cells?.[d] && codes.includes(String(r.cells[d].shiftCode || '').toUpperCase()))
      .map(r => r.realName);

  const day7 = findNames(['DAY_7', 'ELEVEN_7']);
  const split = findNames(['SPLIT']);
  const night = findNames(['NIGHT']);
  const p1 = `17:00 日班交 → 日七主责(${day7.join('、') || '未排'})${split.length ? ` + 两头辅助(${split.join('、')})` : ''}`;
  const p2 = `19:30 全交 → 夜班(${night.join('、') || '未排'})`;
  return `${p1}  ⇒  ${p2}`;
});

const onDutyNowIdSet = computed(() => new Set(onDutyNowList.value.map(item => item.nurseId)));

const todayShiftGroups = computed(() => {
  const todayObj = todayDayObj.value;
  if (!todayObj) return [];
  const todayDate = todayObj.date;
  const groupMap = new Map<string, { shiftCode: string; shiftLabel: string; color: string; members: any[] }>();
  for (const r of rows.value) {
    const cell = r.cells?.[todayDate];
    if (!cell || !isWorkCell(cell)) continue;
    const key = cell.shiftCode || cell.shortName || cell.shiftName;
    if (!groupMap.has(key)) {
      const def = shiftDefMap.value[cell.shiftCode];
      groupMap.set(key, {
        shiftCode: key,
        shiftLabel: cell.shortName || cell.shiftName,
        color: def?.color || '#2563eb',
        members: []
      });
    }
    groupMap.get(key)!.members.push({
      nurseId: r.nurseId,
      realName: r.realName,
      bedDesc: formatBedDesc(cell),
      isLeader: Boolean(cell.isLeader)
    });
  }
  return Array.from(groupMap.values());
});

const todayWorkTotal = computed(() =>
  todayShiftGroups.value.reduce((sum, g) => sum + g.members.length, 0)
);

const groupedRows = computed(() => {
  const result: { role: string; label: string; items: any[] }[] = [];
  const used = new Set<number>();
  for (const g of ROLE_GROUPS) {
    const items = rows.value.filter(r => r.role === g.role);
    if (items.length > 0) {
      items.forEach(i => used.add(i.nurseId));
      result.push({ role: g.role, label: g.label, items });
    }
  }
  const rest = rows.value.filter(r => !used.has(r.nurseId));
  if (rest.length > 0) {
    result.push({ role: 'MISC', label: '未分组', items: rest });
  }
  return result;
});

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr: string, offset: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const shiftNameOf = (code?: string | null) => {
  if (!code) return '未排班';
  const hit = shifts.value.find(s => s.shiftCode === code);
  return hit ? hit.shiftName : dictLabel('shift_type', code, code);
};

const cellPillStyle = (cell: any) => {
  const c = cell.color || '#409EFF';
  if (!cell.isWorkShift) {
    return { backgroundColor: '#f1f5f9', color: '#475569', borderLeft: `3px solid ${c}` };
  }
  return { backgroundColor: `${c}15`, color: '#0f172a', borderLeft: `3px solid ${c}` };
};

const loadWards = async () => {
  const list = (await request.get('/wards/list', { params: { all: true } })) as any[];
  wardList.value = list || [];
  if (wardStore.effectiveWardId && wardList.value.some(w => w.id === wardStore.effectiveWardId)) {
    selectedWardId.value = wardStore.effectiveWardId;
  } else {
    const w19b = wardList.value.find(w => w.wardName && w.wardName.includes('19B'));
    selectedWardId.value = w19b ? w19b.id : (wardList.value[0]?.id || null);
  }
};

const loadWeek = async () => {
  if (!selectedWardId.value) return;
  loading.value = true;
  try {
    const data: any = await request.get('/admin/schedule/week', {
      params: { wardId: selectedWardId.value, weekStart: weekPickerDate.value }
    });
    weekStart.value = data.weekStart;
    weekEnd.value = data.weekEnd;
    days.value = data.days || [];
    shifts.value = data.shifts || [];
    dutyGroups.value = data.dutyGroups || [];
    rows.value = data.rows || [];
  } finally {
    loading.value = false;
  }
};

const shiftWeek = (delta: number) => {
  weekPickerDate.value = addDays(weekStart.value || todayStr(), delta);
  loadWeek();
};

const goThisWeek = () => {
  weekPickerDate.value = todayStr();
  loadWeek();
};

const onPickDate = (val: string) => {
  if (val) {
    weekPickerDate.value = val;
    loadWeek();
  }
};

// ===== 单元格排班编辑 =====
const cellDialogVisible = ref(false);
const savingCell = ref(false);
const cellTarget = reactive({
  nurseId: 0,
  realName: '',
  date: '',
  weekLabel: '',
  hasExisting: false
});
const cellForm = reactive({
  shiftCode: 'DAY_7',
  dutyGroupId: null as number | null,
  bedRange: '',
  isLeaderBool: false,
  isBackupBool: false,
  remark: '',
  reason: ''
});

const selectedShiftObj = computed(() => shifts.value.find(s => s.shiftCode === cellForm.shiftCode));

const selectShiftCode = (code: string) => {
  cellForm.shiftCode = code;
  const obj = shifts.value.find(s => s.shiftCode === code);
  if (obj && !obj.isWorkShift) {
    cellForm.dutyGroupId = null;
    cellForm.bedRange = '';
    cellForm.isLeaderBool = false;
    cellForm.isBackupBool = false;
  }
};

const onDutyGroupChange = (gid: number | null) => {
  if (!gid) return;
  const g = dutyGroups.value.find(item => item.id === gid);
  if (g) {
    cellForm.bedRange = g.bedRangeDesc;
  }
};

const openCellDialog = (row: any, day: any) => {
  const existing = row.cells[day.date];
  cellTarget.nurseId = row.nurseId;
  cellTarget.realName = row.realName;
  cellTarget.date = day.date;
  cellTarget.weekLabel = day.weekLabel;
  cellTarget.hasExisting = !!existing;

  cellForm.shiftCode = existing?.shiftCode || 'DAY';
  cellForm.dutyGroupId = existing?.dutyGroupId || null;
  cellForm.bedRange = existing?.bedRange || '';
  cellForm.isLeaderBool = !!existing?.isLeader;
  cellForm.isBackupBool = !!existing?.isBackup;
  cellForm.remark = existing?.remark || '';
  cellForm.reason = '';
  cellDialogVisible.value = true;
};

const submitCell = async () => {
  savingCell.value = true;
  try {
    await request.post('/admin/schedule/cell', {
      wardId: selectedWardId.value,
      nurseId: cellTarget.nurseId,
      scheduleDate: cellTarget.date,
      shiftCode: cellForm.shiftCode,
      dutyGroupId: cellForm.dutyGroupId,
      bedRange: cellForm.bedRange,
      isLeader: cellForm.isLeaderBool ? 1 : 0,
      isBackup: cellForm.isBackupBool ? 1 : 0,
      remark: cellForm.remark,
      reason: cellForm.reason
    });
    ElMessage.success('排班已保存');
    cellDialogVisible.value = false;
    loadWeek();
  } finally {
    savingCell.value = false;
  }
};

const clearCell = async () => {
  savingCell.value = true;
  try {
    await request.post('/admin/schedule/cell', {
      wardId: selectedWardId.value,
      nurseId: cellTarget.nurseId,
      scheduleDate: cellTarget.date,
      shiftCode: '',
      reason: cellForm.reason || '清除排班'
    });
    ElMessage.success('已清除该日排班');
    cellDialogVisible.value = false;
    loadWeek();
  } finally {
    savingCell.value = false;
  }
};

// ===== 复制上周 =====
const handleCopyPrevWeek = async () => {
  const prevStart = addDays(weekStart.value, -7);
  await ElMessageBox.confirm(
    `确认将上周（${prevStart} 起）的排班复制到本周（${weekStart.value} 起）吗？已有排班的单元格不会被覆盖。`,
    '复制上周排班',
    { type: 'info' }
  );
  const res: any = await request.post('/admin/schedule/copy-week', {
    wardId: selectedWardId.value,
    fromWeekStart: prevStart,
    toWeekStart: weekStart.value,
    overwrite: false
  });
  ElMessage.success(`已复制 ${res.copied || 0} 条排班记录`);
  loadWeek();
};

// ===== 换班 / 顶班 =====
const swapDialogVisible = ref(false);
const submittingSwap = ref(false);
const swapForm = reactive({
  swapType: 'SWAP',
  fromNurseId: null as number | null,
  fromDate: todayStr(),
  toNurseId: null as number | null,
  toDate: todayStr(),
  fromAfterShift: 'REST',
  reason: '',
  syncBeds: true
});

const openSwapDialog = () => {
  swapForm.swapType = 'SWAP';
  swapForm.fromNurseId = null;
  swapForm.toNurseId = null;
  swapForm.fromDate = todayStr();
  swapForm.toDate = todayStr();
  swapForm.fromAfterShift = 'REST';
  swapForm.reason = '';
  swapForm.syncBeds = true;
  swapDialogVisible.value = true;
};

const submitSwap = async () => {
  if (!swapForm.fromNurseId || !swapForm.toNurseId) {
    ElMessage.warning('请选择参与换班/顶班的两位医护');
    return;
  }
  submittingSwap.value = true;
  try {
    const res: any = await request.post('/admin/schedule/swap', {
      wardId: selectedWardId.value,
      swapType: swapForm.swapType,
      fromNurseId: swapForm.fromNurseId,
      fromDate: swapForm.fromDate,
      toNurseId: swapForm.toNurseId,
      toDate: swapForm.swapType === 'SWAP' ? (swapForm.toDate || swapForm.fromDate) : swapForm.fromDate,
      fromAfterShift: swapForm.fromAfterShift,
      reason: swapForm.reason,
      syncBeds: swapForm.syncBeds
    });
    ElMessage.success(res.syncedBeds ? '换班完成，已自动同步今日床位绑定' : '换班已完成');
    swapDialogVisible.value = false;
    loadWeek();
  } finally {
    submittingSwap.value = false;
  }
};

// ===== 同步今日排班到床位 =====
const handleSyncBedsWithMode = async (mode: string) => {
  const today = todayStr();
  const modeDesc: Record<string, string> = {
    DAY: '白班 4 组分床模式（按责1~责4管床范围分配，自动排除主班/护士长/护理员）',
    EVENING: '傍晚全区接管模式（将全病区床位同步给当日日七主责 + 两头班辅助）',
    NIGHT: '夜班全区值守模式（将全病区床位同步给当日夜班主责 + 两头班辅助）'
  };
  await ElMessageBox.confirm(
    `将按今日（${today}）${modeDesc[mode] || modeDesc.DAY}，重新同步本病区床位与在院患者归属，是否继续？`,
    '同步排班到床位',
    { type: 'warning' }
  );
  const res: any = await request.post('/admin/schedule/sync-beds', {
    wardId: selectedWardId.value,
    scheduleDate: today,
    replaceAll: true,
    syncMode: mode
  });
  ElMessage.success(
    `同步完成：${res.nurseCount || 0} 位当班责任护士，已绑定 ${res.bedBoundCount || 0} 张床位（含 ${res.patientBoundCount || 0} 位在院病患）`
  );
};

// ===== 责任组配置 =====
const dutyDialogVisible = ref(false);
const savingDutyGroups = ref(false);
const dutyGroupDraft = ref<any[]>([]);

const openDutyGroupDialog = () => {
  dutyGroupDraft.value = dutyGroups.value.map(g => ({ ...g }));
  if (dutyGroupDraft.value.length === 0) {
    dutyGroupDraft.value.push({ groupCode: 'G1', groupName: '责1', bedStart: 1, bedEnd: 9 });
  }
  dutyDialogVisible.value = true;
};

const addDutyGroupRow = () => {
  const n = dutyGroupDraft.value.length + 1;
  dutyGroupDraft.value.push({ groupCode: `G${n}`, groupName: `责${n}`, bedStart: 1, bedEnd: 10 });
};

const saveDutyGroups = async () => {
  savingDutyGroups.value = true;
  try {
    await request.post('/admin/schedule/duty-groups', {
      wardId: selectedWardId.value,
      groups: dutyGroupDraft.value
    });
    ElMessage.success('责任组配置已保存');
    dutyDialogVisible.value = false;
    loadWeek();
  } finally {
    savingDutyGroups.value = false;
  }
};

// ===== 换班日志 =====
const logsDrawerVisible = ref(false);
const swapLogs = ref<any[]>([]);

const openLogsDrawer = async () => {
  logsDrawerVisible.value = true;
  const list: any = await request.get('/admin/schedule/swap-logs', {
    params: { wardId: selectedWardId.value, limit: 60 }
  });
  swapLogs.value = list || [];
};

const formatDateTime = (v?: string) => (v ? String(v).replace('T', ' ').slice(0, 16) : '');

onMounted(async () => {
  await loadWards();
  await loadWeek();
  clockTimer = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 60000);
});

onBeforeUnmount(() => {
  if (clockTimer) window.clearInterval(clockTimer);
});
</script>

<style scoped>
.sched-page {
  background: #fff;
  border-radius: 8px;
  padding: 18px 20px;
}
.sched-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}
.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.title-row h2 {
  margin: 0;
  font-size: 18px;
  color: #0f172a;
}
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.shift-legend {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 14px;
  font-size: 12px;
}
.legend-title {
  font-weight: 600;
  color: #334155;
  margin-right: 8px;
}
.legend-items {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  vertical-align: middle;
}
.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid;
  background: #fff;
}
.legend-time {
  color: #475569;
  font-weight: 400;
}
.duty-legend {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e2e8f0;
}
.matrix-wrap {
  overflow-x: auto;
}
.sched-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 13px;
}
.sched-table th,
.sched-table td {
  border: 1px solid #e2e8f0;
  padding: 6px 8px;
  text-align: center;
  vertical-align: middle;
}
.sched-table thead th {
  background: #f1f5f9;
  color: #1e293b;
  font-weight: 600;
}
.col-name {
  width: 96px;
}
.col-meta {
  width: 52px;
}
.col-job {
  width: 88px;
  font-family: monospace;
  font-size: 12px;
}
.col-day {
  min-width: 112px;
}
.col-stat {
  width: 84px;
  font-size: 12px;
}
.is-today {
  background: #eff6ff !important;
  border-left: 2px solid #3b82f6 !important;
  border-right: 2px solid #3b82f6 !important;
}
.sched-table thead th.is-today {
  background: #dbeafe !important;
  color: #1d4ed8 !important;
  border-top: 2px solid #3b82f6 !important;
}
.day-week-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}
.today-pill {
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
  background: #2563eb;
  padding: 1px 6px;
  border-radius: 10px;
  line-height: 1.4;
}
.now-badge {
  display: inline-block;
  margin-left: 4px;
  font-size: 10px;
  font-weight: 700;
  color: #ffffff;
  background: #10b981;
  padding: 0 5px;
  border-radius: 8px;
  vertical-align: middle;
}

/* 顶部此时在岗 & 今日当班总览看板 */
.on-duty-board {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 12px;
  margin-bottom: 12px;
}
.duty-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 16px;
}
.now-panel {
  background: linear-gradient(135deg, #ecfdf5 0%, #ffffff 70%);
  border-color: #a7f3d0;
}
.today-panel {
  background: linear-gradient(135deg, #eff6ff 0%, #ffffff 70%);
  border-color: #bfdbfe;
}
.duty-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  flex-wrap: wrap;
  gap: 6px;
}
.dp-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.2);
}
.dp-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.dp-count {
  font-size: 12px;
  color: #475569;
  font-weight: 600;
}
.dp-sub {
  font-size: 12px;
  color: #64748b;
}
.duty-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.duty-nurse-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  background: #ffffff;
  border: 1px solid #a7f3d0;
  border-radius: 20px;
  font-size: 13px;
  box-shadow: 0 1px 2px rgba(16, 185, 129, 0.08);
}
.dn-name {
  font-weight: 700;
  color: #0f172a;
}
.dn-shift {
  font-size: 11px;
  color: #ffffff;
  padding: 1px 6px;
  border-radius: 10px;
  font-weight: 600;
}
.dn-bed {
  font-size: 11px;
  color: #475569;
}
.today-groups {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tg-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
}
.tg-shift {
  flex-shrink: 0;
  border: 1px solid;
  border-radius: 6px;
  padding: 1px 7px;
  font-weight: 600;
  background: #ffffff;
  min-width: 68px;
  text-align: center;
}
.tg-members {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  color: #1e293b;
  line-height: 1.6;
}
.tg-bed {
  color: #64748b;
  font-size: 11px;
  margin-left: 2px;
}
.duty-empty {
  font-size: 12px;
  color: #64748b;
  padding: 6px 0;
}
.not-today-tip {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 8px 14px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #92400e;
  display: flex;
  align-items: center;
}
.slot-switcher {
  display: flex;
  gap: 4px;
}
.slot-btn {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 12px;
  cursor: pointer;
}
.slot-btn.active {
  background: #10b981;
  border-color: #10b981;
  color: #ffffff;
  font-weight: 600;
}
.layer-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;
}
.layer-tag {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 6px;
  margin-top: 2px;
}
.layer-tag.coord {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.layer-tag.bedside {
  background: #dcfce7;
  color: #166534;
  border: 1px solid #86efac;
}
.duty-nurse-chip.coord {
  border-color: #cbd5e1;
  background: #f8fafc;
}
.duty-nurse-chip.aux-duty {
  border-style: dashed;
  border-color: #f59e0b;
  background: #fffbeb;
}
.dn-role-pill {
  font-size: 10px;
  color: #b45309;
  background: #fef3c7;
  padding: 0 5px;
  border-radius: 6px;
  font-weight: 600;
}
.handover-chain {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #a7f3d0;
  font-size: 12px;
  color: #334155;
  line-height: 1.5;
}
.hc-label {
  font-weight: 700;
  color: #047857;
}
.is-weekend {
  background: #fafafa;
}
.day-week {
  font-weight: 600;
}
.day-date {
  font-size: 12px;
  color: #64748b;
  font-weight: 400;
}
.group-divider td {
  background: #f8fafc;
  text-align: left !important;
  padding: 6px 12px;
  font-weight: 600;
  color: #0f172a;
}
.group-count {
  color: #64748b;
  font-weight: 400;
  font-size: 12px;
}
.nurse-name {
  font-weight: 600;
  color: #0f172a;
}
.sched-cell {
  cursor: pointer;
  height: 54px;
  transition: background 0.15s;
}
.sched-cell:hover {
  background: #f0f9ff !important;
}
.cell-empty {
  color: #cbd5e1;
  font-size: 12px;
}
.sched-cell:hover .cell-empty {
  color: #3b82f6;
}
.shift-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4px 6px;
  border-radius: 4px;
  line-height: 1.3;
}
.pill-main {
  font-weight: 600;
  font-size: 13px;
}
.mark-star {
  color: #f59e0b;
  margin-left: 2px;
}
.mark-tri {
  color: #0ea5e9;
  margin-left: 2px;
}
.pill-sub {
  font-size: 11px;
  color: #334155;
}
.pill-remark {
  font-size: 11px;
  color: #64748b;
}
.stat-work {
  color: #2563eb;
  font-weight: 600;
}
.stat-rest {
  color: #64748b;
}
.empty-row {
  padding: 36px !important;
  color: #94a3b8;
}
.footnote {
  margin-top: 10px;
  font-size: 12px;
  color: #64748b;
}
.shift-btn-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  width: 100%;
}
.shift-select-btn {
  border: 1px solid #cbd5e1;
  background: #fff;
  border-radius: 6px;
  padding: 8px 6px;
  cursor: pointer;
  text-align: center;
  transition: all 0.15s;
}
.shift-select-btn:hover {
  border-color: #3b82f6;
}
.sb-name {
  font-weight: 600;
  font-size: 13px;
}
.sb-time {
  font-size: 11px;
  opacity: 0.8;
}
.selected-shift-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #2563eb;
}
.dialog-footer-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.log-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px 12px;
}
.log-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.log-op {
  font-size: 12px;
  color: #64748b;
}
.log-body {
  font-size: 13px;
  line-height: 1.6;
  color: #1e293b;
}
.log-reason {
  color: #64748b;
  font-size: 12px;
}
</style>
