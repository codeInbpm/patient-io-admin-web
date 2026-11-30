<template>
  <div class="special-handover-container">
    <!-- 顶部操作条 -->
    <el-card class="top-bar-card" shadow="never">
      <div class="top-bar-content">
        <div class="left-tools">
          <span class="page-title">每日交接班特殊记录登记簿</span>
          <el-select
            v-model="currentWardId"
            placeholder="选择病区"
            class="ward-select"
            @change="loadData"
          >
            <el-option
              v-for="item in wardList"
              :key="item.id"
              :label="item.wardName"
              :value="item.id"
            />
          </el-select>

          <el-date-picker
            v-model="currentDate"
            type="date"
            placeholder="选择交接日期"
            value-format="YYYY-MM-DD"
            class="date-picker"
            @change="loadData"
          />

          <el-tag :type="statusTagType" effect="dark">
            {{ statusTagText }}
          </el-tag>

          <el-button type="primary" plain :icon="Notebook" @click="goToHistoryPage">
            交接班历史清册
          </el-button>
          <el-button type="success" plain @click="router.push('/handover')">
            电子活页交班本（已自动同步）→
          </el-button>
        </div>

        <div class="right-buttons">
          <el-button :icon="Refresh" @click="loadData">重新加载</el-button>
          <el-button type="warning" :icon="DocumentCopy" @click="copyAsText">复制交接文本</el-button>
          <el-button type="info" :icon="Printer" @click="printPage">打印交接本(A4)</el-button>
          
          <el-button
            v-if="recordData.status !== 'LOCKED'"
            type="primary"
            :loading="saving"
            @click="handleSave('DRAFT')"
          >
            保存草稿
          </el-button>
          
          <el-button
            v-if="recordData.status !== 'LOCKED'"
            type="success"
            :loading="saving"
            @click="openHandoverSubmitDialog"
          >
            交班提交
          </el-button>

          <!-- 接班确认在小程序端手写签名完成 -->
          <el-tag
            v-if="recordData.status === 'SUBMITTED' && !recordData.successorConfirmTime"
            type="warning"
            effect="plain"
          >
            待接班护士小程序手写签名
          </el-tag>

          <!-- 护士长核签归档按钮 -->
          <el-button
            v-if="recordData.status === 'SUBMITTED' && canSignArchive"
            type="danger"
            @click="handleSign"
          >
            护士长核签归档
          </el-button>
        </div>
      </div>
    </el-card>

    <!-- 1:1 纸质样式交接表格主体 -->
    <div class="paper-table-wrapper" id="printable-handover">
      <div class="print-header">
        <h2 class="print-title">护理每日交接班特殊记录登记簿</h2>
        <div class="print-meta">
          <span>病区: {{ currentWardName }}</span>
          <span>交接日期: {{ currentDate }}</span>
          <span>交班护士: {{ recordData.handoverNurseName || recordData.lastEditorName || '未提交' }}</span>
          <span>接班护士: {{ recordData.successorNurseName || '待指定' }}</span>
        </div>
        <!-- 交接状态提示条 -->
        <div class="handover-flow-bar" v-if="recordData.handoverTime || recordData.status === 'SUBMITTED'">
          <span class="flow-item">
            <strong>交班时间:</strong> {{ formatDateTime(recordData.handoverTime) || '—' }}
          </span>
          <span class="flow-divider">|</span>
          <span class="flow-item">
            <strong>接班确认:</strong> 
            <span v-if="recordData.successorConfirmTime" class="text-success">
              已接班 ({{ formatDateTime(recordData.successorConfirmTime) }})
            </span>
            <span v-else class="text-warning">待接班护士小程序手写签名</span>
          </span>
          <span class="flow-item sign-inline-wrap" v-if="recordData.successorSignatureUrl">
            <strong>电子签名:</strong>
            <el-image
              :src="recordData.successorSignatureUrl"
              :preview-src-list="[recordData.successorSignatureUrl]"
              preview-teleported
              fit="contain"
              style="height: 28px; width: 88px; background: #fff; border: 1px solid #d1d5db; border-radius: 4px; vertical-align: middle; margin-left: 6px; cursor: pointer;"
            />
          </span>
          <span class="flow-divider" v-if="recordData.headNurseSigned">|</span>
          <span class="flow-item" v-if="recordData.headNurseSigned">
            <strong>护士长核签:</strong> 已核签锁定 ({{ formatDateTime(recordData.headNurseSignedTime) }})
          </span>
          <span class="flow-item handover-notes-preview" v-if="recordData.handoverNotes">
            <strong>交接备忘:</strong> {{ recordData.handoverNotes }}
          </span>
        </div>
      </div>

      <table class="handover-grid-table">
        <colgroup>
          <col style="width: 75px;" />
          <col style="width: 44%;" />
          <col style="width: 45px;" />
          <col style="width: 85px;" />
          <col style="width: auto;" />
        </colgroup>
        <thead>
          <tr>
            <th colspan="2" class="th-main">关注情况核对项</th>
            <th colspan="3" class="th-main">巡视与导管留置明细</th>
          </tr>
        </thead>
        <tbody>
          <!-- 1. 请假 / I级 -->
          <tr>
            <td class="td-label">请假</td>
            <td class="td-content">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in leaveList"
                  :key="idx"
                  closable
                  @close="removeBedTag(leaveList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddBedDialog('leave', '请假登记')"
                />
              </div>
            </td>
            <td rowspan="12" class="td-vertical-title">巡视</td>
            <td class="td-pipe-label">I级:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeLevel1List"
                  :key="idx"
                  closable
                  type="danger"
                  @close="removeBedTag(pipeLevel1List, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('level1', 'I级巡视', pipeLevel1List)"
                />
              </div>
            </td>
          </tr>

          <!-- 2. 泻药 / 监护 -->
          <tr>
            <td class="td-label">泻药</td>
            <td class="td-content">
              <div class="cell-editor">
                <div v-for="(item, idx) in laxativeList" :key="idx" class="item-badge">
                  <span class="badge-title">{{ item.bedNo }} {{ item.patientName }}:</span>
                  <span class="badge-val">{{ item.time }} {{ item.name }}</span>
                  <el-icon v-if="recordData.status !== 'LOCKED'" class="remove-icon" @click="laxativeList.splice(idx, 1)"><Close /></el-icon>
                </div>
                <el-button v-if="recordData.status !== 'LOCKED'" size="small" :icon="Plus" circle class="action-btn" @click="openAddLaxativeDialog" />
              </div>
            </td>
            <td class="td-pipe-label">监护:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeMonitorList"
                  :key="idx"
                  closable
                  type="warning"
                  @close="removeBedTag(pipeMonitorList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('monitor', '监护病患', pipeMonitorList)"
                />
              </div>
            </td>
          </tr>

          <!-- 3. 体温 / 维持液 -->
          <tr>
            <td class="td-label">体温</td>
            <td class="td-content">
              <div class="cell-editor">
                <div v-for="(item, idx) in tempList" :key="idx" class="item-badge is-warn">
                  <span class="badge-title">{{ item.bedNo }} {{ item.patientName }}:</span>
                  <span class="badge-val">{{ item.val }}℃</span>
                  <el-icon v-if="recordData.status !== 'LOCKED'" class="remove-icon" @click="tempList.splice(idx, 1)"><Close /></el-icon>
                </div>
                <el-button v-if="recordData.status !== 'LOCKED'" size="small" :icon="Plus" circle class="action-btn" @click="openAddSimpleDialog('temp')" />
              </div>
            </td>
            <td class="td-pipe-label">维持液:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeMaintFluidList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeMaintFluidList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}<span v-if="item.drug || item.time"> ({{ [item.time, item.drug].filter(Boolean).join(' ') }})</span>
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddMaintFluidDialog"
                />
              </div>
            </td>
          </tr>

          <!-- 4. 血糖 / IVG -->
          <tr>
            <td class="td-label">血糖</td>
            <td class="td-content">
              <div class="cell-editor">
                <div v-for="(item, idx) in sugarList" :key="idx" class="item-badge">
                  <span class="badge-title">{{ item.bedNo }} {{ item.patientName }}:</span>
                  <span class="badge-val">{{ item.type }} {{ item.val }} mmol/L</span>
                  <el-icon v-if="recordData.status !== 'LOCKED'" class="remove-icon" @click="sugarList.splice(idx, 1)"><Close /></el-icon>
                </div>
                <el-button v-if="recordData.status !== 'LOCKED'" size="small" :icon="Plus" circle class="action-btn" @click="openAddSimpleDialog('sugar')" />
              </div>
            </td>
            <td class="td-pipe-label">IVG:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeIvgList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeIvgList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('ivg', 'IVG补液', pipeIvgList)"
                />
              </div>
            </td>
          </tr>

          <!-- 5. 血压 / PICC -->
          <tr>
            <td class="td-label">血压</td>
            <td class="td-content">
              <div class="cell-editor">
                <div v-for="(item, idx) in bpList" :key="idx" class="item-badge">
                  <span class="badge-title">{{ item.bedNo }} {{ item.patientName }}:</span>
                  <span class="badge-val">{{ item.val }} mmHg</span>
                  <el-icon v-if="recordData.status !== 'LOCKED'" class="remove-icon" @click="bpList.splice(idx, 1)"><Close /></el-icon>
                </div>
                <el-button v-if="recordData.status !== 'LOCKED'" size="small" :icon="Plus" circle class="action-btn" @click="openAddSimpleDialog('bp')" />
              </div>
            </td>
            <td class="td-pipe-label">PICC:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipePiccList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipePiccList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('picc', 'PICC导管', pipePiccList)"
                />
              </div>
            </td>
          </tr>

          <!-- 6. 尿量 / CVC -->
          <tr>
            <td class="td-label">尿量</td>
            <td class="td-content">
              <div class="cell-editor">
                <div v-for="(item, idx) in urineList" :key="idx" class="item-badge">
                  <span class="badge-title">{{ item.bedNo }} {{ item.patientName }}:</span>
                  <span class="badge-val">{{ item.val }} ml</span>
                  <el-icon v-if="recordData.status !== 'LOCKED'" class="remove-icon" @click="urineList.splice(idx, 1)"><Close /></el-icon>
                </div>
                <el-button v-if="recordData.status !== 'LOCKED'" size="small" :icon="Plus" circle class="action-btn" @click="openAddSimpleDialog('urine')" />
              </div>
            </td>
            <td class="td-pipe-label">CVC:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeCvcList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeCvcList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('cvc', 'CVC中心静脉', pipeCvcList)"
                />
              </div>
            </td>
          </tr>

          <!-- 7. 特殊情况 (左侧占6行) / PORT -->
          <tr>
            <td rowspan="6" class="td-label">特殊</td>
            <td rowspan="6" class="td-content td-special-content">
              <el-input
                v-if="recordData.status !== 'LOCKED'"
                v-model="specialCasesText"
                type="textarea"
                :rows="11"
                placeholder="在此记录今日病区其他特殊护理关注事项、夜间躁动、特殊医嘱、跌倒防范、抢救记录等..."
                class="special-textarea"
              />
              <div v-else class="locked-text">
                {{ specialCasesText || '无特殊情况记录' }}
              </div>
            </td>
            <td class="td-pipe-label">PORT:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipePortList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipePortList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('port', 'PORT输液港', pipePortList)"
                />
              </div>
            </td>
          </tr>

          <!-- 8. 鼻胆管 -->
          <tr>
            <td class="td-pipe-label">鼻胆管:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeNasobiliaryList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeNasobiliaryList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('nasobiliary', '鼻胆管', pipeNasobiliaryList)"
                />
              </div>
            </td>
          </tr>

          <!-- 9. 胃肠减压 -->
          <tr>
            <td class="td-pipe-label">胃肠减压:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeGastroList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeGastroList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('gastro', '胃肠减压', pipeGastroList)"
                />
              </div>
            </td>
          </tr>

          <!-- 10. 导尿管 -->
          <tr>
            <td class="td-pipe-label">导尿管:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeCatheterList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeCatheterList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('catheter', '导尿管', pipeCatheterList)"
                />
              </div>
            </td>
          </tr>

          <!-- 11. 腹腔引流管 -->
          <tr>
            <td class="td-pipe-label">腹腔引流管:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeAbdomDrainList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeAbdomDrainList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('abdomDrain', '腹腔引流管', pipeAbdomDrainList)"
                />
              </div>
            </td>
          </tr>

          <!-- 12. 其他导管 -->
          <tr>
            <td class="td-pipe-label">其他导管:</td>
            <td class="td-pipe-val">
              <div class="cell-editor">
                <el-tag
                  v-for="(item, idx) in pipeOtherList"
                  :key="idx"
                  closable
                  @close="removeBedTag(pipeOtherList, idx)"
                  class="bed-chip"
                >
                  {{ item.bedNo }} {{ item.patientName }}
                </el-tag>
                <el-button
                  v-if="recordData.status !== 'LOCKED'"
                  size="small"
                  :icon="Plus"
                  circle
                  class="action-btn"
                  @click="openAddPipeDialog('other', '其他导管', pipeOtherList)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 纸质表格底部签名栏 -->
      <div class="print-footer-sign">
        <div class="sign-col">交班护士签名: <u>&nbsp;{{ recordData.handoverNurseName || recordData.lastEditorName || '____________' }}&nbsp;</u></div>
        <div class="sign-col">接班护士签名: <u>&nbsp;{{ recordData.successorNurseName || '____________' }}&nbsp;</u></div>
        <div class="sign-col">护士长审核签名: <u>&nbsp;{{ recordData.headNurseSigned ? '已核签' : '____________' }}&nbsp;</u></div>
      </div>
    </div>

    <!-- 弹窗：选择病患快捷添加（支持请假、导管等） -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="460px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="在床患者" required>
          <el-select v-model="selectedPatientId" placeholder="选择床号患者" style="width: 100%" filterable>
            <el-option
              v-for="p in patientList"
              :key="p.id"
              :label="`${p.bedNo} - ${p.patientName}`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>

        <!-- 体温输入项 (33-45°C) -->
        <el-form-item v-if="dialogType === 'temp'" label="异常体温" required>
          <div style="display: flex; gap: 8px;">
            <el-input-number v-model="tempVal" :min="33" :max="45" :step="0.1" :precision="1" />
            <el-button-group>
              <el-button @click="tempVal = 37.5">37.5℃</el-button>
              <el-button @click="tempVal = 38.5">38.5℃</el-button>
              <el-button @click="tempVal = 39.0">39.0℃</el-button>
            </el-button-group>
          </div>
        </el-form-item>

        <!-- 血压输入项 (000-999 mmHg) -->
        <el-form-item v-if="dialogType === 'bp'" label="血压(mmHg)" required>
          <div style="display: flex; gap: 8px; align-items: center;">
            <el-input v-model="highBp" placeholder="收缩压(000-999)" style="width: 140px;" maxlength="3" />
            <span>/</span>
            <el-input v-model="lowBp" placeholder="舒张压(000-999)" style="width: 140px;" maxlength="3" />
          </div>
        </el-form-item>

        <!-- 血糖输入项 -->
        <el-form-item v-if="dialogType === 'sugar'" label="血糖" required>
          <div style="display: flex; gap: 8px;">
            <el-select v-model="sugarType" style="width: 120px;">
              <el-option v-for="o in dictOptions('blood_sugar_type')" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-input-number v-model="sugarVal" :min="1" :max="40" :step="0.5" :precision="1" />
          </div>
        </el-form-item>

        <!-- 尿量输入项 -->
        <el-form-item v-if="dialogType === 'urine'" label="尿量(ml)" required>
          <el-input-number v-model="urineVal" :min="0" :max="5000" :step="50" />
        </el-form-item>

        <!-- 泻药输入项 -->
        <template v-if="dialogType === 'laxative'">
          <el-form-item label="服用时间" required>
            <el-time-picker v-model="laxativeTime" format="HH:mm" value-format="HH:mm" placeholder="如 14:00" />
          </el-form-item>
          <el-form-item label="药物名称" required>
            <el-autocomplete
              v-model="laxativeName"
              :fetch-suggestions="queryLaxativeSuggestions"
              placeholder="选择常用泻药，或直接输入药名"
              clearable
              style="width: 100%"
            />
          </el-form-item>
        </template>

        <!-- 维持液用药输入项 -->
        <template v-if="dialogType === 'maintFluid'">
          <el-form-item label="用药时间" required>
            <el-time-picker v-model="maintFluidTime" format="HH:mm" value-format="HH:mm" placeholder="几点用的药 (如 14:00)" style="width: 100%" />
          </el-form-item>
          <el-form-item label="使用药品" required>
            <el-autocomplete
              v-model="maintFluidDrug"
              :fetch-suggestions="queryDrugNameSuggestions"
              :debounce="250"
              placeholder="输入药名或拼音首字母，从药品字典选择"
              clearable
              style="width: 100%"
            />
          </el-form-item>
        </template>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmAddRecord">确认加入</el-button>
      </template>
    </el-dialog>

    <!-- 弹窗：交班提交时指定接班护士与备忘 -->
    <el-dialog v-model="handoverSubmitDialogVisible" title="交班提交确认" width="480px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="当班交班人">
          <el-tag type="info" size="large">{{ currentNurseRealName || '当前登录护士' }}</el-tag>
        </el-form-item>
        <el-form-item label="指定接班护士" required>
          <el-select
            v-model="successorNurseId"
            placeholder="请选择接班护士"
            style="width: 100%"
            filterable
          >
            <el-option
              v-for="nurse in nurseList"
              :key="nurse.id"
              :label="`${nurse.realName} (${nurse.jobNo || '护士'})`"
              :value="nurse.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="交接特别备忘">
          <el-input
            v-model="handoverNotes"
            type="textarea"
            :rows="3"
            placeholder="可在此输入口头交代事项、重点交班嘱咐等"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handoverSubmitDialogVisible = false">取消</el-button>
        <el-button type="success" :loading="saving" @click="doSubmitHandover">确认提交交班</el-button>
      </template>
    </el-dialog>

    <!-- 抽屉：历史交接清册 -->
    <el-drawer v-model="historyDrawerVisible" title="病区历史交接班清册" size="720px">
      <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 14px; color: #606266;">
          当前病区: <strong>{{ currentWardName }}</strong>
        </span>
        <el-button size="small" :icon="Refresh" @click="fetchHistoryList">刷新列表</el-button>
      </div>

      <el-table :data="historyList" v-loading="historyLoading" border stripe style="width: 100%">
        <el-table-column prop="handoverDate" label="交接日期" width="115" align="center" />
        <el-table-column label="交接状态" width="105" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.status === 'LOCKED'" type="danger" size="small">已归档</el-tag>
            <el-tag v-else-if="row.successorConfirmTime" type="success" size="small">已接班</el-tag>
            <el-tag v-else-if="row.status === 'SUBMITTED'" type="warning" size="small">待接班</el-tag>
            <el-tag v-else type="info" size="small">草稿中</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="交班人" min-width="95" align="center">
          <template #default="{ row }">
            <span>{{ row.handoverNurseName || row.lastEditorName || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="接班人" min-width="95" align="center">
          <template #default="{ row }">
            <span>{{ row.successorNurseName || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="交班时间" width="140" align="center">
          <template #default="{ row }">
            <span>{{ formatDateTime(row.handoverTime) || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="switchAndLoadDate(row.handoverDate)">
              查看
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh, DocumentCopy, Printer, Plus, Close, Notebook } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { useDict } from '../../utils/dict';
import { hasPerm } from '../../utils/auth';
import { useWardStore } from '../../store/ward';

// 血糖时点、常用泻药走数据字典；维持液药品直接联想补液药品字典
const { options: dictOptions } = useDict('blood_sugar_type', 'laxative_drug');

const queryLaxativeSuggestions = (keyword: string, cb: (arg: any[]) => void) => {
  const kw = (keyword || '').trim().toLowerCase();
  cb(
    dictOptions('laxative_drug')
      .filter((o: any) => !kw || o.label.toLowerCase().includes(kw))
      .map((o: any) => ({ value: o.label }))
  );
};

const queryDrugNameSuggestions = async (keyword: string, cb: (arg: any[]) => void) => {
  const kw = (keyword || '').trim();
  if (!kw) {
    cb([]);
    return;
  }
  try {
    const res = (await request.get('/dict/drugs/search', { params: { kw, limit: 10 } })) as any;
    cb((res || []).map((d: any) => ({
      value: d.spec ? `${d.genericName} ${d.spec}` : d.genericName
    })));
  } catch (e) {
    cb([]);
  }
};

const route = useRoute();
const router = useRouter();
const wardStore = useWardStore();
const canSignArchive = hasPerm('handover:confirm');

const currentNurseRealName = ref<string>(localStorage.getItem('admin_real_name') || localStorage.getItem('real_name') || '');
const currentWardId = ref<number>(0);
const currentDate = ref<string>(new Date().toISOString().substring(0, 10));
const wardList = ref<any[]>([]);
const patientList = ref<any[]>([]);
const nurseList = ref<any[]>([]);
const saving = ref<boolean>(false);

const recordData = reactive<any>({
  id: null,
  status: 'DRAFT',
  lastEditorName: '',
  handoverNurseId: null,
  handoverNurseName: '',
  handoverTime: '',
  successorNurseId: null,
  successorNurseName: '',
  successorConfirmTime: '',
  successorSignatureUrl: '',
  handoverNotes: '',
  headNurseSigned: 0,
  headNurseSignedTime: ''
});

// 左侧关注项
const leaveList = ref<any[]>([]);
const laxativeList = ref<any[]>([]);
const tempList = ref<any[]>([]);
const sugarList = ref<any[]>([]);
const bpList = ref<any[]>([]);
const urineList = ref<any[]>([]);
const specialCasesText = ref<string>('');

// 右侧管路项
const pipeLevel1List = ref<any[]>([]);
const pipeMonitorList = ref<any[]>([]);
const pipeMaintFluidList = ref<any[]>([]);
const pipeIvgList = ref<any[]>([]);
const pipePiccList = ref<any[]>([]);
const pipeCvcList = ref<any[]>([]);
const pipePortList = ref<any[]>([]);
const pipeNasobiliaryList = ref<any[]>([]);
const pipeGastroList = ref<any[]>([]);
const pipeCatheterList = ref<any[]>([]);
const pipeAbdomDrainList = ref<any[]>([]);
const pipeOtherList = ref<any[]>([]);

// 弹窗状态
const dialogVisible = ref<boolean>(false);
const dialogTitle = ref<string>('');
const dialogType = ref<string>('');
let targetPipeList: any = null;
const selectedPatientId = ref<any>(null);
const tempVal = ref<number>(38.5);
const highBp = ref<string>('145');
const lowBp = ref<string>('90');
const sugarType = ref<string>('空腹');
const sugarVal = ref<number>(10.5);
const urineVal = ref<number>(200);
const laxativeTime = ref<string>('14:00');
const laxativeName = ref<string>('复方聚乙二醇');
const maintFluidTime = ref<string>('14:00');
const maintFluidDrug = ref<string>('');

// 交班指定接班人弹窗
const handoverSubmitDialogVisible = ref<boolean>(false);
const successorNurseId = ref<any>(null);
const handoverNotes = ref<string>('');

// 历史交接清册抽屉
const historyDrawerVisible = ref<boolean>(false);
const historyList = ref<any[]>([]);
const historyLoading = ref<boolean>(false);

const currentWardName = computed(() => {
  const w = wardList.value.find(item => item.id === currentWardId.value);
  return w ? w.wardName : '7#19B消化内科三病区';
});

const statusTagType = computed(() => {
  if (recordData.status === 'LOCKED') return 'danger';
  if (recordData.successorConfirmTime) return 'success';
  if (recordData.status === 'SUBMITTED') return 'warning';
  return 'info';
});

const statusTagText = computed(() => {
  if (recordData.status === 'LOCKED') return '已核签归档 (只读)';
  if (recordData.successorConfirmTime) return '已接班确认';
  if (recordData.status === 'SUBMITTED') return '已交班 (待接班确认)';
  return '草稿编辑中';
});

const formatDateTime = (dtStr: string) => {
  if (!dtStr) return '';
  return dtStr.replace('T', ' ').substring(0, 16);
};

const formatPipeBeds = (list: any[]) => {
  if (!list || list.length === 0) return '—';
  return list.map(item => {
    const extra = (item.drug || item.time) ? `(${[item.time, item.drug].filter(Boolean).join(' ')})` : '';
    return `${item.bedNo}${item.patientName ? `(${item.patientName})` : ''}${extra ? ` ${extra}` : ''}`;
  }).join('、');
};

const removeBedTag = (list: any[], idx: number) => {
  if (recordData.status === 'LOCKED') return;
  list.splice(idx, 1);
};

// 打开病患选择框（左侧请假）
const openAddBedDialog = (type: string, title: string) => {
  dialogType.value = type;
  dialogTitle.value = title;
  targetPipeList = null;
  selectedPatientId.value = patientList.value[0]?.id;
  dialogVisible.value = true;
};

// 打开右侧管路巡视选择框（与左侧体验完全一致）
const openAddPipeDialog = (key: string, name: string, listRef: any[]) => {
  dialogType.value = 'pipe';
  dialogTitle.value = `添加【${name}】病患`;
  targetPipeList = listRef;
  selectedPatientId.value = patientList.value[0]?.id;
  dialogVisible.value = true;
};

// 打开添加维持液弹窗（需录入具体药品和用药时间）
const openAddMaintFluidDialog = () => {
  dialogType.value = 'maintFluid';
  dialogTitle.value = '添加【维持液】病患及用药信息';
  targetPipeList = null;
  selectedPatientId.value = patientList.value[0]?.id;
  const now = new Date();
  const pad = (n: number) => (n < 10 ? '0' + n : n);
  maintFluidTime.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  maintFluidDrug.value = '';
  dialogVisible.value = true;
};

const openAddLaxativeDialog = () => {
  dialogType.value = 'laxative';
  dialogTitle.value = '泻药给药登记';
  targetPipeList = null;
  selectedPatientId.value = patientList.value[0]?.id;
  dialogVisible.value = true;
};

const openAddSimpleDialog = (type: string) => {
  dialogType.value = type;
  targetPipeList = null;
  selectedPatientId.value = patientList.value[0]?.id;
  if (type === 'temp') dialogTitle.value = '登记异常体温 (床号+数值)';
  else if (type === 'bp') dialogTitle.value = '登记异常血压 (床号+范围)';
  else if (type === 'sugar') dialogTitle.value = '登记血糖数值';
  else if (type === 'urine') dialogTitle.value = '登记尿量情况';
  dialogVisible.value = true;
};

const confirmAddRecord = () => {
  const p = patientList.value.find(item => item.id === selectedPatientId.value);
  if (!p) {
    ElMessage.warning('请选择患者');
    return;
  }
  const baseItem = { bedNo: p.bedNo, patientId: p.id, patientName: p.patientName };

  if (dialogType.value === 'pipe' && targetPipeList) {
    // 查重
    const exists = targetPipeList.some((i: any) => i.patientId === p.id);
    if (exists) {
      ElMessage.warning('该患者已在列表中');
      return;
    }
    targetPipeList.push(baseItem);
  } else if (dialogType.value === 'maintFluid') {
    if (!maintFluidDrug.value.trim()) {
      ElMessage.warning('请输入具体使用的药品名称');
      return;
    }
    pipeMaintFluidList.value.push({
      ...baseItem,
      drug: maintFluidDrug.value.trim(),
      time: maintFluidTime.value || ''
    });
  } else if (dialogType.value === 'leave') {
    const exists = leaveList.value.some((i: any) => i.patientId === p.id);
    if (!exists) leaveList.value.push(baseItem);
  } else if (dialogType.value === 'laxative') {
    laxativeList.value.push({ ...baseItem, time: laxativeTime.value, name: laxativeName.value });
  } else if (dialogType.value === 'temp') {
    tempList.value.push({ ...baseItem, val: tempVal.value });
  } else if (dialogType.value === 'bp') {
    bpList.value.push({ ...baseItem, val: `${highBp.value}-${lowBp.value}` });
  } else if (dialogType.value === 'sugar') {
    sugarList.value.push({ ...baseItem, type: sugarType.value, val: sugarVal.value });
  } else if (dialogType.value === 'urine') {
    urineList.value.push({ ...baseItem, val: urineVal.value });
  }

  dialogVisible.value = false;
  ElMessage.success('已加入登记');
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
      await Promise.all([fetchPatients(), fetchNurses()]);
      await loadData();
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
    patientList.value = (res || []).filter((p: any) => p.status === 1);
  } catch (e) {}
};

const fetchNurses = async () => {
  try {
    const url = currentWardId.value ? `/nurses/options?wardId=${currentWardId.value}` : '/nurses/options';
    const res: any = await request.get(url);
    nurseList.value = (res || []).filter((n: any) => n.status === 1);
  } catch (e) {}
};

const loadData = async () => {
  await fetchPatients();
  try {
    const res: any = await request.get(`/handover/special?wardId=${currentWardId.value}&date=${currentDate.value}`);
    if (res) {
      recordData.id = res.id;
      recordData.status = res.status || 'DRAFT';
      recordData.lastEditorName = res.lastEditorName;
      recordData.handoverNurseId = res.handoverNurseId;
      recordData.handoverNurseName = res.handoverNurseName;
      recordData.handoverTime = res.handoverTime;
      recordData.successorNurseId = res.successorNurseId;
      recordData.successorNurseName = res.successorNurseName;
      recordData.successorConfirmTime = res.successorConfirmTime;
      recordData.successorSignatureUrl = res.successorSignatureUrl || '';
      recordData.handoverNotes = res.handoverNotes;
      recordData.headNurseSigned = res.headNurseSigned;
      recordData.headNurseSignedTime = res.headNurseSignedTime;

      leaveList.value = JSON.parse(res.leaveHospitalJson || '[]');
      laxativeList.value = JSON.parse(res.laxativeJson || '[]');
      tempList.value = JSON.parse(res.temperatureAbnormalJson || '[]');
      sugarList.value = JSON.parse(res.bloodSugarJson || '[]');
      bpList.value = JSON.parse(res.bloodPressureJson || '[]');
      urineList.value = JSON.parse(res.urineVolumeJson || '[]');
      specialCasesText.value = res.specialCases || '';

      pipeLevel1List.value = JSON.parse(res.pipeLevel1Json || '[]');
      pipeMonitorList.value = JSON.parse(res.pipeMonitorJson || '[]');
      pipeMaintFluidList.value = JSON.parse(res.pipeMaintFluidJson || '[]');
      pipeIvgList.value = JSON.parse(res.pipeIvgJson || '[]');
      pipePiccList.value = JSON.parse(res.pipePiccJson || '[]');
      pipeCvcList.value = JSON.parse(res.pipeCvcJson || '[]');
      pipePortList.value = JSON.parse(res.pipePortJson || '[]');
      pipeNasobiliaryList.value = JSON.parse(res.pipeNasobiliaryJson || '[]');
      pipeGastroList.value = JSON.parse(res.pipeGastroDecompJson || '[]');
      pipeCatheterList.value = JSON.parse(res.pipeCatheterJson || '[]');
      pipeAbdomDrainList.value = JSON.parse(res.pipeAbdomDrainJson || '[]');
      pipeOtherList.value = JSON.parse(res.pipeOtherJson || '[]');
    }
  } catch (e) {}
};

const handleSave = async (targetStatus: string, successorId?: any, successorName?: string, notes?: string) => {
  saving.value = true;
  try {
    const payload = {
      id: recordData.id,
      wardId: currentWardId.value,
      handoverDate: currentDate.value,
      shiftType: 'ALL_DAY',
      status: targetStatus,
      successorNurseId: successorId || recordData.successorNurseId,
      successorNurseName: successorName || recordData.successorNurseName,
      handoverNotes: notes !== undefined ? notes : recordData.handoverNotes,
      leaveHospitalJson: JSON.stringify(leaveList.value),
      laxativeJson: JSON.stringify(laxativeList.value),
      temperatureAbnormalJson: JSON.stringify(tempList.value),
      bloodSugarJson: JSON.stringify(sugarList.value),
      bloodPressureJson: JSON.stringify(bpList.value),
      urineVolumeJson: JSON.stringify(urineList.value),
      specialCases: specialCasesText.value,
      pipeLevel1Json: JSON.stringify(pipeLevel1List.value),
      pipeMonitorJson: JSON.stringify(pipeMonitorList.value),
      pipeMaintFluidJson: JSON.stringify(pipeMaintFluidList.value),
      pipeIvgJson: JSON.stringify(pipeIvgList.value),
      pipePiccJson: JSON.stringify(pipePiccList.value),
      pipeCvcJson: JSON.stringify(pipeCvcList.value),
      pipePortJson: JSON.stringify(pipePortList.value),
      pipeNasobiliaryJson: JSON.stringify(pipeNasobiliaryList.value),
      pipeGastroDecompJson: JSON.stringify(pipeGastroList.value),
      pipeCatheterJson: JSON.stringify(pipeCatheterList.value),
      pipeAbdomDrainJson: JSON.stringify(pipeAbdomDrainList.value),
      pipeOtherJson: JSON.stringify(pipeOtherList.value)
    };

    const res: any = await request.post('/handover/special/save', payload);
    recordData.id = res;
    recordData.status = targetStatus;
    if (targetStatus === 'SUBMITTED') {
      recordData.handoverTime = new Date().toISOString();
      if (successorName) recordData.successorNurseName = successorName;
      if (notes) recordData.handoverNotes = notes;
    }
    ElMessage.success(targetStatus === 'SUBMITTED' ? '交接班记录已提交，等待接班护士确认！' : '草稿保存成功');
    await loadData();
  } catch (e) {
  } finally {
    saving.value = false;
  }
};

// 打开交班提交弹窗
const openHandoverSubmitDialog = async () => {
  await fetchNurses();
  successorNurseId.value = recordData.successorNurseId || null;
  handoverNotes.value = recordData.handoverNotes || '';
  handoverSubmitDialogVisible.value = true;
};

// 确认提交交班
const doSubmitHandover = async () => {
  if (!successorNurseId.value) {
    ElMessage.warning('请选择接班护士');
    return;
  }
  const nurse = nurseList.value.find(n => n.id === successorNurseId.value);
  const nurseName = nurse ? nurse.realName : '';
  await handleSave('SUBMITTED', successorNurseId.value, nurseName, handoverNotes.value);
  handoverSubmitDialogVisible.value = false;
};

// 护士长核签
const handleSign = async () => {
  await ElMessageBox.confirm('确认核签并锁定该日期的交接班登记簿？锁定后将转为只读档案', '护士长核签确认', {
    type: 'warning'
  });
  try {
    await request.post(`/handover/special/sign/${recordData.id}`);
    ElMessage.success('核签锁定成功！');
    await loadData();
  } catch (e) {}
};

// 打开历史交接清册抽屉
const openHistoryDrawer = async () => {
  historyDrawerVisible.value = true;
  await fetchHistoryList();
};

const fetchHistoryList = async () => {
  historyLoading.value = true;
  try {
    const res: any = await request.get(`/handover/special/history?wardId=${currentWardId.value}`);
    historyList.value = res || [];
  } catch (e) {
  } finally {
    historyLoading.value = false;
  }
};

const switchAndLoadDate = (date: string) => {
  currentDate.value = date;
  historyDrawerVisible.value = false;
  loadData();
};

const copyAsText = () => {
  let text = `【护理每日交接班特殊记录】\n病区: ${currentWardName.value}\n日期: ${currentDate.value}\n`;
  text += `交班护士: ${recordData.handoverNurseName || recordData.lastEditorName || '未指定'}\n`;
  text += `接班护士: ${recordData.successorNurseName || '未指定'}\n`;
  text += `---------------------------------\n`;
  text += `一、关注项目:\n`;
  text += `• 请假: ${leaveList.value.map(i => `${i.bedNo} ${i.patientName}`).join(', ') || '无'}\n`;
  text += `• 泻药: ${laxativeList.value.map(i => `${i.bedNo} ${i.patientName}(${i.time} ${i.name})`).join(', ') || '无'}\n`;
  text += `• 体温异常: ${tempList.value.map(i => `${i.bedNo} ${i.patientName} ${i.val}℃`).join(', ') || '无'}\n`;
  text += `• 血糖: ${sugarList.value.map(i => `${i.bedNo} ${i.patientName} ${i.type} ${i.val}`).join(', ') || '无'}\n`;
  text += `• 血压: ${bpList.value.map(i => `${i.bedNo} ${i.patientName} ${i.val}`).join(', ') || '无'}\n`;
  text += `• 尿量关注: ${urineList.value.map(i => `${i.bedNo} ${i.patientName} ${i.val}ml`).join(', ') || '无'}\n`;
  text += `• 特殊情况: ${specialCasesText.value || '无'}\n`;
  text += `二、巡视与导管留置明细:\n`;
  text += `• I级: ${formatPipeBeds(pipeLevel1List.value)}\n`;
  text += `• 监护: ${formatPipeBeds(pipeMonitorList.value)}\n`;
  text += `• 维持液: ${formatPipeBeds(pipeMaintFluidList.value)}\n`;
  text += `• IVG: ${formatPipeBeds(pipeIvgList.value)}\n`;
  text += `• PICC: ${formatPipeBeds(pipePiccList.value)}\n`;
  text += `• CVC: ${formatPipeBeds(pipeCvcList.value)}\n`;
  text += `• PORT: ${formatPipeBeds(pipePortList.value)}\n`;
  text += `• 鼻胆管: ${formatPipeBeds(pipeNasobiliaryList.value)}\n`;
  text += `• 胃肠减压: ${formatPipeBeds(pipeGastroList.value)}\n`;
  text += `• 导尿管: ${formatPipeBeds(pipeCatheterList.value)}\n`;
  text += `• 腹腔引流管: ${formatPipeBeds(pipeAbdomDrainList.value)}\n`;
  text += `• 其他导管: ${formatPipeBeds(pipeOtherList.value)}\n`;

  navigator.clipboard.writeText(text);
  ElMessage.success('已复制标准化交接文本至剪贴板');
};

/**
 * 纯净 A4 独立打印（彻底杜绝系统菜单栏与页面框架截图）
 */
const printPage = () => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.top = '-9999px';
  iframe.style.left = '-9999px';
  iframe.style.width = '0px';
  iframe.style.height = '0px';
  iframe.style.border = 'none';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  const renderBedTags = (list: any[]) => {
    if (!list || list.length === 0) return '—';
    return list.map(i => {
      const extra = (i.drug || i.time) ? ` (${[i.time, i.drug].filter(Boolean).join(' ')})` : '';
      return `<span class="tag">${i.bedNo} ${i.patientName || ''}${extra}</span>`;
    }).join(' ');
  };

  const renderLaxativeTags = (list: any[]) => {
    if (!list || list.length === 0) return '—';
    return list.map(i => `<span class="tag">${i.bedNo} ${i.patientName}: ${i.time} ${i.name}</span>`).join(' ');
  };

  const renderTempTags = (list: any[]) => {
    if (!list || list.length === 0) return '—';
    return list.map(i => `<span class="tag is-warn">${i.bedNo} ${i.patientName}: ${i.val}℃</span>`).join(' ');
  };

  const renderSimpleTags = (list: any[], suffix = '') => {
    if (!list || list.length === 0) return '—';
    return list.map(i => `<span class="tag">${i.bedNo} ${i.patientName}: ${i.type || ''} ${i.val}${suffix}</span>`).join(' ');
  };

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>护理每日交接班特殊记录登记簿</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 15mm 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: "PingFang SC", "Microsoft YaHei", "SimSun", sans-serif;
          }
          body {
            color: #000;
            background: #fff;
            padding: 0;
            font-size: 13px;
          }
          .print-header {
            text-align: center;
            margin-bottom: 12px;
          }
          .print-title {
            font-size: 20px;
            font-weight: bold;
            letter-spacing: 2px;
            margin-bottom: 8px;
            color: #111;
          }
          .print-meta {
            display: flex;
            justify-content: space-between;
            font-size: 13px;
            color: #333;
            border-bottom: 2px solid #000;
            padding-bottom: 6px;
          }
          table.handover-grid-table {
            width: 100%;
            border-collapse: collapse;
            border: 2px solid #000;
            margin-top: 6px;
            table-layout: fixed;
          }
          table.handover-grid-table th, 
          table.handover-grid-table td {
            border: 1px solid #000;
            padding: 6px 8px;
            font-size: 12px;
            line-height: 1.4;
            vertical-align: middle;
            word-break: break-all;
          }
          th.th-main {
            background-color: #f2f2f2;
            font-weight: bold;
            font-size: 13px;
            text-align: center;
            height: 28px;
          }
          .td-label {
            font-weight: bold;
            text-align: center;
            background-color: #fafafa;
            width: 65px;
          }
          .td-vertical-title {
            font-weight: bold;
            text-align: center;
            letter-spacing: 4px;
            background-color: #fafafa;
            width: 40px;
            writing-mode: vertical-lr;
          }
          .td-pipe-label {
            font-weight: bold;
            text-align: right;
            background-color: #fafafa;
            width: 85px;
            white-space: nowrap;
          }
          .tag {
            display: inline-block;
            border: 1px solid #777;
            border-radius: 3px;
            padding: 1px 5px;
            margin: 2px 3px 2px 0;
            font-size: 11.5px;
            white-space: nowrap;
          }
          .tag.is-warn {
            border-color: #000;
            font-weight: bold;
          }
          .td-special-text {
            white-space: pre-wrap;
            line-height: 1.5;
            min-height: 140px;
            vertical-align: top;
          }
          .print-footer-sign {
            margin-top: 18px;
            display: flex;
            justify-content: space-between;
            font-size: 13px;
            color: #111;
          }
          .print-footer-sign .sign-item {
            display: flex;
            align-items: center;
          }
          .print-footer-sign u {
            display: inline-block;
            min-width: 90px;
            border-bottom: 1px solid #000;
            text-align: center;
            text-decoration: none;
            margin-left: 4px;
          }
        </style>
      </head>
      <body>
        <div class="print-header">
          <h2 class="print-title">护理每日交接班特殊记录登记簿</h2>
          <div class="print-meta">
            <span>病区: ${currentWardName.value}</span>
            <span>交接日期: ${currentDate.value}</span>
            <span>交班护士: ${recordData.handoverNurseName || recordData.lastEditorName || '____________'}</span>
            <span>接班护士: ${recordData.successorNurseName || '____________'}</span>
          </div>
        </div>

        <table class="handover-grid-table">
          <colgroup>
            <col style="width: 70px;" />
            <col style="width: 44%;" />
            <col style="width: 40px;" />
            <col style="width: 85px;" />
            <col style="width: auto;" />
          </colgroup>
          <thead>
            <tr>
              <th colspan="2" class="th-main">关注情况核对项</th>
              <th colspan="3" class="th-main">巡视与导管留置明细</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="td-label">请假</td>
              <td>${renderBedTags(leaveList.value)}</td>
              <td rowspan="12" class="td-vertical-title">巡视</td>
              <td class="td-pipe-label">I级:</td>
              <td>${renderBedTags(pipeLevel1List.value)}</td>
            </tr>
            <tr>
              <td class="td-label">泻药</td>
              <td>${renderLaxativeTags(laxativeList.value)}</td>
              <td class="td-pipe-label">监护:</td>
              <td>${renderBedTags(pipeMonitorList.value)}</td>
            </tr>
            <tr>
              <td class="td-label">体温</td>
              <td>${renderTempTags(tempList.value)}</td>
              <td class="td-pipe-label">维持液:</td>
              <td>${renderBedTags(pipeMaintFluidList.value)}</td>
            </tr>
            <tr>
              <td class="td-label">血糖</td>
              <td>${renderSimpleTags(sugarList.value, ' mmol/L')}</td>
              <td class="td-pipe-label">IVG:</td>
              <td>${renderBedTags(pipeIvgList.value)}</td>
            </tr>
            <tr>
              <td class="td-label">血压</td>
              <td>${renderSimpleTags(bpList.value, ' mmHg')}</td>
              <td class="td-pipe-label">PICC:</td>
              <td>${renderBedTags(pipePiccList.value)}</td>
            </tr>
            <tr>
              <td class="td-label">尿量</td>
              <td>${renderSimpleTags(urineList.value, ' ml')}</td>
              <td class="td-pipe-label">CVC:</td>
              <td>${renderBedTags(pipeCvcList.value)}</td>
            </tr>
            <tr>
              <td rowspan="6" class="td-label">特殊</td>
              <td rowspan="6" class="td-special-text">${specialCasesText.value || '无'}</td>
              <td class="td-pipe-label">PORT:</td>
              <td>${renderBedTags(pipePortList.value)}</td>
            </tr>
            <tr>
              <td class="td-pipe-label">鼻胆管:</td>
              <td>${renderBedTags(pipeNasobiliaryList.value)}</td>
            </tr>
            <tr>
              <td class="td-pipe-label">胃肠减压:</td>
              <td>${renderBedTags(pipeGastroList.value)}</td>
            </tr>
            <tr>
              <td class="td-pipe-label">导尿管:</td>
              <td>${renderBedTags(pipeCatheterList.value)}</td>
            </tr>
            <tr>
              <td class="td-pipe-label">腹腔引流管:</td>
              <td>${renderBedTags(pipeAbdomDrainList.value)}</td>
            </tr>
            <tr>
              <td class="td-pipe-label">其他导管:</td>
              <td>${renderBedTags(pipeOtherList.value)}</td>
            </tr>
          </tbody>
        </table>

        <div class="print-footer-sign">
          <div class="sign-item">交班护士签名: <u>${recordData.handoverNurseName || recordData.lastEditorName || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</u></div>
          <div class="sign-item">接班护士签名: ${
            recordData.successorSignatureUrl
              ? `<img src="${recordData.successorSignatureUrl}" style="height:28px;vertical-align:middle;margin:0 4px;" /><span>(${recordData.successorNurseName || ''})</span>`
              : `<u>${recordData.successorNurseName || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</u>`
          }</div>
          <div class="sign-item">护士长审核: <u>${recordData.headNurseSigned ? '已审核归档' : '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</u></div>
        </div>
      </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1500);
  }, 350);
};

const goToHistoryPage = () => {
  router.push('/special-handover-history');
};

onMounted(async () => {
  if (route.query.wardId) {
    currentWardId.value = Number(route.query.wardId);
  }
  if (route.query.date) {
    currentDate.value = String(route.query.date);
  }
  await fetchWards();
  await fetchNurses();
  await loadData();
});
</script>

<style scoped>
.special-handover-container {
  padding: 16px;
  background-color: #f0f2f5;
  min-height: calc(100vh - 100px);
}

.top-bar-card {
  margin-bottom: 16px;
  background: #ffffff;
}

.top-bar-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
}

.left-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 12px;
  min-width: 0;
}

/* 关键：所有筛选控件禁止被 flex 压缩，否则日期会被挤成几十像素、只露出半个年份 */
.left-tools > * {
  flex: 0 0 auto;
}

.page-title {
  font-size: 16px;
  font-weight: bold;
  color: #303133;
  white-space: nowrap;
}

.ward-select {
  width: 220px;
}

.date-picker {
  width: 150px;
}

.right-buttons {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}

.paper-table-wrapper {
  background: #ffffff;
  padding: 24px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.print-header {
  text-align: center;
  margin-bottom: 16px;
}

.print-title {
  font-size: 20px;
  font-weight: bold;
  color: #111;
  margin-bottom: 8px;
  letter-spacing: 2px;
}

.print-meta {
  display: flex;
  justify-content: space-around;
  font-size: 13px;
  color: #555;
  margin-bottom: 8px;
}

.handover-flow-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  padding: 6px 12px;
  background-color: #f6f8fa;
  border-radius: 4px;
  font-size: 12px;
  color: #606266;
}

.flow-divider {
  color: #dcdfe6;
}

.text-success {
  color: #67c23a;
  font-weight: bold;
}

.text-warning {
  color: #e6a23c;
  font-weight: bold;
}

.handover-notes-preview {
  color: #409eff;
  background: #ecf5ff;
  padding: 2px 8px;
  border-radius: 2px;
}

/* 1:1 纸质网格表格样式 */
.handover-grid-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  border: 1.5px solid #333333;
  font-size: 13px;
  color: #222222;
}

.handover-grid-table th,
.handover-grid-table td {
  border: 1px solid #444444;
  padding: 6px 8px;
  vertical-align: middle;
}

.th-main {
  background-color: #f5f7fa;
  font-weight: 600;
  text-align: center;
  height: 32px;
}

.td-label {
  width: 75px;
  text-align: center;
  font-weight: bold;
  background-color: #fafafa;
}

.td-vertical-title {
  width: 45px;
  text-align: center;
  font-weight: bold;
  letter-spacing: 4px;
  background-color: #fafafa;
}

.td-pipe-label {
  width: 85px;
  font-weight: bold;
  color: #333;
  text-align: right;
  background-color: #fcfcfc;
  padding-right: 8px;
}

.td-pipe-val {
  min-height: 28px;
}

.cell-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 28px;
}

.bed-chip {
  font-weight: 500;
}

.item-badge {
  display: inline-flex;
  align-items: center;
  background: #f0f7ff;
  border: 1px solid #bae0ff;
  border-radius: 4px;
  padding: 2px 6px;
  font-size: 12px;
}

.item-badge.is-warn {
  background: #fffbe6;
  border-color: #ffe58f;
  color: #d46b08;
}

.badge-title {
  font-weight: bold;
  margin-right: 4px;
}

.badge-val {
  color: #1677ff;
}

.remove-icon {
  margin-left: 6px;
  cursor: pointer;
  color: #999;
}

.remove-icon:hover {
  color: #f56c6c;
}

.td-special-content {
  vertical-align: top;
  padding: 8px;
}

.special-textarea :deep(.el-textarea__inner) {
  border: none;
  background: #fafafa;
  font-size: 13px;
  line-height: 1.6;
}

.locked-text {
  white-space: pre-wrap;
  line-height: 1.6;
  color: #333;
}

.print-footer-sign {
  margin-top: 18px;
  display: flex;
  justify-content: space-between;
  padding: 0 20px;
  font-size: 13px;
  color: #333;
}

.sign-col u {
  display: inline-block;
  min-width: 100px;
  text-align: center;
}
</style>
